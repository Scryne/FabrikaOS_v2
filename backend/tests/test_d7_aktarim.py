"""Denetim turu 7 — içe aktarma: sessizce yanlış okunan ya da düşen satır olmamalı."""

from __future__ import annotations

import io

import pytest
from httpx import AsyncClient
from openpyxl import Workbook

from app.modules.aktarim.ayristir import DosyaGecersiz, dosya_oku
from tests.conftest import ALFA
from tests.test_s16_entitlement import _giris
from tests.test_s21_aktarim import API, _dosya, _ek


def test_satir_numarasi_dosyadakiyle_ayni_ve_tasan_hucre_isaretli() -> None:
    s = dosya_oku("a.csv", b"kod;ad\n\nA;x\n\n\nB;y;kayan\n")
    assert [(x["kod"], x.no, x.tasan) for x in s] == [("A", 3, ""), ("B", 6, "kayan")]


def test_yinelenen_baslik_ve_taninmayan_kodlama_reddedilir() -> None:
    with pytest.raises(DosyaGecersiz, match="kod"):
        dosya_oku("a.csv", b"kod;Kod;ad\n1;2;3\n")
    with pytest.raises(DosyaGecersiz, match="kodlama"):
        dosya_oku("a.csv", b"kod;ad\n\x81\x8d;x\n")
    assert dosya_oku("a.csv", "kod\tad\nA\tŞ\n".encode("utf-16"))[0]["ad"] == "Ş"


async def _yukle(c: AsyncClient, h: dict[str, str], tur: str, eylem: str, govde) -> dict:
    r = await c.post(f"{API}/{tur}/{eylem}", files=govde, headers=h)
    assert r.status_code == 200, r.text
    return r.json()["data"]


async def test_excel_sayisi_oldugu_gibi_csv_binlik_belirsizse_hata(
    kurulu_istemci: AsyncClient,
) -> None:
    c = kurulu_istemci
    h = await _giris(c, ALFA)
    e = _ek()
    o = await _yukle(
        c, h, "malzeme", "onizle", _dosya(f"kod;ad;birim;max_stok\nB{e};Sac;kg;2.000\n")
    )
    assert "2000" in o["satirlar"][0]["hatalar"][0]["mesaj"]

    kitap = Workbook()
    sayfa = kitap.active
    assert sayfa is not None
    sayfa.append(["kod", "ad", "birim", "min_stok", "max_stok"])
    sayfa.append([f"X{e}", "Sac", "LT", 2.125, 2000])
    tampon = io.BytesIO()
    kitap.save(tampon)
    dosya = {"dosya": ("m.xlsx", tampon.getvalue(), "application/octet-stream")}
    assert (await _yukle(c, h, "malzeme", "uygula", dosya))["yeni"] == 1
    m = (await c.get("/api/v1/malzemeler", params={"arama": f"X{e}"}, headers=h)).json()["data"][0]
    assert (m["min_stok"], m["max_stok"], m["birim"]) == (2.125, 2000, "litre")


async def test_fazla_ondalik_kayan_satir_ve_501_satirdaki_hata_gorunur(
    kurulu_istemci: AsyncClient,
) -> None:
    c = kurulu_istemci
    h = await _giris(c, ALFA)
    o = await _yukle(
        c,
        h,
        "malzeme",
        "onizle",
        _dosya("kod,ad,birim,min_stok\nA,Sac,kg,1,2345\nB,Sac,kg,0.0004\n"),
    )
    mesajlar = [s["hatalar"][0]["mesaj"] for s in o["satirlar"]]
    assert "Başlığı olmayan kolonda" in mesajlar[0] and "ondalık" in mesajlar[1]

    satirlar = "".join(f"Z{i};Ad\n" for i in range(600)) + ";Kodsuz\n"
    o = await _yukle(c, h, "makine", "onizle", _dosya("kod;ad\n" + satirlar))
    assert o["hatali"] == 1 and len(o["satirlar"]) == 500
    assert [s["satir"] for s in o["satirlar"] if s["hatalar"]] == [602]


async def test_ayni_firma_turkce_i_ile_ikinci_kez_acilmaz(kurulu_istemci: AsyncClient) -> None:
    c = kurulu_istemci
    h = await _giris(c, ALFA)
    e = _ek()
    await _yukle(c, h, "firma", "uygula", _dosya(f"ad\nİZMİR ISI {e}\n"))
    o = await _yukle(
        c, h, "firma", "uygula", _dosya(f"ad;vergi_no\nizmir ısı {e.lower()};1234509876\n")
    )
    assert (o["yeni"], o["guncelle"]) == (0, 1)


async def test_ariza_durumuyla_yuklenen_makine_ariza_kaydi_acar(
    kurulu_istemci: AsyncClient,
) -> None:
    c = kurulu_istemci
    h = await _giris(c, ALFA)
    e = _ek()
    await _yukle(
        c, h, "makine", "uygula", _dosya(f"kod;ad;durum\nR{e};Pres;arıza\nQ{e};Torna;durdu\n")
    )
    await _yukle(c, h, "makine", "uygula", _dosya(f"kod;ad;durum\nQ{e};Torna;ARIZA\n"))
    for kod in (f"R{e}", f"Q{e}"):
        m = (await c.get("/api/v1/makineler", params={"arama": kod}, headers=h)).json()["data"][0]
        d = (await c.get(f"/api/v1/makineler/{m['id']}", headers=h)).json()["data"]
        assert d["durum"] == "ariza" and d["acik_ariza_kaydi_id"], d


async def test_stoklu_malzemenin_birimi_ice_aktarmayla_da_degismez(
    kurulu_istemci: AsyncClient,
) -> None:
    c = kurulu_istemci
    h = await _giris(c, ALFA)
    e = _ek()
    await _yukle(c, h, "malzeme", "uygula", _dosya(f"kod;ad;birim\nK{e};Sac;kg\n"))
    await _yukle(c, h, "acilis_stogu", "uygula", _dosya(f"malzeme_kod;miktar\nK{e};500\n"))
    o = await _yukle(c, h, "malzeme", "onizle", _dosya(f"kod;ad;birim\nK{e};Sac;ton\n"))
    assert o["satirlar"][0]["hatalar"][0]["alan"] == "birim"
