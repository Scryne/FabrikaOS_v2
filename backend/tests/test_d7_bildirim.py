"""Denetim turu 7 — bildirim üretimi, webhook teslimatı ve yarım kalan arka plan işleri."""

from __future__ import annotations

import asyncio
import uuid
from datetime import UTC, datetime, timedelta

import httpx
import pytest
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.core.config import get_settings
from app.core.db.tenancy import search_path_ayarla
from app.core.exceptions import DogrulamaHatasi
from app.core.olaylar import GidenOlay, olay_yayinla
from app.modules.bildirim.hedefleme import bildirim_metni, bildirim_verisi
from app.modules.bildirim.models import Bildirim, BildirimTercihi
from app.modules.bildirim.uretici import tenant_uretici_turu
from app.modules.bildirim.zamanli import YARIM_KALDI, tenant_zamanli_taramalar
from app.modules.entegrasyon import hedef
from app.modules.entegrasyon.relay import tenant_relay_turu
from app.modules.entegrasyon.service import url_dogrula
from app.modules.rapor.models import Rapor
from tests.conftest import ALFA
from tests.test_s18_relay import _abonelik_ekle, _teslimatlar, temiz  # noqa: F401 — fixture
from tests.test_svb_bildirim import _bildirim_sayisi, _kullanici_id, _olay_ekle, oturum, sm

__all__ = ["oturum", "sm", "temiz"]  # fikstürler
_SM = async_sessionmaker[AsyncSession]


async def test_gec_commit_olan_olay_atlanmaz(test_db: str, sm: _SM, oturum: AsyncSession) -> None:
    admin = await _kullanici_id(oturum, "alfa", ALFA["eposta"])
    async with sm() as gec:
        await gec.begin()
        await search_path_ayarla(gec, "alfa")
        olay = await olay_yayinla(
            gec, olay_turu="stok.kritik", govde={"malzeme_id": 900_001, "kod": "GEC"}
        )
        gec_id = olay.id
        erken = {"malzeme_id": 900_002, "kod": "ERKEN"}
        sonraki = await _olay_ekle(sm, "alfa", "stok.kritik", erken)
        assert sonraki > gec_id
        await tenant_uretici_turu(sm, "alfa")
        await gec.commit()
    await tenant_uretici_turu(sm, "alfa")
    assert await _bildirim_sayisi(oturum, "alfa", sonraki, admin) == 1
    assert await _bildirim_sayisi(oturum, "alfa", gec_id, admin) == 1


class _Kanal:
    def __init__(self) -> None:
        self.giden: list[str] = []

    async def gonder(self, *, alici_eposta: str, baslik: str, govde: str) -> bool:
        self.giden.append(alici_eposta)
        return True


async def test_uygulama_ici_kapali_eposta_acik_kullanici_eposta_alir(
    test_db: str, sm: _SM, oturum: AsyncSession
) -> None:
    admin = await _kullanici_id(oturum, "alfa", ALFA["eposta"])
    async with sm() as s, s.begin():
        await search_path_ayarla(s, "alfa")
        s.add(
            BildirimTercihi(
                kullanici_id=admin, olay_turu="mrp.tetiklendi", uygulama_ici=False, eposta=True
            )
        )
    olay = await _olay_ekle(sm, "alfa", "mrp.tetiklendi", {"id": 5, "kod": "SS-1"})
    kanal = _Kanal()
    # Eşzamanlı iki üretici: ileti bir kez gider.
    await asyncio.gather(
        *(tenant_uretici_turu(sm, "alfa", eposta_kanali=kanal) for _ in range(3))  # type: ignore[arg-type]
    )
    assert kanal.giden == [ALFA["eposta"]]
    assert await _bildirim_sayisi(oturum, "alfa", olay, admin) == 0


def test_makine_olaylarinda_kod_ve_derin_baglanti_var() -> None:
    g = {"makine_id": 7, "makine_kod": "CNC-1"}
    assert bildirim_metni("ariza.olustu", g)[0].endswith("CNC-1")
    assert bildirim_verisi("oee.dustu", g) == {"kaynak_tur": "makine", "kaynak_id": 7}
    assert bildirim_verisi("stok.kritik", {"malzeme_id": 3})["kaynak_id"] == 3


async def test_iki_relay_ayni_teslimati_bir_kez_gonderir(temiz: _SM) -> None:  # noqa: F811
    await _abonelik_ekle(
        temiz, "alfa", ad="a", url="https://a.test/", gizli_anahtar="x" * 32, olay_turleri=[]
    )
    async with temiz() as s, s.begin():
        await search_path_ayarla(s, "alfa")
        for i in range(5):
            await olay_yayinla(s, olay_turu="stok.kritik", govde={"malzeme_id": 900_000 + i})
    alinan: list[str] = []

    async def alici(istek: httpx.Request) -> httpx.Response:
        await asyncio.sleep(0.02)
        alinan.append(istek.headers["X-FabrikaOS-Teslimat"])
        return httpx.Response(200)

    async with httpx.AsyncClient(transport=httpx.MockTransport(alici)) as http:
        await asyncio.gather(*(tenant_relay_turu(temiz, "alfa", http=http) for _ in range(3)))
        await tenant_relay_turu(temiz, "alfa", http=http)
    assert len(alinan) == len(set(alinan)) == 5


async def test_yarida_kesilen_tur_gonderileni_yeniden_yollamaz(temiz: _SM) -> None:  # noqa: F811
    await _abonelik_ekle(
        temiz, "alfa", ad="a", url="https://a.test/", gizli_anahtar="x" * 32, olay_turleri=[]
    )
    async with temiz() as s, s.begin():
        await search_path_ayarla(s, "alfa")
        for i in range(2):
            await olay_yayinla(s, olay_turu="stok.kritik", govde={"malzeme_id": 900_000 + i})
    sayac = 0

    def alici(istek: httpx.Request) -> httpx.Response:
        nonlocal sayac
        sayac += 1
        if sayac == 2:
            raise RuntimeError("süreç kapandı")
        return httpx.Response(200)

    async with httpx.AsyncClient(transport=httpx.MockTransport(alici)) as http:
        with pytest.raises(RuntimeError):
            await tenant_relay_turu(temiz, "alfa", http=http)
    assert [t.durum for t in await _teslimatlar(temiz, "alfa")] == ["basarili", "beklemede"]


@pytest.mark.parametrize(
    ("ip", "serbest"),
    [
        ("8.8.8.8", True),
        ("10.1.2.3", False),
        ("192.168.1.5", False),
        ("169.254.169.254", False),
        ("::ffff:10.0.0.1", False),
        ("fe80::1%3", False),
        ("127.0.0.1", False),
    ],
)
def test_webhook_hedefi_ic_ag_olamaz(
    monkeypatch: pytest.MonkeyPatch, ip: str, serbest: bool
) -> None:
    uretim = get_settings().model_copy(update={"app_env": "prod"})
    monkeypatch.setattr(hedef, "get_settings", lambda: uretim)
    assert hedef.adres_serbest_mi(ip) is serbest


async def test_ic_aga_cozulen_ad_teslim_edilmez(monkeypatch: pytest.MonkeyPatch) -> None:
    gidilen: list[httpx.Request] = []

    def ic(istek: httpx.Request) -> httpx.Response:
        gidilen.append(istek)
        return httpx.Response(200)

    adres = "10.0.0.9"

    async def coz(*_a: object, **_k: object) -> list[tuple]:
        return [(2, 1, 6, "", (adres, 443))]

    monkeypatch.setattr(asyncio.get_running_loop(), "getaddrinfo", coz)
    tasima = hedef.HedefDenetimliTasima(httpx.MockTransport(ic))
    async with httpx.AsyncClient(transport=tasima) as http:
        with pytest.raises(httpx.ConnectError):
            await http.post("https://ic.firma.test/x", content=b"1")
        assert gidilen == []
        adres = "93.184.216.34"
        await http.post("https://dis.firma.test/x", content=b"1")
    assert gidilen[0].url.host == adres and gidilen[0].headers["host"] == "dis.firma.test"
    assert gidilen[0].extensions["sni_hostname"] == "dis.firma.test"
    with pytest.raises(DogrulamaHatasi):
        url_dogrula("https://10.0.0.9/x")


async def test_yarim_kalan_rapor_basarisiz_olur(test_db: str, sm: _SM) -> None:
    async with sm() as s, s.begin():
        await search_path_ayarla(s, "alfa")
        eski = Rapor(kod=f"Y-{uuid.uuid4().hex[:6]}", tur="stok", bicim="pdf")
        yeni = Rapor(kod=f"Y-{uuid.uuid4().hex[:6]}", tur="stok", bicim="pdf")
        s.add_all([eski, yeni])
        await s.flush()
        await s.execute(
            update(Rapor)
            .where(Rapor.id == eski.id)
            .values(durum="hazirlaniyor", guncelleme_tarihi=datetime.now(UTC) - timedelta(hours=2))
        )
        idler = (eski.id, yeni.id)
    sonuc = await tenant_zamanli_taramalar(sm, "alfa")
    assert sonuc["yarim.kalan"] == 1
    async with sm() as s:
        await search_path_ayarla(s, "alfa")
        r = {x.id: x for x in (await s.execute(select(Rapor).where(Rapor.id.in_(idler)))).scalars()}
    assert (r[idler[0]].durum, r[idler[0]].hata) == ("basarisiz", YARIM_KALDI)
    assert r[idler[1]].durum == "kuyrukta"


async def test_bildirim_uretmeyen_olay_da_islenmis_sayilir(test_db: str, sm: _SM) -> None:
    olay = await _olay_ekle(sm, "alfa", "is_emri.kapandi", {"is_emri_id": 1})
    while await tenant_uretici_turu(sm, "alfa"):
        pass
    async with sm() as s:
        await search_path_ayarla(s, "alfa")
        assert await s.scalar(select(GidenOlay.bildirim_islendi).where(GidenOlay.id == olay))
        assert not (
            await s.execute(select(Bildirim.id).where(Bildirim.giden_olay_id == olay))
        ).all()
