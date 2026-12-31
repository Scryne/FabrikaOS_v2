"""Denetim turu 7 — onay atlatma, tekrar bildirim, kapanmış kayıt, eşzamanlılık, çıktı güvenliği."""

from __future__ import annotations

import asyncio
import io
import json
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

import asyncpg
import pytest
from httpx import AsyncClient
from openpyxl import load_workbook
from pydantic import ValidationError
from sqlalchemy.exc import OperationalError
from sqlalchemy.ext.asyncio import AsyncEngine, async_sessionmaker

from app.core.db.tenancy import search_path_ayarla
from app.core.zaman import is_gunu
from app.ingestion import worker
from app.modules.bildirim.uretici import olay_hedefleri
from app.modules.rapor.uretici import RaporIcerik, pdf_uret, xlsx_uret
from app.modules.sozlesme.service import yaklasan_tara
from app.modules.talep.service import sla_tara
from app.platform.schemas import PlatformGuvenlikAyarDTO
from tests.conftest import ALFA, ASYNCPG_URL
from tests.test_s10_capa import _durum, _uygunsuzluk
from tests.test_s16_entitlement import _giris
from tests.test_s25_depo_sayim import _kullanici
from tests.test_s29_finans import _fatura, _firma
from tests.test_s31_satis import _kurulum, _siparis

API = "/api/v1"
BUGUN = is_gunu()


async def _sorgu(sql: str, *arg: Any) -> Any:
    b = await asyncpg.connect(ASYNCPG_URL, server_settings={"search_path": "tenant_alfa,public"})
    try:
        return await b.fetchval(sql, *arg)
    finally:
        await b.close()


async def _makine(c: AsyncClient, h: dict[str, str]) -> int:
    kod = f"D7-{uuid.uuid4().hex[:6]}"
    r = await c.post(f"{API}/makineler", json={"kod": kod, "ad": kod}, headers=h)
    return int(r.json()["data"]["id"])


async def _personel(c: AsyncClient, h: dict[str, str], **ek: Any) -> int:
    r = await c.post(
        f"{API}/personeller",
        json={"sicil_no": uuid.uuid4().hex[:10], "ad": "Deniz", "soyad": "Test", **ek},
        headers=h,
    )
    assert r.status_code == 201, r.text
    return int(r.json()["data"]["id"])


# ── Onay atlatma ─────────────────────────────────────────────────────────────


async def test_faturayi_duzenleyen_kesemez(kurulu_istemci: AsyncClient) -> None:
    c = kurulu_istemci
    h = await _giris(c, ALFA)
    acan = await _kullanici(c, h, ["admin"])
    f = await _fatura(c, acan, await _firma(c, h))
    r = await c.patch(f"{API}/faturalar/{f['id']}", json={"aciklama": "değişti"}, headers=h)
    assert r.status_code == 200, r.text
    assert (await c.post(f"{API}/faturalar/{f['id']}/gonder", headers=acan)).status_code == 200
    assert (await c.post(f"{API}/faturalar/{f['id']}/kes", headers=h)).status_code == 403
    baska = await _kullanici(c, h, ["admin"])
    assert (await c.post(f"{API}/faturalar/{f['id']}/kes", headers=baska)).status_code == 200


async def test_kendi_iznini_onaylayamaz_ve_cakisan_izin_onaylanmaz(
    kurulu_istemci: AsyncClient,
) -> None:
    c = kurulu_istemci
    h = await _giris(c, ALFA)
    onayci = await _kullanici(c, h, ["admin"])
    ben = (await c.get(f"{API}/kimlik/ben", headers=onayci)).json()["data"]["id"]
    pid = await _personel(c, h, kullanici_id=ben)

    async def izin() -> int:
        r = await c.post(
            f"{API}/izin-talepleri",
            json={
                "personel_id": pid,
                "izin_turu": "mazeret",
                "baslangic_tarihi": "2027-03-01",
                "bitis_tarihi": "2027-03-03",
            },
            headers=h,
        )
        assert r.status_code == 201, r.text
        iid = int(r.json()["data"]["id"])
        await c.post(f"{API}/izin-talepleri/{iid}/gonder", headers=h)
        return iid

    ilk, ikinci = await izin(), await izin()
    assert (await c.post(f"{API}/izin-talepleri/{ilk}/onayla", headers=onayci)).status_code == 403
    diger = await _kullanici(c, h, ["admin"])
    assert (await c.post(f"{API}/izin-talepleri/{ilk}/onayla", headers=diger)).status_code == 200
    r = await c.post(f"{API}/izin-talepleri/{ikinci}/onayla", headers=diger)
    assert (r.status_code, r.json()["hata_kodu"]) == (409, "IZIN_CAKISMA")


async def test_kapanmis_capaya_aksiyon_eklenmez(kurulu_istemci: AsyncClient) -> None:
    c = kurulu_istemci
    h = await _giris(c, ALFA)
    uid = (await _uygunsuzluk(c, h))["id"]
    await _durum(c, h, uid, "kok_neden", kok_neden="x")
    await _durum(c, h, uid, "aksiyon_plani")
    r = await c.post(
        f"{API}/uygunsuzluklar/{uid}/aksiyonlar",
        json={"tur": "duzeltici", "aciklama": "a", "termin_tarihi": "2027-01-05"},
        headers=h,
    )
    aid = r.json()["data"]["aksiyonlar"][0]["id"]
    # Açıkça gönderilen null boş bırakılabilen alanı temizler (eskiden "güncellendi" deyip atlardı).
    r = await c.patch(
        f"{API}/uygunsuzluklar/{uid}/aksiyonlar/{aid}", json={"termin_tarihi": None}, headers=h
    )
    assert r.json()["data"]["aksiyonlar"][0]["termin_tarihi"] is None, r.text
    for hedef in ("uygulama", "dogrulama", "kapandi"):
        await _durum(c, h, uid, hedef, **({"dogrulama_notu": "ok"} if hedef == "kapandi" else {}))
    r = await c.post(
        f"{API}/uygunsuzluklar/{uid}/aksiyonlar",
        json={"tur": "duzeltici", "aciklama": "sonradan"},
        headers=h,
    )
    assert r.status_code == 409
    r = await c.patch(
        f"{API}/uygunsuzluklar/{uid}/aksiyonlar/{aid}", json={"durum": "acik"}, headers=h
    )
    assert r.status_code == 409


# ── Finans ───────────────────────────────────────────────────────────────────


async def test_odeme_govdedeki_anahtarla_da_tekrarlanmaz(kurulu_istemci: AsyncClient) -> None:
    c = kurulu_istemci
    h = await _giris(c, ALFA)
    govde = {
        "tur": "tahsilat",
        "firma_id": await _firma(c, h),
        "tutar": "100.00",
        "tarih": BUGUN.isoformat(),
        "idempotency_anahtari": uuid.uuid4().hex,
    }
    yanitlar = await asyncio.gather(
        *(c.post(f"{API}/odemeler", json=govde, headers=h) for _ in range(4))
    )
    assert sorted(r.status_code for r in yanitlar) == [200, 200, 200, 201]
    assert len({r.json()["data"]["id"] for r in yanitlar}) == 1
    r = await c.post(f"{API}/odemeler", json={**govde, "tutar": "5.00"}, headers=h)
    assert r.status_code == 409
    yarin = (BUGUN + timedelta(days=1)).isoformat()
    r = await c.post(
        f"{API}/odemeler",
        json={**govde, "tarih": yarin, "idempotency_anahtari": uuid.uuid4().hex},
        headers=h,
    )
    assert r.status_code == 422


async def test_ayni_anda_onaylanan_siparisler_stogu_iki_kez_saymaz(
    kurulu_istemci: AsyncClient,
) -> None:
    c = kurulu_istemci
    h = await _giris(c, ALFA)
    onayci = await _kullanici(c, h, ["admin"])
    k = await _kurulum(c, h)  # 30 kg sac; ürün başına 2 kg
    a, b = await _siparis(c, h, k, "10"), await _siparis(c, h, k, "10")  # 20 + 20 kg

    async def onayla(sid: int) -> None:
        r = await c.post(
            f"{API}/satis-siparisleri/{sid}/onayla",
            json={"makine_id": k["makine"]},
            headers=onayci,
        )
        assert r.status_code == 200, r.text

    await asyncio.gather(onayla(a["id"]), onayla(b["id"]))
    istenen = await _sorgu(
        "SELECT sum(miktar)::float8 FROM satinalma_talebi_kalemleri WHERE malzeme_id = $1", k["sac"]
    )
    assert istenen == 10  # 40 gerekli − 30 stok


# ── Tekrar / kaçan bildirim ──────────────────────────────────────────────────


async def test_uzatilan_talep_ve_sozlesme_yeniden_bildirilir(
    kurulu_istemci: AsyncClient, test_engine: AsyncEngine
) -> None:
    c = kurulu_istemci
    h = await _giris(c, ALFA)
    sm = async_sessionmaker(test_engine)

    async def tara(f: Any) -> None:
        async with sm() as db, db.begin():
            await search_path_ayarla(db, "alfa")
            await f(db, tenant_slug="alfa")

    def once(saat: int) -> str:
        return (datetime.now(UTC) - timedelta(hours=saat)).isoformat()

    r = await c.post(
        f"{API}/talepler",
        json={"baslik": "SLA", "tur": "sikayet", "hedef_tarih": once(5)},
        headers=h,
    )
    assert r.status_code == 201, r.text
    talep = r.json()["data"]["id"]
    say = (
        "SELECT count(*) FROM giden_olaylar WHERE olay_turu = $1 AND govde->>'kaynak_id' = $2 "
        "AND ($1 <> 'sla.asildi' OR govde->>'kaynak_tur' = 'talep')"
    )
    await tara(sla_tara)
    await tara(sla_tara)
    assert await _sorgu(say, "sla.asildi", str(talep)) == 1
    await _sorgu("UPDATE talepler SET hedef_tarih = now() - interval '1 hour' WHERE id = $1", talep)
    await tara(sla_tara)
    assert await _sorgu(say, "sla.asildi", str(talep)) == 2

    r = await c.post(
        f"{API}/sozlesmeler",
        json={
            "firma_id": await _firma(c, h),
            "baslik": "D7",
            "tur": "hizmet",
            "baslangic_tarihi": "2026-01-01",
            "bitis_tarihi": (BUGUN + timedelta(days=3)).isoformat(),
        },
        headers=h,
    )
    sid = r.json()["data"]["id"]
    await c.patch(f"{API}/sozlesmeler/{sid}/durum", json={"durum": "aktif"}, headers=h)
    await tara(yaklasan_tara)
    r = await c.patch(
        f"{API}/sozlesmeler/{sid}",
        json={"bitis_tarihi": (BUGUN + timedelta(days=5)).isoformat()},
        headers=h,
    )
    assert r.status_code == 200, r.text
    await tara(yaklasan_tara)
    assert (
        await _sorgu(
            "SELECT count(*) FROM giden_olaylar WHERE olay_turu = 'sozlesme.yaklasiyor' "
            "AND (govde->>'kaynak_id' = $1 OR govde->>'id' = $1 OR govde->>'sozlesme_id' = $1)",
            str(sid),
        )
        == 2
    )
    await c.patch(f"{API}/sozlesmeler/{sid}/durum", json={"durum": "feshedildi"}, headers=h)
    r = await c.patch(f"{API}/sozlesmeler/{sid}", json={"baslik": "yok"}, headers=h)
    assert r.status_code == 409


async def test_duyuru_bir_kez_bildirilir_ve_departmana_gider(
    kurulu_istemci: AsyncClient, test_engine: AsyncEngine
) -> None:
    c = kurulu_istemci
    h = await _giris(c, ALFA)
    kimlikler = []
    for departman in ("İdari İşler", "Üretim"):
        k = await _kullanici(c, h, ["admin"])
        ben = (await c.get(f"{API}/kimlik/ben", headers=k)).json()["data"]["id"]
        await _personel(c, h, kullanici_id=ben, departman=departman)
        kimlikler.append(ben)
    govde = {"baslik": "D7", "icerik": "x", "hedef_departman": "idari işler"}
    did = (await c.post(f"{API}/duyurular", json=govde, headers=h)).json()["data"]["id"]
    for _ in range(2):
        r = await c.post(f"{API}/duyurular/{did}/yayinla", headers=h)
        assert r.status_code == 200, r.text
    kosul = "olay_turu = 'duyuru.yeni' AND govde->>'kaynak_id' = $1"
    assert await _sorgu(f"SELECT count(*) FROM giden_olaylar WHERE {kosul}", str(did)) == 1

    from app.core.olaylar import GidenOlay

    oid = await _sorgu(f"SELECT id FROM giden_olaylar WHERE {kosul}", str(did))
    async with async_sessionmaker(test_engine)() as db:
        await search_path_ayarla(db, "alfa")
        olay = await db.get(GidenOlay, oid)
        assert olay is not None
        hedefler = set((await olay_hedefleri(db, olay))[0])
    assert kimlikler[0] in hedefler and kimlikler[1] not in hedefler

    gecmis = {**govde, "bitis_tarihi": (datetime.now(UTC) - timedelta(days=1)).isoformat()}
    did = (await c.post(f"{API}/duyurular", json=gecmis, headers=h)).json()["data"]["id"]
    assert (await c.post(f"{API}/duyurular/{did}/yayinla", headers=h)).status_code == 422


async def test_bakim_taramasi_iki_acik_emirde_dusmez_ve_kapanis_plani_gunceller(
    kurulu_istemci: AsyncClient,
) -> None:
    c = kurulu_istemci
    h = await _giris(c, ALFA)
    mid = await _makine(c, h)
    r = await c.post(
        f"{API}/bakim-planlari",
        json={
            "makine_id": mid,
            "ad": "D7",
            "tip": "periyodik",
            "periyot_gun": 30,
            "sonraki_bakim_tarihi": (datetime.now(UTC) - timedelta(days=1)).isoformat(),
        },
        headers=h,
    )
    pid = r.json()["data"]["id"]
    emirler = []
    for _ in range(2):
        r = await c.post(
            f"{API}/is-emirleri",
            json={"baslik": "elle", "makine_id": mid},
            headers=h,
        )
        assert r.status_code == 201, r.text
        emirler.append(r.json()["data"]["id"])
        # Eski çift taramadan kalmış durum: aynı plana iki açık iş emri.
        await _sorgu("UPDATE is_emirleri SET bakim_plani_id = $1 WHERE id = $2", pid, emirler[-1])
    r = await c.post(f"{API}/bakim-planlari/vade-tara", headers=h)
    assert r.status_code == 200, r.text
    ben = (await c.get(f"{API}/kimlik/ben", headers=h)).json()["data"]["id"]
    for hedef in ("atandi", "devam_ediyor", "kapandi"):
        r = await c.patch(
            f"{API}/is-emirleri/{emirler[0]}/durum",
            json={"durum": hedef, "atanan_kullanici_id": ben},
            headers=h,
        )
        assert r.status_code == 200, r.text
    durum = await _sorgu("SELECT durum FROM is_emirleri WHERE id = $1", emirler[0])
    assert durum == "kapandi"
    assert await _sorgu("SELECT son_bakim_tarihi FROM bakim_planlari WHERE id = $1", pid)
    # Vadesi geçmiş plan bırakılmaz: sonraki dosyaların vade taraması onu da sayardı.
    await _sorgu("UPDATE bakim_planlari SET sonraki_bakim_tarihi = NULL WHERE id = $1", pid)


# ── Çıktılar ve ayarlar ──────────────────────────────────────────────────────


def test_rapor_kullanici_metnini_calistirmaz_ve_dusmez() -> None:
    icerik = RaporIcerik(
        baslik="A & B <b>",
        alt_baslik="x < y",
        kolonlar=["Ad"],
        satirlar=[["=HYPERLINK(1)"], ["bozuk\x07ad"]],
        ozet=["</para> & <x>"],
    )
    assert pdf_uret(icerik).startswith(b"%PDF")
    ws = load_workbook(io.BytesIO(xlsx_uret(icerik))).active
    assert ws is not None
    hucre = next(h for s in ws.iter_rows() for h in s if h.value == "=HYPERLINK(1)")
    assert hucre.data_type == "s"
    assert any(h.value == "bozukad" for s in ws.iter_rows() for h in s)


@pytest.mark.parametrize(
    "ayar",
    [
        {"parola": {"min_uzunluk": "12"}},
        {"iki_asama_zorunlu": "hayır"},
        {"ip_izin_listesi": ["10.0.0.0/33"]},
        {"ip_izin_listesi": "10.0.0.1"},
    ],
)
def test_guvenlik_ayari_bicimi_dogrulanir(ayar: dict[str, Any]) -> None:
    with pytest.raises(ValidationError):
        PlatformGuvenlikAyarDTO(ayarlar=ayar)


async def test_uzun_veritabani_kesintisinde_olcum_kaybolmaz(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Eskiden altı denemeden sonra düşürülüyordu; PUBACK gitmiş ölçüm geri gelmezdi."""
    monkeypatch.setattr(worker, "YENIDEN_DENEME_SN", (0,))
    kalan = 50

    class Dondu(Exception):
        pass

    def kesintili() -> Any:
        nonlocal kalan
        kalan -= 1
        if kalan:
            raise OperationalError("SELECT 1", {}, ConnectionError("db yok"))
        raise Dondu

    paket = json.dumps(
        {
            "olcum_id": str(uuid.uuid4()),
            "makine_kod": "M",
            "zaman": "2026-12-01T00:00:00Z",
            "planlanan_sure_dk": 1,
            "durus_sure_dk": 0,
            "toplam_adet": 0,
            "saglam_adet": 0,
            "ideal_cevrim_sn": 1,
        }
    )
    await worker.mesaj_ele(kesintili, "fabrikaos/alfa/GW/olcum", paket.encode())  # type: ignore[arg-type]
    assert kalan == 0
