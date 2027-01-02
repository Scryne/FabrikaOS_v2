"""Para birimi ayrımı ve ödeme iptali (ters kayıt).

Kendi firmasında koşar: dövizli kayıt göçün geri alınmasını durdurur, alfa/beta'yı indiren göç
testleri bundan etkilenmemeli.
"""

from __future__ import annotations

import asyncio
from typing import Any

import pytest
from httpx import AsyncClient

from app.control_plane.provizyon import tenant_provizyonla
from app.core.db import fanout
from tests.conftest import TEST_URL, onayci_basliklari
from tests.test_s29_finans import _firma, _giris

API = "/api/v1"
DOVIZ = {"slug": "doviz", "eposta": "admin@doviz.test", "parola": "Doviz12345!"}


@pytest.fixture(scope="module", autouse=True)
def doviz_firmasi(test_db: str) -> None:
    asyncio.run(
        tenant_provizyonla(
            slug=DOVIZ["slug"],
            ad="Döviz Fabrika",
            admin_eposta=DOVIZ["eposta"],
            admin_parola=DOVIZ["parola"],
            plan_kodu="kurumsal",
            db_url=test_db,
        )
    )


async def _kesilmis(
    istemci: AsyncClient, h: dict[str, str], onayci: dict[str, str], firma: int, para: str | None
) -> dict[str, Any]:
    r = await istemci.post(
        f"{API}/faturalar",
        json={
            "tur": "satis",
            "firma_id": firma,
            "fatura_tarihi": "2026-10-01",
            "vade_gun": 0,
            "para_birimi": para,
            "kalemler": [{"aciklama": "Kesim", "miktar": "1", "birim_fiyat": "100"}],
        },
        headers=h,
    )
    assert r.status_code == 201, r.text
    f = r.json()["data"]
    await istemci.post(f"{API}/faturalar/{f['id']}/gonder", headers=h)
    r = await istemci.post(f"{API}/faturalar/{f['id']}/kes", headers=onayci)
    assert r.status_code == 200, r.text
    return dict(r.json()["data"])


async def _bakiye(istemci: AsyncClient, h: dict[str, str], firma: int, para: str) -> float:
    r = await istemci.get(f"{API}/cari-hesaplar/{firma}/ekstre?para_birimi={para}", headers=h)
    assert r.status_code == 200, r.text
    return float(r.json()["data"]["bakiye"])


async def _ozet(istemci: AsyncClient, h: dict[str, str], para: str) -> dict[str, Any]:
    d = (await istemci.get(f"{API}/finans/ozet", headers=h)).json()["data"]
    assert d["para_birimi"] == "TRY"
    bos = {"acik_alacak": 0.0, "vadesi_gecen_alacak": 0.0, "bu_ay_tahsilat": 0.0}
    return next((b for b in [d, *d["dovizler"]] if b["para_birimi"] == para), bos)


async def test_dovizli_tutarlar_toplanmaz(kurulu_istemci: AsyncClient) -> None:
    h = await _giris(kurulu_istemci, DOVIZ)
    onayci = await onayci_basliklari(kurulu_istemci, h, roller=("finans-onaylayan",))
    firma = await _firma(kurulu_istemci, h)
    once_try, once_eur = (
        await _ozet(kurulu_istemci, h, "TRY"),
        await _ozet(kurulu_istemci, h, "EUR"),
    )
    await _kesilmis(kurulu_istemci, h, onayci, firma, None)
    eur = await _kesilmis(kurulu_istemci, h, onayci, firma, "EUR")
    assert eur["para_birimi"] == "EUR"

    assert await _bakiye(kurulu_istemci, h, firma, "TRY") == 120.0
    assert await _bakiye(kurulu_istemci, h, firma, "EUR") == 120.0
    sonra_try, sonra_eur = (
        await _ozet(kurulu_istemci, h, "TRY"),
        await _ozet(kurulu_istemci, h, "EUR"),
    )
    assert round(sonra_try["acik_alacak"] - once_try["acik_alacak"], 2) == 120.0
    assert round(sonra_eur["acik_alacak"] - once_eur["acik_alacak"], 2) == 120.0

    y = (await kurulu_istemci.get(f"{API}/finans/yaslandirma?para_birimi=EUR", headers=h)).json()[
        "data"
    ]
    assert next(x for x in y["alacak"]["firmalar"] if x["firma_id"] == firma)["toplam"] == 120.0

    liste = (await kurulu_istemci.get(f"{API}/cari-hesaplar?adet=100", headers=h)).json()["data"]
    satirlar = [c for c in liste if c["firma_id"] == firma]
    assert [(c["para_birimi"], c["bakiye"], c["acik_fatura"]) for c in satirlar] == [
        ("TRY", 120.0, 1),
        ("EUR", 120.0, 1),
    ]
    assert len({c["id"] for c in satirlar}) == 2

    # EUR faturaya TRY tahsilat bağlanamaz.
    r = await kurulu_istemci.post(
        f"{API}/odemeler",
        json={
            "tur": "tahsilat",
            "firma_id": firma,
            "fatura_id": eur["id"],
            "tutar": "10",
            "tarih": "2026-10-02",
            "para_birimi": "TRY",
        },
        headers=h,
    )
    assert r.status_code == 422


async def test_odeme_iptali_ters_kayit_yazar(kurulu_istemci: AsyncClient) -> None:
    h = await _giris(kurulu_istemci, DOVIZ)
    onayci = await onayci_basliklari(kurulu_istemci, h, roller=("finans-onaylayan",))
    firma = await _firma(kurulu_istemci, h)
    f = await _kesilmis(kurulu_istemci, h, onayci, firma, "USD")
    r = await kurulu_istemci.post(
        f"{API}/odemeler",
        json={
            "tur": "tahsilat",
            "firma_id": firma,
            "fatura_id": f["id"],
            "tutar": "120",
            "tarih": "2026-10-02",
        },
        headers=h,
    )
    assert r.status_code == 201, r.text
    o = r.json()["data"]
    assert o["para_birimi"] == "USD" and o["iptal_tarihi"] is None
    detay = f"{API}/faturalar/{f['id']}"
    assert (await kurulu_istemci.get(detay, headers=h)).json()["data"]["durum"] == "kapandi"
    assert await _bakiye(kurulu_istemci, h, firma, "USD") == 0.0

    iptal = f"{API}/odemeler/{o['id']}/iptal"
    assert (
        await kurulu_istemci.post(iptal, json={"neden": "  "}, headers=onayci)
    ).status_code == 422
    # Çift tık: tek ters kayıt.
    ikili = await asyncio.gather(
        *(
            kurulu_istemci.post(iptal, json={"neden": "Yanlış firma"}, headers=onayci)
            for _ in range(2)
        )
    )
    assert sorted(x.status_code for x in ikili) == [200, 409]
    d = next(x for x in ikili if x.status_code == 200).json()["data"]
    assert d["iptal_nedeni"] == "Yanlış firma" and d["iptal_tarihi"]

    sonra = (await kurulu_istemci.get(detay, headers=h)).json()["data"]
    assert (sonra["durum"], sonra["odenen_tutar"], sonra["acik_tutar"]) == ("kesildi", 0.0, 120.0)
    e = (
        await kurulu_istemci.get(f"{API}/cari-hesaplar/{firma}/ekstre?para_birimi=USD", headers=h)
    ).json()["data"]
    assert e["bakiye"] == 120.0
    assert sorted(x["tur"] for x in e["hareketler"]) == ["fatura_satis", "odeme_iptal", "tahsilat"]


async def test_odeme_iptali_onay_yetkisi_ister(kurulu_istemci: AsyncClient) -> None:
    h = await _giris(kurulu_istemci, DOVIZ)
    yetkisiz = await onayci_basliklari(kurulu_istemci, h, roller=("ik-onaylayan",))
    r = await kurulu_istemci.post(
        f"{API}/odemeler/1/iptal", json={"neden": "deneme"}, headers=yetkisiz
    )
    assert r.status_code == 403


async def test_goc_geri_alma_veri_kaybettirmez(kurulu_istemci: AsyncClient) -> None:
    """Dövizli cari varken geri alma durur; kayıt yerinde kalır."""
    h = await _giris(kurulu_istemci, DOVIZ)
    onayci = await onayci_basliklari(kurulu_istemci, h, roller=("finans-onaylayan",))
    firma = await _firma(kurulu_istemci, h)
    await _kesilmis(kurulu_istemci, h, onayci, firma, "GBP")
    with pytest.raises(RuntimeError, match="TRY dışında"):
        await asyncio.to_thread(
            fanout.tenant_indir_tek, DOVIZ["slug"], "f1b3d5a7c9e2", db_url=TEST_URL
        )
    assert await _bakiye(kurulu_istemci, h, firma, "GBP") == 120.0
