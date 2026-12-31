"""Denetim turu 7 — stok doğruluğu: sayım, birim, yuvarlama, tekrar istek, reçete tüketimi."""

from __future__ import annotations

import asyncio
import uuid

import asyncpg
from httpx import AsyncClient

from tests.conftest import ALFA, ASYNCPG_URL
from tests.test_s16_entitlement import _giris
from tests.test_s25_depo_sayim import (
    API,
    _bakiye,
    _hareket,
    _kullanici,
    _lokasyon,
    _malzeme,
    _toplam,
)
from tests.test_s25b_siparis import _onayli_talep, _tedarikci


async def _outbox(olay_turu: str, alan: str, deger: int) -> int:
    baglanti = await asyncpg.connect(ASYNCPG_URL)
    try:
        return int(
            await baglanti.fetchval(
                "SELECT count(*) FROM tenant_alfa.giden_olaylar "
                "WHERE olay_turu = $1 AND (govde->>$2)::bigint = $3",
                olay_turu,
                alan,
                deger,
            )
        )
    finally:
        await baglanti.close()


async def _say(c: AsyncClient, h: dict[str, str], sid: int, mid: int, miktar: float) -> dict:
    r = await c.put(
        f"{API}/sayimlar/{sid}/satirlar",
        json={"malzeme_id": mid, "sayilan_miktar": miktar},
        headers=h,
    )
    assert r.status_code == 200, r.text
    return r.json()["data"]["satirlar"][0]


async def test_yeniden_sayim_aradaki_hareketi_iki_kez_saymaz(kurulu_istemci: AsyncClient) -> None:
    c = kurulu_istemci
    admin = await _giris(c, ALFA)
    onaylayan = await _kullanici(c, admin, ["admin"])
    lok, mid = await _lokasyon(c, admin), await _malzeme(c, admin, kritik_stok=145)
    await _hareket(c, admin, mid, "giris", 100, lokasyon_id=lok)
    sid = (await c.post(f"{API}/sayimlar", json={"lokasyon_id": lok}, headers=admin)).json()[
        "data"
    ]["id"]
    assert (await _say(c, admin, sid, mid, 95))["fark"] == -5
    await _hareket(c, admin, mid, "giris", 50, lokasyon_id=lok)
    # Yeniden sayılan 145, o anki 150'ye göre −5'tir (eskiden 100'e göre +45 çıkıyordu).
    satir = await _say(c, admin, sid, mid, 145)
    assert (satir["sistem_miktari"], satir["fark"]) == (150, -5)
    await c.post(f"{API}/sayimlar/{sid}/gonder", headers=admin)
    r = await c.post(f"{API}/sayimlar/{sid}/onayla", headers=onaylayan)
    assert r.status_code == 200, r.text
    assert await _toplam(c, admin, mid) == 145
    # Sayımla kritik eşiğe inen malzeme de olay üretir.
    assert await _outbox("stok.kritik", "malzeme_id", mid) == 1


async def test_satiri_sayan_baskasinin_actigi_sayimi_onaylayamaz(
    kurulu_istemci: AsyncClient,
) -> None:
    c = kurulu_istemci
    admin = await _giris(c, ALFA)
    acan = await _kullanici(c, admin, ["depo"])
    lok, mid = await _lokasyon(c, admin), await _malzeme(c, admin)
    sid = (await c.post(f"{API}/sayimlar", json={"lokasyon_id": lok}, headers=acan)).json()["data"][
        "id"
    ]
    await _say(c, admin, sid, mid, 500)
    await c.post(f"{API}/sayimlar/{sid}/gonder", headers=acan)
    assert (await c.post(f"{API}/sayimlar/{sid}/onayla", headers=admin)).status_code == 403
    assert await _toplam(c, admin, mid) == 0


async def test_hareketi_olan_malzemenin_birimi_degismez(kurulu_istemci: AsyncClient) -> None:
    c = kurulu_istemci
    h = await _giris(c, ALFA)
    mid = await _malzeme(c, h, max_stok=10)
    r = await c.patch(f"{API}/malzemeler/{mid}", json={"birim": "kg", "max_stok": None}, headers=h)
    assert r.status_code == 200 and r.json()["data"]["max_stok"] is None, r.text
    await _hareket(c, h, mid, "giris", 5)
    r = await c.patch(f"{API}/malzemeler/{mid}", json={"birim": "ton"}, headers=h)
    assert r.status_code == 409 and r.json()["hata_kodu"] == "BIRIM_KILITLI"
    r = await c.patch(f"{API}/malzemeler/{mid}", json={"birim": "kg", "ad": "Aynı"}, headers=h)
    assert r.status_code == 200


async def test_talep_kalemi_birimi_malzemeyle_ayni_olmali(kurulu_istemci: AsyncClient) -> None:
    c = kurulu_istemci
    h = await _giris(c, ALFA)
    mid = await _malzeme(c, h, birim="kg")
    r = await c.post(
        f"{API}/satinalma-talepleri",
        json={"baslik": "x", "kalemler": [{"malzeme_id": mid, "miktar": 5, "birim": "ton"}]},
        headers=h,
    )
    assert r.status_code == 422 and r.json()["hata_kodu"] == "BIRIM_UYUSMAZLIGI"


async def test_fazla_ondalik_ve_tasan_miktar_422(kurulu_istemci: AsyncClient) -> None:
    c = kurulu_istemci
    h = await _giris(c, ALFA)
    mid = await _malzeme(c, h)
    for miktar in ("0.0004", "1.2345", "1e20", "NaN"):
        r = await _hareket(c, h, mid, "giris", miktar)
        assert r.status_code == 422, (miktar, r.text)


async def test_eszamanli_ayni_anahtar_tek_hareket_ve_baska_govdeye_409(
    kurulu_istemci: AsyncClient,
) -> None:
    c = kurulu_istemci
    h = await _giris(c, ALFA)
    mid, baska = await _malzeme(c, h), await _malzeme(c, h)
    ha = {**h, "Idempotency-Key": uuid.uuid4().hex}
    cevaplar = await asyncio.gather(*(_hareket(c, ha, mid, "giris", 7) for _ in range(4)))
    assert all(r.status_code == 201 for r in cevaplar), [r.text for r in cevaplar]
    assert len({r.json()["data"]["id"] for r in cevaplar}) == 1
    assert await _toplam(c, h, mid) == 7
    r = await _hareket(c, ha, baska, "giris", 7)
    assert r.status_code == 409 and r.json()["hata_kodu"] == "IDEMPOTENCY"
    # Aynı anahtar transferde: eskiden 500.
    r = await c.post(
        f"{API}/stok-transferleri",
        json={
            "malzeme_id": mid,
            "miktar": 1,
            "kaynak_lokasyon_id": next(iter(await _bakiye(c, h, mid))),
            "hedef_lokasyon_id": await _lokasyon(c, h),
        },
        headers=ha,
    )
    assert r.status_code == 409, r.text


async def _urun(c: AsyncClient, h: dict[str, str], kalemler: list[dict]) -> int:
    r = await c.post(
        f"{API}/urunler",
        json={"kod": f"U-{uuid.uuid4().hex[:8]}", "ad": "Ürün", "birim": "adet"},
        headers=h,
    )
    assert r.status_code == 201, r.text
    uid = int(r.json()["data"]["id"])
    r = await c.put(f"{API}/urunler/{uid}/recete", json={"kalemler": kalemler}, headers=h)
    assert r.status_code == 200, r.text
    return uid


async def _is_emri_kapat(c: AsyncClient, h: dict[str, str], uid: int, miktar: float):
    makine = await c.post(
        f"{API}/makineler", json={"kod": f"M-{uuid.uuid4().hex[:8]}", "ad": "M"}, headers=h
    )
    r = await c.post(
        f"{API}/is-emirleri",
        json={
            "baslik": "İş",
            "makine_id": makine.json()["data"]["id"],
            "urun_id": uid,
            "miktar": miktar,
        },
        headers=h,
    )
    assert r.status_code == 201, r.text
    ie = r.json()["data"]["id"]
    ben = (await c.get(f"{API}/kimlik/ben", headers=h)).json()["data"]["id"]
    for durum in ("atandi", "devam_ediyor", "kapandi"):
        r = await c.patch(
            f"{API}/is-emirleri/{ie}/durum",
            json={"durum": durum, "atanan_kullanici_id": ben},
            headers=h,
        )
        if r.status_code != 200:
            return r
    return r


async def test_recete_tuketimi_yuvarlanir_ve_stogun_durdugu_yerden_duser(
    kurulu_istemci: AsyncClient,
) -> None:
    c = kurulu_istemci
    h = await _giris(c, ALFA)
    raf = await _lokasyon(c, h)
    mid = await _malzeme(c, h, birim="kg", lot_takipli=True)
    for lot, miktar in (("L1", 1), ("L2", 5)):
        r = await _hareket(c, h, mid, "giris", miktar, lokasyon_id=raf, lot_no=lot)
        assert r.status_code == 201, r.text
    uid = await _urun(c, h, [{"malzeme_id": mid, "miktar": 0.333}])
    r = await _is_emri_kapat(c, h, uid, 4.5)  # 1,4985 → 1,499
    assert r.status_code == 200, r.text
    assert await _toplam(c, h, mid) == 4.501
    satirlar = (
        await c.get(f"{API}/stok-bakiyeleri", params={"malzeme_id": mid}, headers=h)
    ).json()["data"]
    kalan = {s["lot_no"]: s["miktar"] for s in satirlar if s["miktar"]}
    assert kalan == {"L2": 4.501}
    hareketler = (
        await c.get(f"{API}/stok-hareketleri", params={"malzeme_id": mid}, headers=h)
    ).json()["data"]
    assert round(sum(x["miktar"] for x in hareketler if x["tur"] == "cikis"), 3) == 1.499


async def test_her_ikisi_tipli_firmaya_ve_uzun_irsaliyeyle_siparis(
    kurulu_istemci: AsyncClient,
) -> None:
    c = kurulu_istemci
    h = await _giris(c, ALFA)
    mid = await _malzeme(c, h)
    talep = await _onayli_talep(c, h, mid, 10)
    firma = await _tedarikci(c, h, tip="her_ikisi")
    govde = {
        "talep_id": talep["id"],
        "tedarikci_firma_id": firma,
        "kalemler": [{"talep_kalemi_id": talep["kalemler"][0]["id"]}],
    }
    cevaplar = await asyncio.gather(
        *(c.post(f"{API}/satinalma-siparisleri", json=govde, headers=h) for _ in range(3))
    )
    assert sorted(r.status_code for r in cevaplar) == [201, 409, 409]
