"""Parola bağlantısı: davet, sıfırlama, tek kullanım, süre, yetki sınırı, hesap sızdırmama."""

from __future__ import annotations

import uuid
from typing import Any
from urllib.parse import parse_qs

import asyncpg
import pytest
from httpx import AsyncClient

from app.core.config import get_settings
from app.modules.bildirim import kanallar
from tests.conftest import ALFA, ASYNCPG_URL, onayci_basliklari

API = "/api/v1"
T = {"X-Tenant": ALFA["slug"]}


async def _giris(istemci: AsyncClient, eposta: str, parola: str) -> Any:
    return await istemci.post(
        f"{API}/kimlik/token", data={"username": eposta, "password": parola}, headers=T
    )


async def _admin(istemci: AsyncClient) -> dict[str, str]:
    r = await _giris(istemci, ALFA["eposta"], ALFA["parola"])
    return {**T, "Authorization": f"Bearer {r.json()['data']['access_token']}"}


async def _davetli(istemci: AsyncClient, h: dict[str, str], **ek: Any) -> dict[str, Any]:
    eposta = f"davetli-{uuid.uuid4().hex[:8]}@alfa.test"
    r = await istemci.post(
        f"{API}/kullanicilar", json={"eposta": eposta, "ad_soyad": "Yeni Kişi", **ek}, headers=h
    )
    assert r.status_code == 201, r.text
    return dict(r.json()["data"])


async def _baglanti(istemci: AsyncClient, h: dict[str, str], kid: int) -> dict[str, Any]:
    r = await istemci.post(f"{API}/kullanicilar/{kid}/parola-baglantisi", headers=h)
    assert r.status_code == 201, r.text
    d = dict(r.json()["data"])
    yol, _, parca = d["yol"].partition("#")
    assert yol == "/parola-belirle"  # belirteç sunucuya giden kısımda değil
    d["belirtec"] = parse_qs(parca)["b"][0]
    return d


async def _belirle(istemci: AsyncClient, belirtec: str, parola: str) -> Any:
    return await istemci.post(
        f"{API}/kimlik/parola-belirle",
        json={"belirtec": belirtec, "yeni_parola": parola},
        headers=T,
    )


async def test_davet_bir_kez_kullanilir_ve_ozeti_saklanir(kurulu_istemci: AsyncClient) -> None:
    h = await _admin(kurulu_istemci)
    k = await _davetli(kurulu_istemci, h)
    d = await _baglanti(kurulu_istemci, h, k["id"])
    assert d["tur"] == "davet" and d["eposta_gonderildi"] is False

    conn = await asyncpg.connect(ASYNCPG_URL)
    try:
        ozet = await conn.fetchval(
            "SELECT belirtec_ozet FROM tenant_alfa.parola_baglantilari WHERE kullanici_id=$1",
            k["id"],
        )
    finally:
        await conn.close()
    assert len(ozet) == 64 and d["belirtec"] not in ozet

    r = await kurulu_istemci.post(
        f"{API}/kimlik/parola-baglantisi", json={"belirtec": d["belirtec"]}, headers=T
    )
    assert r.json()["data"] == {"tur": "davet", "eposta": k["eposta"], "ad_soyad": "Yeni Kişi"}

    # Kısa parola reddi bağlantıyı harcamaz.
    assert (await _belirle(kurulu_istemci, d["belirtec"], "kisa")).status_code == 422
    assert (await _belirle(kurulu_istemci, d["belirtec"], "Guclu12345!")).status_code == 200
    assert (await _giris(kurulu_istemci, k["eposta"], "Guclu12345!")).status_code == 200
    r = await _belirle(kurulu_istemci, d["belirtec"], "Baska12345!")
    assert r.status_code == 410 and r.json()["hata_kodu"] == "BAGLANTI_GECERSIZ"


async def test_yeni_baglanti_eskisini_dusurur_suresi_gecen_acilmaz(
    kurulu_istemci: AsyncClient,
) -> None:
    h = await _admin(kurulu_istemci)
    k = await _davetli(kurulu_istemci, h)
    ilk = await _baglanti(kurulu_istemci, h, k["id"])
    ikinci = await _baglanti(kurulu_istemci, h, k["id"])
    assert (await _belirle(kurulu_istemci, ilk["belirtec"], "Guclu12345!")).status_code == 410
    conn = await asyncpg.connect(ASYNCPG_URL)
    try:
        await conn.execute(
            "UPDATE tenant_alfa.parola_baglantilari SET bitis = now() - interval '1 second' "
            "WHERE kullanici_id=$1",
            k["id"],
        )
    finally:
        await conn.close()
    assert (await _belirle(kurulu_istemci, ikinci["belirtec"], "Guclu12345!")).status_code == 410


async def test_sifirlama_acik_oturumlari_kapatir(kurulu_istemci: AsyncClient) -> None:
    h = await _admin(kurulu_istemci)
    k = await _davetli(kurulu_istemci, h, parola="Eskisi12345!")
    eski = (await _giris(kurulu_istemci, k["eposta"], "Eskisi12345!")).json()["data"]
    d = await _baglanti(kurulu_istemci, h, k["id"])
    assert d["tur"] == "sifirlama"
    assert (await _belirle(kurulu_istemci, d["belirtec"], "Yenisi12345!")).status_code == 200
    r = await kurulu_istemci.post(
        f"{API}/kimlik/yenile", json={"refresh_token": eski["refresh_token"]}, headers=T
    )
    assert r.status_code == 401
    assert (await _giris(kurulu_istemci, k["eposta"], "Eskisi12345!")).status_code == 401
    assert (await _giris(kurulu_istemci, k["eposta"], "Yenisi12345!")).status_code == 200


async def test_yonetici_kendinden_yetkiliyi_ve_pasifi_sifirlayamaz(
    kurulu_istemci: AsyncClient,
) -> None:
    h = await _admin(kurulu_istemci)
    rol = f"ik-{uuid.uuid4().hex[:6]}"
    # Rol oluşturma ucu yok; kullanıcı yöneten ama tam yetkili olmayan rol doğrudan yazılır.
    conn = await asyncpg.connect(ASYNCPG_URL)
    try:
        await conn.execute(
            "WITH r AS (INSERT INTO tenant_alfa.rol (ad, aciklama) VALUES ($1, '') RETURNING id) "
            "INSERT INTO tenant_alfa.rol_izin (rol_id, izin_id) SELECT r.id, i.id FROM r, "
            "tenant_alfa.izin i WHERE i.kod IN ('kullanici:oku', 'kullanici:yaz')",
            rol,
        )
    finally:
        await conn.close()
    ik = await onayci_basliklari(kurulu_istemci, h, roller=(rol,))
    admin_id = (await kurulu_istemci.get(f"{API}/kimlik/ben", headers=h)).json()["data"]["id"]
    r = await kurulu_istemci.post(f"{API}/kullanicilar/{admin_id}/parola-baglantisi", headers=ik)
    assert r.status_code == 403
    k = await _davetli(kurulu_istemci, h)
    await _baglanti(kurulu_istemci, ik, k["id"])  # yetkisiz hesaba üretebilir
    await kurulu_istemci.patch(f"{API}/kullanicilar/{k['id']}", json={"aktif": False}, headers=h)
    r = await kurulu_istemci.post(f"{API}/kullanicilar/{k['id']}/parola-baglantisi", headers=h)
    assert r.status_code == 409


async def test_unuttum_hesap_sizdirmaz_ve_epostalar(
    kurulu_istemci: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    gidenler: list[dict[str, str]] = []

    async def _gonder(self: object, **kw: str) -> bool:
        gidenler.append(kw)
        return True

    monkeypatch.setattr(kanallar.EPostaKanali, "gonder", _gonder)
    h = await _admin(kurulu_istemci)
    k = await _davetli(kurulu_istemci, h, parola="Eskisi12345!")

    async def iste(eposta: str) -> Any:
        return await kurulu_istemci.post(
            f"{API}/kimlik/parola-sifirlama/iste", json={"eposta": eposta}, headers=T
        )

    # E-posta kanalı kapalı: arayüz kişiyi yöneticiye yönlendirir, bağlantı üretilmez.
    r = await kurulu_istemci.get(f"{API}/kimlik/parola-sifirlama/durum")
    assert r.json()["data"]["eposta_acik"] is False
    assert (await iste(k["eposta"])).status_code == 200 and gidenler == []

    ayar = get_settings()
    monkeypatch.setattr(ayar, "smtp_host", "smtp.test")
    monkeypatch.setattr(ayar, "arayuz_adresi", "https://fabrika.test/")
    var, yok = await iste(k["eposta"]), await iste("olmayan@alfa.test")
    assert var.status_code == yok.status_code == 200
    assert var.json()["message"] == yok.json()["message"]
    assert [g["alici_eposta"] for g in gidenler] == [k["eposta"]]
    assert "https://fabrika.test/parola-belirle#b=" in gidenler[0]["govde"]
    belirtec = gidenler[0]["govde"].split("#b=")[1].split("&")[0]
    assert (await _belirle(kurulu_istemci, belirtec, "Yenisi12345!")).status_code == 200
