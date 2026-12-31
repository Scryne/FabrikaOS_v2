"""Denetim turu 7 — ölçüm CSV'si, enerji birimi, üretim tekrar girişi, liste sorgu sayısı."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime, timedelta

import pytest
from httpx import AsyncClient
from sqlalchemy import event
from sqlalchemy.ext.asyncio import AsyncEngine

from app.modules.saha.csv_ice import CsvGecersiz, csv_satirlari_coz
from tests.conftest import ALFA
from tests.test_s16_entitlement import _giris
from tests.test_s25_depo_sayim import _lokasyon

API = "/api/v1"
BASLIK = "makine_kod;zaman;planlanan_sure_dk;durus_sure_dk;toplam_adet;saglam_adet;ideal_cevrim_sn"


def test_csv_noktali_virgul_ve_virgullu_ondalik() -> None:
    satir = "M1;2026-12-01T08:00:00+03:00;60;2,5;100;98;12,75"
    (p,) = csv_satirlari_coz(f"{BASLIK}\n{satir}\n", cihaz_kod="GW")
    assert (p.durus_sure_dk, p.ideal_cevrim_sn, p.vardiya) == (2.5, 12.75, None)


def test_csv_fazla_kolon_ve_hatali_alan_sessizce_gecmez() -> None:
    # Virgüllü dosyada virgüllü ondalık: hücreler bir sağa kayar.
    metin = BASLIK.replace(";", ",") + "\nM1,2026-12-01T08:00:00+03:00,60,2,5,100,98,12\n"
    with pytest.raises(CsvGecersiz, match="fazla kolon"):
        csv_satirlari_coz(metin, cihaz_kod="GW")
    with pytest.raises(CsvGecersiz, match="toplam_adet"):
        csv_satirlari_coz(f"{BASLIK}\nM1;2026-12-01T08:00:00+03:00;60;0;x;98;12\n", cihaz_kod="GW")


async def test_enerji_trendi_birimleri_karistirmaz(kurulu_istemci: AsyncClient) -> None:
    c = kurulu_istemci
    h = await _giris(c, ALFA)
    an = "2025-03-04T10:15:00+03:00"
    aralik = {"baslangic": "2025-03-04T00:00:00+03:00", "bitis": "2025-03-05T00:00:00+03:00"}
    for tur, miktar, birim in (
        ("elektrik", 500, "kWh"),
        ("elektrik", 2, "MWh"),
        ("dogalgaz", 30, "m3"),
    ):
        govde = {"enerji_turu": tur, "tuketim": miktar, "birim": birim, "zaman": an}
        r = await c.post(f"{API}/enerji-tuketimleri", json=govde, headers=h)
        assert r.status_code == 201, r.text
    for kova in ("saat", "gun"):
        r = await c.get(
            f"{API}/enerji-tuketimleri/trend", params={**aralik, "aralik": kova}, headers=h
        )
        assert {(n["enerji_turu"], n["birim"], n["toplam"]) for n in r.json()["data"]} == {
            ("elektrik", "kwh", 2500.0),
            ("dogalgaz", "m3", 30.0),
        }


async def _makine(c: AsyncClient, h: dict[str, str]) -> int:
    kod = f"D7K-{uuid.uuid4().hex[:6]}"
    r = await c.post(f"{API}/makineler", json={"kod": kod, "ad": kod}, headers=h)
    assert r.status_code == 201, r.text
    return int(r.json()["data"]["id"])


async def test_uretim_girisi_ayni_anahtarla_bir_kez_yazilir(kurulu_istemci: AsyncClient) -> None:
    c = kurulu_istemci
    h = await _giris(c, ALFA)
    mid = await _makine(c, h)
    govde = {
        "makine_id": mid,
        "planlanan_sure_dk": 60,
        "durus_sure_dk": 5,
        "toplam_adet": 100,
        "saglam_adet": 97,
        "ideal_cevrim_sn": 20,
    }
    ah = {**h, "Idempotency-Key": uuid.uuid4().hex}
    ilk = await c.post(f"{API}/uretim-verileri", json=govde, headers=ah)
    tekrar = await c.post(f"{API}/uretim-verileri", json=govde, headers=ah)
    assert (ilk.status_code, tekrar.status_code) == (201, 201), tekrar.text
    assert ilk.json()["data"]["id"] == tekrar.json()["data"]["id"]
    baska = await c.post(f"{API}/uretim-verileri", json={**govde, "toplam_adet": 999}, headers=ah)
    assert baska.status_code == 409
    liste = await c.get(f"{API}/uretim-verileri?makine_id={mid}", headers=h)
    assert liste.json()["meta"]["toplam"] == 1


async def test_sayim_listesi_sorgu_sayisi_kayitla_artmaz(
    kurulu_istemci: AsyncClient, test_engine: AsyncEngine
) -> None:
    c = kurulu_istemci
    h = await _giris(c, ALFA)
    sorgular: list[str] = []

    def say(_b: object, _c: object, ifade: str, *_a: object) -> None:
        sorgular.append(ifade)

    async def olc() -> int:
        sorgular.clear()
        event.listen(test_engine.sync_engine, "before_cursor_execute", say)
        try:
            assert (await c.get(f"{API}/sayimlar", headers=h)).status_code == 200
        finally:
            event.remove(test_engine.sync_engine, "before_cursor_execute", say)
        return len(sorgular)

    async def ac() -> None:
        lok = await _lokasyon(c, h)
        r = await c.post(f"{API}/sayimlar", json={"lokasyon_id": lok}, headers=h)
        assert r.status_code == 201, r.text

    await ac()
    once = await olc()
    for _ in range(4):
        await ac()
    assert once > 0
    assert await olc() == once


async def test_kaza_gelecekte_olamaz_ve_detay_capa_baglantisini_verir(
    kurulu_istemci: AsyncClient,
) -> None:
    c = kurulu_istemci
    h = await _giris(c, ALFA)
    ileri = (datetime.now(UTC) + timedelta(days=2)).isoformat()
    r = await c.post(f"{API}/is-kazalari", json={"tur": "kaza", "olay_tarihi": ileri}, headers=h)
    assert r.status_code == 422
    kid = (await c.post(f"{API}/is-kazalari", json={"tur": "kaza"}, headers=h)).json()["data"]["id"]
    capa = await c.post(f"{API}/is-kazalari/{kid}/capa", json={}, headers=h)
    assert capa.status_code in (200, 201), capa.text
    detay = (await c.get(f"{API}/is-kazalari/{kid}", headers=h)).json()["data"]
    assert detay["capa_uygunsuzluk_id"] is not None


async def test_teslimat_gunlugu_gecersiz_durumu_reddeder(kurulu_istemci: AsyncClient) -> None:
    h = await _giris(kurulu_istemci, ALFA)
    r = await kurulu_istemci.get(f"{API}/webhooklar/teslimatlar?durum=yok", headers=h)
    assert r.status_code == 422


async def test_talebin_hedef_tarihi_duzenlenebilir(kurulu_istemci: AsyncClient) -> None:
    c = kurulu_istemci
    h = await _giris(c, ALFA)
    r = await c.post(f"{API}/talepler", json={"baslik": "D7", "tur": "destek"}, headers=h)
    assert r.status_code == 201, r.text
    tid = r.json()["data"]["id"]
    yeni = {"hedef_tarih": "2030-05-06T09:00:00+03:00"}
    r = await c.patch(f"{API}/talepler/{tid}", json=yeni, headers=h)
    assert datetime.fromisoformat(r.json()["data"]["hedef_tarih"]) == datetime.fromisoformat(
        yeni["hedef_tarih"]
    )
