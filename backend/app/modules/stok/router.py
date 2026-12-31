"""Stok & Satınalma uçları (``/api/v1``).

Tüm uçlar tenant-kapsamlı + RBAC korumalı; yazma işlemleri audit'lenir. Hareket ve
satınalma uçları sonraki task'larda eklenir.
"""

from __future__ import annotations

import logging
from typing import Annotated, Any

from fastapi import APIRouter, Depends, Header
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.control_plane.models import Tenant
from app.core.alanlar import Zaman
from app.core.audit import denetim_yaz
from app.core.db.session import get_session
from app.core.deps import izin_gerekli, modul_gerekli, tenant_cozumle
from app.core.exceptions import (
    CakismaHatasi,
    DogrulamaHatasi,
    KaynakBulunamadi,
    YetkiHatasi,
)
from app.core.gercekzaman import yayinla
from app.core.responses import Zarf, basari, sayfali
from app.core.zaman import gun_araligi
from app.kimlik.models import Kullanici
from app.modules.stok import repository, service
from app.modules.stok.birimler import BIRIMLER, STOK_HAREKET_TURLERI
from app.modules.stok.models import (
    Malzeme,
    SatinalmaTalebi,
    SatinalmaTalebiKalemi,
    StokHareketi,
)
from app.modules.stok.schemas import (
    MalzemeCevapDTO,
    MalzemeGuncelleDTO,
    MalzemeOlusturDTO,
    RedDTO,
    SatinalmaKalemCevapDTO,
    SatinalmaKalemDTO,
    SatinalmaOzetDTO,
    SatinalmaSayiDTO,
    SatinalmaTalebiCevapDTO,
    SatinalmaTalebiDetayDTO,
    SatinalmaTalebiGuncelleDTO,
    SatinalmaTalebiOlusturDTO,
    StokHareketiCevapDTO,
    StokHareketiOlusturDTO,
    StokOzetDTO,
)

logger = logging.getLogger("app.modules.stok")

router = APIRouter(tags=["Stok & Satınalma"], dependencies=[Depends(modul_gerekli("stok"))])


def _malzeme_cevap(m: Malzeme) -> dict[str, Any]:
    kritik = m.kritik_stok > 0 and m.mevcut_miktar <= m.kritik_stok
    return MalzemeCevapDTO(
        id=m.id,
        kod=m.kod,
        ad=m.ad,
        birim=m.birim,
        kategori=m.kategori,
        mevcut_miktar=float(m.mevcut_miktar),
        min_stok=float(m.min_stok),
        max_stok=float(m.max_stok) if m.max_stok is not None else None,
        kritik_stok=float(m.kritik_stok),
        aktif=m.aktif,
        kritik=kritik,
        tedarikci_firma_id=m.tedarikci_firma_id,
        lot_takipli=m.lot_takipli,
        olusturma_tarihi=m.olusturma_tarihi,
    ).model_dump()


def _birim_dogrula(birim: str) -> None:
    if birim not in BIRIMLER:
        raise DogrulamaHatasi(
            "Geçersiz birim",
            detaylar=[{"alan": "birim", "mesaj": f"Geçerli: {', '.join(sorted(BIRIMLER))}"}],
        )


@router.post(
    "/malzemeler", response_model=Zarf[MalzemeCevapDTO], status_code=201, summary="Malzeme oluştur"
)
async def malzeme_olustur(
    govde: MalzemeOlusturDTO,
    kullanici: Annotated[Kullanici, Depends(izin_gerekli("stok:yaz"))],
    db: Annotated[AsyncSession, Depends(get_session, scope="function")],
    _tenant: Annotated[object, Depends(tenant_cozumle)],
) -> dict[str, Any]:
    _birim_dogrula(govde.birim)
    if await repository.malzeme_kod_var_mi(db, govde.kod):
        raise CakismaHatasi("Bu kod ile malzeme zaten var")
    malzeme = Malzeme(
        kod=govde.kod,
        ad=govde.ad,
        birim=govde.birim,
        kategori=govde.kategori,
        min_stok=govde.min_stok,
        max_stok=govde.max_stok,
        kritik_stok=govde.kritik_stok,
        tedarikci_firma_id=govde.tedarikci_firma_id,
        lot_takipli=govde.lot_takipli,
    )
    await repository.malzeme_ekle(db, malzeme)
    await denetim_yaz(
        db, eylem="olustur", kaynak="malzeme", kaynak_id=str(malzeme.id), kullanici=kullanici
    )
    return basari(_malzeme_cevap(malzeme), mesaj="Malzeme oluşturuldu")


@router.get(
    "/malzemeler", response_model=Zarf[list[MalzemeCevapDTO]], summary="Malzemeleri listele"
)
async def malzeme_listele(
    _kullanici: Annotated[Kullanici, Depends(izin_gerekli("stok:oku"))],
    db: Annotated[AsyncSession, Depends(get_session, scope="function")],
    _tenant: Annotated[object, Depends(tenant_cozumle)],
    sayfa: int = 1,
    adet: int = 20,
    arama: str | None = None,
    kategori: str | None = None,
    aktif: bool | None = None,
    siralama: str | None = None,
    yon: str | None = None,
) -> dict[str, Any]:
    sayfa = max(sayfa, 1)
    adet = min(max(adet, 1), 100)
    kayitlar, toplam = await repository.malzeme_listele(
        db,
        sayfa=sayfa,
        adet=adet,
        arama=arama,
        kategori=kategori,
        aktif=aktif,
        siralama=siralama,
        yon=yon,
    )
    return sayfali([_malzeme_cevap(m) for m in kayitlar], sayfa=sayfa, adet=adet, toplam=toplam)


@router.get(
    "/stok/kritik", response_model=Zarf[list[MalzemeCevapDTO]], summary="Kritik stoktakiler"
)
async def kritik_stok(
    _kullanici: Annotated[Kullanici, Depends(izin_gerekli("stok:oku"))],
    db: Annotated[AsyncSession, Depends(get_session, scope="function")],
    _tenant: Annotated[object, Depends(tenant_cozumle)],
) -> dict[str, Any]:
    kayitlar = await repository.kritik_listele(db)
    return basari([_malzeme_cevap(m) for m in kayitlar], mesaj="Kritik stok")


@router.get(
    "/malzemeler/{malzeme_id}", response_model=Zarf[MalzemeCevapDTO], summary="Malzeme detayı"
)
async def malzeme_detay(
    malzeme_id: int,
    _kullanici: Annotated[Kullanici, Depends(izin_gerekli("stok:oku"))],
    db: Annotated[AsyncSession, Depends(get_session, scope="function")],
    _tenant: Annotated[object, Depends(tenant_cozumle)],
) -> dict[str, Any]:
    malzeme = await repository.malzeme_getir(db, malzeme_id)
    if malzeme is None:
        raise KaynakBulunamadi("Malzeme bulunamadı")
    return basari(_malzeme_cevap(malzeme), mesaj="Malzeme detayı")


@router.patch(
    "/malzemeler/{malzeme_id}", response_model=Zarf[MalzemeCevapDTO], summary="Malzeme güncelle"
)
async def malzeme_guncelle(
    malzeme_id: int,
    govde: MalzemeGuncelleDTO,
    kullanici: Annotated[Kullanici, Depends(izin_gerekli("stok:yaz"))],
    db: Annotated[AsyncSession, Depends(get_session, scope="function")],
    _tenant: Annotated[object, Depends(tenant_cozumle)],
) -> dict[str, Any]:
    malzeme = await repository.malzeme_getir_kilitli(db, malzeme_id)
    if malzeme is None:
        raise KaynakBulunamadi("Malzeme bulunamadı")
    if govde.birim is not None and govde.birim != malzeme.birim:
        _birim_dogrula(govde.birim)
        await service.birim_degisebilir_mi(db, malzeme)
        malzeme.birim = govde.birim
    for alan in (
        "ad",
        "kategori",
        "min_stok",
        "max_stok",
        "kritik_stok",
        "aktif",
        "tedarikci_firma_id",
        "lot_takipli",
    ):
        deger = getattr(govde, alan)
        # Açıkça gönderilen null yalnız boş bırakılabilen alanı temizler.
        temizle = alan in govde.model_fields_set and alan in ("max_stok", "tedarikci_firma_id")
        if deger is not None or temizle:
            setattr(malzeme, alan, deger)
    await db.flush()
    await denetim_yaz(
        db, eylem="guncelle", kaynak="malzeme", kaynak_id=str(malzeme.id), kullanici=kullanici
    )
    return basari(_malzeme_cevap(malzeme), mesaj="Malzeme güncellendi")


# --- Stok hareketi ---
def _hareket_cevap(h: StokHareketi) -> dict[str, Any]:
    return StokHareketiCevapDTO(
        id=h.id,
        malzeme_id=h.malzeme_id,
        tur=h.tur,
        miktar=float(h.miktar),
        bakiye_sonrasi=float(h.bakiye_sonrasi),
        aciklama=h.aciklama,
        kaynak=h.kaynak,
        olusturan_kullanici_id=h.olusturan_kullanici_id,
        olusturma_tarihi=h.olusturma_tarihi,
        lokasyon_id=h.lokasyon_id,
        lot_no=h.lot_no,
        transfer_grubu=h.transfer_grubu,
        hizli_kabul=h.hizli_kabul,
    ).model_dump()


@router.post(
    "/stok-hareketleri",
    response_model=Zarf[StokHareketiCevapDTO],
    status_code=201,
    summary="Stok hareketi ekle (giriş/çıkış)",
    description=(
        "**`tur='duzeltme'` KULLANIMDAN KALDIRILDI (deprecated).** Bu tür bakiyeyi "
        "*mutlak* olarak yazar: hazırlanma ile uygulanma arasında yapılan tüm hareketleri "
        "sessizce siler (veri kaybı). Ayrıca artık `stok:duzeltme` izni ister ve her "
        "kullanımı denetim izine + uyarı loguna yazılır.\n\n"
        "Sayım farkı düzeltmesi için **delta** semantikli sayım akışını kullanın "
        "(`/sayimlar/{id}/onayla`, S25/ADR-0024)."
    ),
)
async def stok_hareketi_olustur(
    govde: StokHareketiOlusturDTO,
    kullanici: Annotated[Kullanici, Depends(izin_gerekli("stok:yaz"))],
    db: Annotated[AsyncSession, Depends(get_session, scope="function")],
    tenant: Annotated[Tenant, Depends(tenant_cozumle)],
    idempotency_key: Annotated[str | None, Header(alias="Idempotency-Key", max_length=64)] = None,
) -> dict[str, Any]:
    if govde.tur not in STOK_HAREKET_TURLERI:
        raise DogrulamaHatasi(
            "Geçersiz hareket türü",
            detaylar=[
                {"alan": "tur", "mesaj": f"Geçerli: {', '.join(sorted(STOK_HAREKET_TURLERI))}"}
            ],
        )
    # Eski `duzeltme` türü MUTLAK yazar → canlı veri kaybı yolu (ADR-0024, backlog #2).
    # Davranışı sessizce değiştirmek kırıcı olurdu; bunun yerine erişim daraltıldı ve
    # her kullanım iz bırakır. Yeni sayım akışı bu türü kullanmaz (delta uygular).
    if govde.tur == service.ESKI_MUTLAK_TUR:
        if not kullanici.izin_var("stok:duzeltme"):
            raise YetkiHatasi(
                "Mutlak düzeltme hareketi 'stok:duzeltme' izni gerektirir "
                "(kullanımdan kaldırıldı — sayım akışını kullanın)",
                hata_kodu="YETKISIZ",
            )
        logger.warning(
            "KULLANIMDAN KALDIRILMIS mutlak duzeltme hareketi: tenant=%s kullanici=%s "
            "malzeme=%s miktar=%s — bakiye MUTLAK olarak ezildi",
            tenant.slug,
            kullanici.eposta,
            govde.malzeme_id,
            govde.miktar,
        )
    if govde.hizli_kabul and (govde.tur != "giris" or not (govde.kaynak or "").strip()):
        raise DogrulamaHatasi(
            "Hızlı mal kabul giriş hareketidir ve irsaliye numarası ister",
            detaylar=[{"alan": "kaynak", "mesaj": "İrsaliye no zorunlu (sonra siparişe eşlenir)"}],
        )
    malzeme = await repository.malzeme_getir_kilitli(db, govde.malzeme_id)
    if malzeme is None:
        raise KaynakBulunamadi("Malzeme bulunamadı")
    # Kilitten SONRA bakılır: aynı anahtarla eşzamanlı ikinci istek ilkini bekler ve onun
    # kaydını döner (önce bakılırsa ikisi de "yok" görür, ikincisi 409 alırdı).
    if idempotency_key is not None:
        mevcut = await repository.hareket_idempotent_getir(db, idempotency_key)
        if mevcut is not None:
            if mevcut.malzeme_id != govde.malzeme_id or mevcut.tur != govde.tur:
                raise CakismaHatasi(
                    "Bu Idempotency-Key başka bir stok hareketinde kullanılmış",
                    hata_kodu="IDEMPOTENCY",
                )
            return basari(_hareket_cevap(mevcut), mesaj="Hareket zaten işlenmiş")

    hareket, kritige_dustu = await service.stok_hareketi_uygula(
        db,
        malzeme,
        tur=govde.tur,
        miktar=govde.miktar,
        aciklama=govde.aciklama,
        kaynak=govde.kaynak,
        kullanici=kullanici,
        idempotency_anahtari=idempotency_key,
        lokasyon_id=govde.lokasyon_id,
        lot_no=govde.lot_no,
        hizli_kabul=govde.hizli_kabul,
    )
    await denetim_yaz(
        db,
        # Mutlak düzeltme AYRI bir denetim eylemidir: "hareket" gürültüsü içinde
        # kaybolmasın, filtrelenebilsin (kim, hangi bakiyeyi ezdi).
        eylem=("stok_mutlak_duzeltme" if govde.tur == service.ESKI_MUTLAK_TUR else "hareket"),
        kaynak="stok_hareketi",
        kaynak_id=str(hareket.id),
        kullanici=kullanici,
        detay={
            "tur": govde.tur,
            "malzeme_id": malzeme.id,
            "miktar": str(govde.miktar),
            "bakiye_sonrasi": str(hareket.bakiye_sonrasi),
            **(
                {"uyari": "kullanimdan_kaldirildi_mutlak_yazim"}
                if govde.tur == service.ESKI_MUTLAK_TUR
                else {}
            ),
        },
    )
    await yayinla(tenant.slug, {"tur": "stok.hareket", "malzeme_id": malzeme.id})
    if kritige_dustu:
        await yayinla(
            tenant.slug, {"tur": "stok.kritik", "malzeme_id": malzeme.id, "kod": malzeme.kod}
        )
    return basari(_hareket_cevap(hareket), mesaj="Stok hareketi eklendi")


@router.get(
    "/stok-hareketleri",
    response_model=Zarf[list[StokHareketiCevapDTO]],
    summary="Stok hareketlerini listele",
)
async def stok_hareketi_listele(
    _kullanici: Annotated[Kullanici, Depends(izin_gerekli("stok:oku"))],
    db: Annotated[AsyncSession, Depends(get_session, scope="function")],
    _tenant: Annotated[object, Depends(tenant_cozumle)],
    sayfa: int = 1,
    adet: int = 20,
    malzeme_id: int | None = None,
    tur: str | None = None,
    baslangic: Zaman | None = None,
    bitis: Zaman | None = None,
    siralama: str | None = None,
    yon: str | None = None,
) -> dict[str, Any]:
    sayfa = max(sayfa, 1)
    adet = min(max(adet, 1), 100)
    kayitlar, toplam = await repository.hareket_listele(
        db,
        sayfa=sayfa,
        adet=adet,
        malzeme_id=malzeme_id,
        tur=tur,
        baslangic=baslangic,
        bitis=bitis,
        siralama=siralama,
        yon=yon,
    )
    return sayfali([_hareket_cevap(x) for x in kayitlar], sayfa=sayfa, adet=adet, toplam=toplam)


# --- Satınalma talebi ---
def _tahmini_toplam(kalemler: list[SatinalmaTalebiKalemi]) -> float | None:
    parcalar = [
        k.miktar * k.tahmini_birim_fiyat for k in kalemler if k.tahmini_birim_fiyat is not None
    ]
    return float(sum(parcalar)) if parcalar else None


def _talep_cevap(t: SatinalmaTalebi) -> dict[str, Any]:
    return SatinalmaTalebiCevapDTO(
        id=t.id,
        kod=t.kod,
        baslik=t.baslik,
        aciklama=t.aciklama,
        durum=t.durum,
        para_birimi=t.para_birimi,
        talep_eden_kullanici_id=t.talep_eden_kullanici_id,
        onaylayan_kullanici_id=t.onaylayan_kullanici_id,
        onay_tarihi=t.onay_tarihi,
        red_nedeni=t.red_nedeni,
        olusturma_tarihi=t.olusturma_tarihi,
    ).model_dump()


async def _talep_detay_cevap(db: AsyncSession, t: SatinalmaTalebi) -> dict[str, Any]:
    malzemeler = {
        m.id: m
        for m in (
            await db.execute(
                select(Malzeme).where(Malzeme.id.in_([k.malzeme_id for k in t.kalemler] or [0]))
            )
        ).scalars()
    }
    return SatinalmaTalebiDetayDTO(
        id=t.id,
        kod=t.kod,
        baslik=t.baslik,
        aciklama=t.aciklama,
        durum=t.durum,
        para_birimi=t.para_birimi,
        talep_eden_kullanici_id=t.talep_eden_kullanici_id,
        onaylayan_kullanici_id=t.onaylayan_kullanici_id,
        onay_tarihi=t.onay_tarihi,
        red_nedeni=t.red_nedeni,
        tahmini_toplam=_tahmini_toplam(list(t.kalemler)),
        olusturma_tarihi=t.olusturma_tarihi,
        kalemler=[
            SatinalmaKalemCevapDTO(
                id=k.id,
                malzeme_id=k.malzeme_id,
                malzeme_kod=malzemeler[k.malzeme_id].kod if k.malzeme_id in malzemeler else None,
                malzeme_ad=malzemeler[k.malzeme_id].ad if k.malzeme_id in malzemeler else None,
                miktar=float(k.miktar),
                birim=k.birim,
                tahmini_birim_fiyat=(
                    float(k.tahmini_birim_fiyat) if k.tahmini_birim_fiyat is not None else None
                ),
                aciklama=k.aciklama,
            )
            for k in t.kalemler
        ],
    ).model_dump()


async def _kalemleri_dogrula(db: AsyncSession, kalemler: list[SatinalmaKalemDTO]) -> None:
    for k in kalemler:
        malzeme = await repository.malzeme_getir(db, k.malzeme_id)
        if malzeme is None:
            raise KaynakBulunamadi(f"Malzeme bulunamadı: {k.malzeme_id}")
        # Sipariş ve teslim miktarı malzemenin temel biriminde işler, dönüşüm yok (ADR-0024 §6):
        # "5 ton" yazılan talep 5 kg olarak stoğa girerdi.
        if k.birim != malzeme.birim:
            raise DogrulamaHatasi(
                "Birim uyuşmuyor",
                hata_kodu="BIRIM_UYUSMAZLIGI",
                detaylar=[
                    {
                        "alan": "kalemler.birim",
                        "mesaj": f"{malzeme.kod} birimi {malzeme.birim}, gelen {k.birim}",
                    }
                ],
            )


@router.post(
    "/satinalma-talepleri",
    response_model=Zarf[SatinalmaTalebiDetayDTO],
    status_code=201,
    summary="Satınalma talebi oluştur (çok-kalemli)",
)
async def talep_olustur(
    govde: SatinalmaTalebiOlusturDTO,
    kullanici: Annotated[Kullanici, Depends(izin_gerekli("satinalma:yaz"))],
    db: Annotated[AsyncSession, Depends(get_session, scope="function")],
    tenant: Annotated[Tenant, Depends(tenant_cozumle)],
) -> dict[str, Any]:
    await _kalemleri_dogrula(db, govde.kalemler)
    talep = SatinalmaTalebi(
        kod=service.talep_gecici_kod(),
        baslik=govde.baslik,
        aciklama=govde.aciklama,
        para_birimi=govde.para_birimi,
        talep_eden_kullanici_id=kullanici.id,
        kalemler=[
            SatinalmaTalebiKalemi(
                malzeme_id=k.malzeme_id,
                miktar=k.miktar,
                birim=k.birim,
                tahmini_birim_fiyat=k.tahmini_birim_fiyat,
                aciklama=k.aciklama,
            )
            for k in govde.kalemler
        ],
    )
    await repository.talep_ekle(db, talep)
    talep.kod = service.talep_kalici_kod(talep.id)
    await db.flush()
    await denetim_yaz(
        db, eylem="olustur", kaynak="satinalma_talebi", kaynak_id=str(talep.id), kullanici=kullanici
    )
    await yayinla(tenant.slug, {"tur": "satinalma.durum", "id": talep.id, "durum": talep.durum})
    talep_tam = await repository.talep_getir_kalemli(db, talep.id)
    assert talep_tam is not None
    return basari(await _talep_detay_cevap(db, talep_tam), mesaj="Satınalma talebi oluşturuldu")


@router.get(
    "/satinalma-talepleri",
    response_model=Zarf[list[SatinalmaTalebiCevapDTO]],
    summary="Satınalma taleplerini listele",
)
async def talep_listele(
    _kullanici: Annotated[Kullanici, Depends(izin_gerekli("satinalma:oku"))],
    db: Annotated[AsyncSession, Depends(get_session, scope="function")],
    _tenant: Annotated[object, Depends(tenant_cozumle)],
    sayfa: int = 1,
    adet: int = 20,
    durum: str | None = None,
    arama: str | None = None,
    siralama: str | None = None,
    yon: str | None = None,
) -> dict[str, Any]:
    sayfa = max(sayfa, 1)
    adet = min(max(adet, 1), 100)
    kayitlar, toplam = await repository.talep_listele(
        db, sayfa=sayfa, adet=adet, durum=durum, arama=arama, siralama=siralama, yon=yon
    )
    return sayfali([_talep_cevap(t) for t in kayitlar], sayfa=sayfa, adet=adet, toplam=toplam)


@router.get(
    "/satinalma-talepleri/{talep_id}",
    response_model=Zarf[SatinalmaTalebiDetayDTO],
    summary="Satınalma talebi detayı (kalemlerle)",
)
async def talep_detay(
    talep_id: int,
    _kullanici: Annotated[Kullanici, Depends(izin_gerekli("satinalma:oku"))],
    db: Annotated[AsyncSession, Depends(get_session, scope="function")],
    _tenant: Annotated[object, Depends(tenant_cozumle)],
) -> dict[str, Any]:
    talep = await repository.talep_getir_kalemli(db, talep_id)
    if talep is None:
        raise KaynakBulunamadi("Satınalma talebi bulunamadı")
    return basari(await _talep_detay_cevap(db, talep), mesaj="Satınalma talebi detayı")


@router.patch(
    "/satinalma-talepleri/{talep_id}",
    response_model=Zarf[SatinalmaTalebiDetayDTO],
    summary="Satınalma talebini düzenle (yalnız taslak)",
)
async def talep_guncelle(
    talep_id: int,
    govde: SatinalmaTalebiGuncelleDTO,
    kullanici: Annotated[Kullanici, Depends(izin_gerekli("satinalma:yaz"))],
    db: Annotated[AsyncSession, Depends(get_session, scope="function")],
    _tenant: Annotated[object, Depends(tenant_cozumle)],
) -> dict[str, Any]:
    # Kilitli okunur: aynı anda onaya gönderilen talebin kalemleri onaydan sonra değişemez.
    if await repository.talep_getir_kilitli(db, talep_id) is None:
        raise KaynakBulunamadi("Satınalma talebi bulunamadı")
    talep = await repository.talep_getir_kalemli(db, talep_id)
    assert talep is not None
    if talep.durum != "taslak":
        raise CakismaHatasi("Yalnız taslak talep düzenlenebilir")
    if govde.baslik is not None:
        talep.baslik = govde.baslik
    if govde.aciklama is not None:
        talep.aciklama = govde.aciklama
    if govde.para_birimi is not None:
        talep.para_birimi = govde.para_birimi
    if govde.kalemler is not None:
        await _kalemleri_dogrula(db, govde.kalemler)
        talep.kalemler = [
            SatinalmaTalebiKalemi(
                malzeme_id=k.malzeme_id,
                miktar=k.miktar,
                birim=k.birim,
                tahmini_birim_fiyat=k.tahmini_birim_fiyat,
                aciklama=k.aciklama,
            )
            for k in govde.kalemler
        ]
    await db.flush()
    await denetim_yaz(
        db,
        eylem="guncelle",
        kaynak="satinalma_talebi",
        kaynak_id=str(talep.id),
        kullanici=kullanici,
    )
    talep_tam = await repository.talep_getir_kalemli(db, talep.id)
    assert talep_tam is not None
    return basari(await _talep_detay_cevap(db, talep_tam), mesaj="Satınalma talebi güncellendi")


async def _gecis(
    db: AsyncSession,
    tenant: Tenant,
    kullanici: Kullanici,
    talep_id: int,
    hedef: str,
    *,
    onaylayan: Kullanici | None = None,
    red_nedeni: str | None = None,
) -> dict[str, Any]:
    talep = await repository.talep_getir_kilitli(db, talep_id)
    if talep is None:
        raise KaynakBulunamadi("Satınalma talebi bulunamadı")
    await service.talep_durum_gecisi(
        db, talep, hedef=hedef, onaylayan=onaylayan, red_nedeni=red_nedeni
    )
    await denetim_yaz(
        db,
        eylem="durum_guncelle",
        kaynak="satinalma_talebi",
        kaynak_id=str(talep.id),
        kullanici=kullanici,
        detay={"durum": talep.durum},
    )
    await yayinla(tenant.slug, {"tur": "satinalma.durum", "id": talep.id, "durum": talep.durum})
    return basari(_talep_cevap(talep), mesaj="Durum güncellendi")


@router.post(
    "/satinalma-talepleri/{talep_id}/gonder",
    response_model=Zarf[SatinalmaTalebiCevapDTO],
    summary="Talebi onaya gönder",
)
async def talep_gonder(
    talep_id: int,
    kullanici: Annotated[Kullanici, Depends(izin_gerekli("satinalma:yaz"))],
    db: Annotated[AsyncSession, Depends(get_session, scope="function")],
    tenant: Annotated[Tenant, Depends(tenant_cozumle)],
) -> dict[str, Any]:
    return await _gecis(db, tenant, kullanici, talep_id, "onay_bekliyor")


@router.post(
    "/satinalma-talepleri/{talep_id}/onayla",
    response_model=Zarf[SatinalmaTalebiCevapDTO],
    summary="Talebi onayla",
)
async def talep_onayla(
    talep_id: int,
    kullanici: Annotated[Kullanici, Depends(izin_gerekli("satinalma:onay"))],
    db: Annotated[AsyncSession, Depends(get_session, scope="function")],
    tenant: Annotated[Tenant, Depends(tenant_cozumle)],
) -> dict[str, Any]:
    return await _gecis(db, tenant, kullanici, talep_id, "onaylandi", onaylayan=kullanici)


@router.post(
    "/satinalma-talepleri/{talep_id}/reddet",
    response_model=Zarf[SatinalmaTalebiCevapDTO],
    summary="Talebi reddet",
)
async def talep_reddet(
    talep_id: int,
    govde: RedDTO,
    kullanici: Annotated[Kullanici, Depends(izin_gerekli("satinalma:onay"))],
    db: Annotated[AsyncSession, Depends(get_session, scope="function")],
    tenant: Annotated[Tenant, Depends(tenant_cozumle)],
) -> dict[str, Any]:
    return await _gecis(
        db,
        tenant,
        kullanici,
        talep_id,
        "reddedildi",
        onaylayan=kullanici,
        red_nedeni=govde.red_nedeni,
    )


@router.post(
    "/satinalma-talepleri/{talep_id}/iptal",
    response_model=Zarf[SatinalmaTalebiCevapDTO],
    summary="Talebi iptal et",
)
async def talep_iptal(
    talep_id: int,
    kullanici: Annotated[Kullanici, Depends(izin_gerekli("satinalma:yaz"))],
    db: Annotated[AsyncSession, Depends(get_session, scope="function")],
    tenant: Annotated[Tenant, Depends(tenant_cozumle)],
) -> dict[str, Any]:
    return await _gecis(db, tenant, kullanici, talep_id, "iptal")


# --- Özet uçları (KPI/pano) ---
@router.get("/stok/ozet", response_model=Zarf[StokOzetDTO], summary="Stok özeti (pano/KPI)")
async def stok_ozet(
    _kullanici: Annotated[Kullanici, Depends(izin_gerekli("stok:oku"))],
    db: Annotated[AsyncSession, Depends(get_session, scope="function")],
    _tenant: Annotated[Tenant, Depends(tenant_cozumle)],
) -> dict[str, Any]:
    toplam = await db.scalar(select(func.count()).select_from(Malzeme)) or 0
    aktif = (
        await db.scalar(select(func.count()).select_from(Malzeme).where(Malzeme.aktif.is_(True)))
        or 0
    )
    kritik_alti = (
        await db.scalar(
            select(func.count())
            .select_from(Malzeme)
            .where(
                Malzeme.aktif.is_(True),
                Malzeme.kritik_stok > 0,
                Malzeme.mevcut_miktar <= Malzeme.kritik_stok,
            )
        )
        or 0
    )
    min_alti = (
        await db.scalar(
            select(func.count())
            .select_from(Malzeme)
            .where(
                Malzeme.aktif.is_(True),
                Malzeme.min_stok > 0,
                Malzeme.mevcut_miktar <= Malzeme.min_stok,
            )
        )
        or 0
    )
    gun_basi, _ = gun_araligi()
    bugun_hareket = (
        await db.scalar(
            select(func.count())
            .select_from(StokHareketi)
            .where(StokHareketi.olusturma_tarihi >= gun_basi)
        )
        or 0
    )
    kategori_sayisi = (
        await db.scalar(
            select(func.count(func.distinct(Malzeme.kategori))).where(Malzeme.kategori != "")
        )
        or 0
    )
    ozet = StokOzetDTO(
        toplam_malzeme=int(toplam),
        aktif_malzeme=int(aktif),
        kritik_alti=int(kritik_alti),
        min_alti=int(min_alti),
        bugun_hareket=int(bugun_hareket),
        kategori_sayisi=int(kategori_sayisi),
    )
    return basari(ozet.model_dump(), mesaj="Stok özeti")


@router.get(
    "/satinalma/ozet", response_model=Zarf[SatinalmaOzetDTO], summary="Satınalma özeti (pano/KPI)"
)
async def satinalma_ozet(
    _kullanici: Annotated[Kullanici, Depends(izin_gerekli("satinalma:oku"))],
    db: Annotated[AsyncSession, Depends(get_session, scope="function")],
    _tenant: Annotated[Tenant, Depends(tenant_cozumle)],
) -> dict[str, Any]:
    durum_sonuc = await db.execute(
        select(SatinalmaTalebi.durum, func.count()).group_by(SatinalmaTalebi.durum)
    )
    sayac: dict[str, int] = {}
    for durum, adet in durum_sonuc.all():
        sayac[durum] = int(adet)
    ozet = SatinalmaOzetDTO(
        onay_bekleyen=sayac.get("onay_bekliyor", 0),
        taslak=sayac.get("taslak", 0),
        onaylandi=sayac.get("onaylandi", 0),
        reddedildi=sayac.get("reddedildi", 0),
        toplam=sum(sayac.values()),
        durum_dagilimi=[SatinalmaSayiDTO(durum=d, adet=a) for d, a in sorted(sayac.items())],
    )
    return basari(ozet.model_dump(), mesaj="Satınalma özeti")
