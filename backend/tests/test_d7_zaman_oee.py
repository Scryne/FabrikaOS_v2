"""Denetim turu 7 — iş günü sınırı ve OEE'nin her ekranda aynı çıkması."""

from __future__ import annotations

import uuid
from datetime import datetime, time, timedelta

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncEngine, async_sessionmaker

from app.core.db.tenancy import search_path_ayarla
from app.core.zaman import gun_araligi, is_gunu, is_saat_dilimi
from app.modules.analitik import repository as analitik
from app.modules.enerji import repository as enerji
from app.modules.ikiz import repository as ikiz
from app.modules.isemri.models import IsEmri
from app.modules.planlama import service as planlama
from app.modules.rapor import repository as rapor
from app.modules.uretim import service as uretim
from app.modules.vardiya.models import Vardiya
from tests.conftest import ALFA
from tests.test_s16_entitlement import _giris

API = "/api/v1"
DUN = is_gunu() - timedelta(days=1)


def _an(saat: int, dakika: int = 0) -> datetime:
    return datetime.combine(DUN, time(saat, dakika), is_saat_dilimi())


async def _post(c: AsyncClient, h: dict[str, str], yol: str, govde: dict[str, object]) -> dict:
    r = await c.post(f"{API}{yol}", json=govde, headers=h)
    assert r.status_code == 201, r.text
    return r.json()["data"]


async def _makine(c: AsyncClient, h: dict[str, str]) -> tuple[int, str]:
    kod = f"D7-{uuid.uuid4().hex[:6]}"
    return int((await _post(c, h, "/makineler", {"kod": kod, "ad": kod}))["id"]), kod


async def test_gece_uretimi_ve_cakisan_durus_her_yerde_ayni(
    kurulu_istemci: AsyncClient, test_engine: AsyncEngine
) -> None:
    c = kurulu_istemci
    h = await _giris(c, ALFA)
    mid, kod = await _makine(c, h)
    # 01:30 yerel = önceki günün 22:30 UTC'si: eskiden bir önceki güne yazılıyordu.
    await _post(
        c,
        h,
        "/uretim-verileri",
        {
            "makine_id": mid,
            "zaman": _an(1, 30).isoformat(),
            "planlanan_sure_dk": 480,
            "durus_sure_dk": 0,
            "toplam_adet": 300,
            "saglam_adet": 270,
            "ideal_cevrim_sn": 60,
        },
    )
    neden = await _post(
        c,
        h,
        "/durus-nedenleri",
        {"kod": f"N{uuid.uuid4().hex[:6]}", "ad": "D", "sinif": "plansiz"},
    )
    # 02:00–04:00 ve 03:00–05:00: birleşimi 180 dk (ayrı toplanınca 240).
    for bas, bit in ((2, 4), (3, 5)):
        await _post(
            c,
            h,
            "/durus-kayitlari",
            {
                "makine_id": mid,
                "neden_id": neden["id"],
                "baslangic": _an(bas).isoformat(),
                "bitis": _an(bit).isoformat(),
            },
        )

    esik, son = gun_araligi(DUN)
    sm = async_sessionmaker(test_engine, expire_on_commit=False)
    async with sm() as db:
        await search_path_ayarla(db, "alfa")
        pano = {m: t for m, _, t in await uretim.oee_ozet_toplamli(db, baslangic=esik, bitis=son)}[
            mid
        ]
        r_satir = [s for s in await rapor.uretim_satirlari(db, esik=esik) if s["makine_kod"] == kod]
        ikiz_t = (await ikiz.makine_pencere_toplamlari(db, esik=esik))[mid]
        seri = {s["gun"] for s in await analitik.gunluk_uretim_serisi(db, esik=esik)}
        toplam_seri = await analitik.gunluk_uretim_serisi(db, esik=esik)
        toplam = await analitik.uretim_toplamlari(db, esik=esik)
    assert pano.durus_sure_dk == 180
    assert [(s["gun"].date(), s["durus"]) for s in r_satir] == [(DUN, 180)]
    assert ikiz_t["durus"] == 180
    assert DUN in seri and DUN - timedelta(days=1) not in seri
    assert sum(s["durus"] for s in toplam_seri) == pytest.approx(toplam["durus"])


async def test_enerji_gun_kovasi_yerel_gunde_baslar(
    kurulu_istemci: AsyncClient, test_engine: AsyncEngine
) -> None:
    h = await _giris(kurulu_istemci, ALFA)
    mid, _ = await _makine(kurulu_istemci, h)
    for saat, miktar in ((1, 10), (14, 5)):
        await _post(
            kurulu_istemci,
            h,
            "/enerji-tuketimleri",
            {
                "makine_id": mid,
                "enerji_turu": "elektrik",
                "tuketim": miktar,
                "birim": "kWh",
                "zaman": _an(saat).isoformat(),
            },
        )
    async with async_sessionmaker(test_engine)() as db:
        await search_path_ayarla(db, "alfa")
        noktalar = await enerji.trend(db, makine_id=mid, aralik="gun")
    assert [(n["zaman"], n["toplam"]) for n in noktalar] == [(gun_araligi(DUN)[0], 15.0)]


async def test_dunden_sarkan_gece_vardiyasi_bu_sabahin_kapasitesidir(
    test_engine: AsyncEngine, kurulu_istemci: AsyncClient
) -> None:
    h = await _giris(kurulu_istemci, ALFA)
    mid, _ = await _makine(kurulu_istemci, h)
    ilk = is_gunu() + timedelta(days=3)
    async with async_sessionmaker(test_engine)() as db:
        await search_path_ayarla(db, "alfa")
        for v in (await db.execute(Vardiya.__table__.select())).all():
            await db.execute(
                Vardiya.__table__.update().where(Vardiya.id == v.id).values(aktif=False)
            )
        db.add(
            Vardiya(
                ad=f"Gece {uuid.uuid4().hex[:5]}",
                baslangic_saat=time(22),
                bitis_saat=time(6),
                aktif=True,
            )
        )
        db.add(IsEmri(kod=uuid.uuid4().hex[:20], baslik="gece", makine_id=mid, durum="acik"))
        await db.flush()
        c = await planlama.cizelge_hesapla(db, ilk_gun=ilk, gun_sayisi=1, makine_id=mid)
        await db.rollback()
    basi = datetime.combine(ilk, time(0), is_saat_dilimi())
    assert c["pencereler"][0] == {"baslangic": basi, "bitis": basi + timedelta(hours=6)}
