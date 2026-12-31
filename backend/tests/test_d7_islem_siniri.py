"""İşlem sınırı: kayıt kalıcı olmadan ne istemciye "başarılı" ne ekranlara canlı sinyal gider."""

from __future__ import annotations

import json
import os
from collections.abc import AsyncIterator, Iterator
from typing import Any

import fakeredis.aioredis
import pytest
from fastapi import FastAPI
from fastapi.dependencies.models import Dependant
from fastapi.routing import APIRoute, APIWebSocketRoute
from fastapi.testclient import TestClient
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.core.config import Settings, get_settings
from app.core.db.session import get_session, oturum_ver
from app.core.gercekzaman import yayin_ertele, yayinla
from app.core.security import redis_istemci
from edge.ayar import EdgeAyar
from tests.conftest import ALFA


def _alt_bagimliliklar(d: Dependant) -> Iterator[Dependant]:
    for alt in d.dependencies:
        yield alt
        yield from _alt_bagimliliklar(alt)


def _rotalar(kok: Any) -> Iterator[APIRoute | APIWebSocketRoute]:
    """FastAPI 0.170 alt yönlendiricileri düzleştirmez; ağacın tamamı gezilir."""
    for r in getattr(kok, "routes", []):
        if isinstance(r, APIRoute | APIWebSocketRoute):
            yield r
        else:
            yield from _rotalar(getattr(r, "original_router", r))


def test_butun_uclarda_commit_yanittan_once_kosar(app: FastAPI) -> None:
    denetlenen = 0
    hatali: list[str] = []
    for rota in _rotalar(app):
        for d in _alt_bagimliliklar(rota.dependant):
            if d.call is get_session:
                denetlenen += 1
                if d.scope != "function":
                    hatali.append(rota.path)
    assert denetlenen > 500  # gezinti gerçekten rotalara ulaştı
    assert hatali == []


async def test_commit_duserse_istemci_basarili_almaz_ve_sinyal_gitmez(
    kurulu_app: FastAPI, test_engine: object
) -> None:
    sm = async_sessionmaker(test_engine, expire_on_commit=False, autoflush=False)  # type: ignore[arg-type]
    transport = ASGITransport(app=kurulu_app, raise_app_exceptions=False)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        t = await ac.post(
            "/api/v1/kimlik/token",
            data={"username": ALFA["eposta"], "password": ALFA["parola"]},
            headers={"X-Tenant": "alfa"},
        )
        h = {"X-Tenant": "alfa", "Authorization": f"Bearer {t.json()['data']['access_token']}"}

        class DusenOturum(AsyncSession):
            async def commit(self) -> None:
                raise ConnectionError("commit sırasında bağlantı koptu")

        sm_dusen = async_sessionmaker(
            test_engine,  # type: ignore[arg-type]
            class_=DusenOturum,
            expire_on_commit=False,
            autoflush=False,
        )

        async def _dusen() -> AsyncIterator[AsyncSession]:
            async with oturum_ver(sm_dusen) as s:
                yield s

        async def _saglam() -> AsyncIterator[AsyncSession]:
            async with oturum_ver(sm) as s:
                yield s

        pubsub = redis_istemci.get_redis().pubsub()
        await pubsub.subscribe("tenant:alfa:olaylar")
        await pubsub.get_message(timeout=1)

        kurulu_app.dependency_overrides[get_session] = _dusen
        govde = {"kod": "D7-COMMIT", "ad": "Commit düşen makine"}
        r = await ac.post("/api/v1/makineler", json=govde, headers=h)
        assert r.status_code == 500
        assert r.json()["success"] is False
        assert await pubsub.get_message(ignore_subscribe_messages=True, timeout=0.2) is None

        kurulu_app.dependency_overrides[get_session] = _saglam
        r = await ac.post("/api/v1/makineler", json=govde, headers=h)
        assert r.status_code == 201  # ilk deneme iz bırakmamış


async def test_canli_sinyal_commit_sonrasina_kalir_hatada_atilir() -> None:
    redis = fakeredis.aioredis.FakeRedis(decode_responses=True)
    redis_istemci.redis_ayarla(redis)
    try:
        ps = redis.pubsub()
        await ps.subscribe("tenant:alfa:olaylar")
        await ps.get_message(timeout=1)

        async with yayin_ertele():
            await yayinla("alfa", {"tur": "x", "id": 1})
            assert await ps.get_message(ignore_subscribe_messages=True, timeout=0.1) is None
        mesaj = await ps.get_message(ignore_subscribe_messages=True, timeout=1)
        assert mesaj is not None and json.loads(mesaj["data"]) == {"tur": "x", "id": 1}

        with pytest.raises(RuntimeError):
            async with yayin_ertele():
                await yayinla("alfa", {"tur": "x", "id": 2})
                raise RuntimeError("işlem geri alındı")
        assert await ps.get_message(ignore_subscribe_messages=True, timeout=0.1) is None

        await yayinla("alfa", {"tur": "x", "id": 3})  # blok dışında doğrudan gider
        mesaj = await ps.get_message(ignore_subscribe_messages=True, timeout=1)
        assert mesaj is not None and json.loads(mesaj["data"])["id"] == 3
    finally:
        redis_istemci.redis_ayarla(None)


def test_testler_gelistiricinin_env_dosyasini_okumaz(
    tmp_path: Any, monkeypatch: pytest.MonkeyPatch
) -> None:
    (tmp_path / ".env").write_text("SMTP_HOST=gercek.sunucu\nEDGE_CIHAZ_KOD=SAHA-9\n", "utf-8")
    monkeypatch.chdir(tmp_path)
    assert Settings().smtp_host == ""
    assert EdgeAyar().cihaz_kod == "GW-1"
    assert get_settings().sentry_dsn == "" and "SMTP_HOST" not in os.environ


def test_acik_ws_sekmesi_veritabani_baglantisi_tutmaz(test_db: str, app: FastAPI) -> None:
    """Havuz 1 bağlantıyken 3 WS açık dururken HTTP isteği yanıtlanabilmeli."""
    import asyncio

    from sqlalchemy.ext.asyncio import create_async_engine

    motor = create_async_engine(test_db, pool_size=1, max_overflow=0, pool_timeout=2)
    sm = async_sessionmaker(motor, expire_on_commit=False, autoflush=False)

    async def _gs() -> AsyncIterator[AsyncSession]:
        async with oturum_ver(sm) as s:
            yield s

    app.dependency_overrides[get_session] = _gs
    redis_istemci.redis_ayarla(fakeredis.aioredis.FakeRedis(decode_responses=True))
    try:
        with TestClient(app) as c:
            r = c.post(
                "/api/v1/kimlik/token",
                data={"username": ALFA["eposta"], "password": ALFA["parola"]},
                headers={"X-Tenant": "alfa"},
            )
            jeton = r.json()["data"]["access_token"]
            yol = f"/api/v1/ws/olaylar?token={jeton}&tenant=alfa"
            with (
                c.websocket_connect(yol),
                c.websocket_connect(yol),
                c.websocket_connect(yol),
            ):
                r = c.get(
                    "/api/v1/kimlik/ben",
                    headers={"X-Tenant": "alfa", "Authorization": f"Bearer {jeton}"},
                )
                assert r.status_code == 200
    finally:
        app.dependency_overrides.clear()
        redis_istemci.redis_ayarla(None)
        asyncio.run(motor.dispose())
