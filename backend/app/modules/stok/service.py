"""Stok & Satınalma iş kuralları — bakiye güncelleme + kenar-tetikli kritik olay.

``stok_hareketi_uygula`` malzemeyi (çağıran ``FOR UPDATE`` ile kilitli getirir) günceller;
bakiye **kritik eşiğin üstünden altına ilk geçtiğinde** (kenar tetik) ``stok.kritik`` olayını
hareketi yazan iş ile **aynı transaction'da** outbox'a yazar (transactional outbox / ADR-0007).
``govde`` JSON-native olmalı → Decimal'ler ``float`` olarak verilir.
"""

from __future__ import annotations

import uuid
from datetime import UTC, datetime
from decimal import ROUND_HALF_UP, Decimal

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.audit import duzenledi_mi
from app.core.exceptions import CakismaHatasi, DogrulamaHatasi, YetkiHatasi
from app.core.olaylar import olay_yayinla
from app.core.zaman import is_gunu
from app.kimlik.models import Kullanici
from app.modules.stok import depo_service, talep_durum
from app.modules.stok.models import Malzeme, SatinalmaTalebi, StokHareketi

OLAY_KRITIK = "stok.kritik"

# ⚠️ KULLANIMDAN KALDIRILDI (ADR-0024 / backlog #2): bakiyeyi MUTLAK yazar, yani
# hareketin hazırlanmasıyla uygulanması arasında olan her şeyi sessizce siler.
# Yayındaki bir uç olduğu için davranışı değiştirilmedi; erişimi ``stok:duzeltme``
# iznine daraltıldı ve her kullanımı uyarı logu + ayrı denetim eylemi bırakıyor.
# S25 sayım akışı bu türü KULLANMAZ (delta uygular).
ESKI_MUTLAK_TUR = "duzeltme"


MIKTAR_ADIMI = Decimal("0.001")  # stok sütunları Numeric(18, 3)


def miktar_yuvarla(miktar: Decimal) -> Decimal:
    """Hesapla doğan miktarı (reçete × iş emri) stok hassasiyetine indirir.

    Yuvarlama tek yerdedir: hareket satırı, malzeme toplamı ve lokasyon bakiyesi ayrı ayrı
    veritabanında yuvarlanınca hareketlerin toplamı bakiyeyle tutmayabiliyordu. Sıfırdan büyük
    tüketim sıfıra düşmez.
    """
    yuvarlak = miktar.quantize(MIKTAR_ADIMI, rounding=ROUND_HALF_UP)
    if yuvarlak == miktar:
        return miktar  # zaten sığıyor: denetim kaydında "42" yazılan "42.000" olmasın
    return yuvarlak if yuvarlak > 0 else MIKTAR_ADIMI


async def birim_degisebilir_mi(db: AsyncSession, malzeme: Malzeme) -> None:
    """Hareketi olan malzemenin birimi değişmez: eldeki 500 kg, 500 ton okunmaya başlardı."""
    hareket = await db.scalar(
        select(StokHareketi.id).where(StokHareketi.malzeme_id == malzeme.id).limit(1)
    )
    if malzeme.mevcut_miktar != 0 or hareket is not None:
        raise CakismaHatasi(
            f"{malzeme.kod} malzemesinin stok hareketi var; birimi ({malzeme.birim}) "
            "değiştirilemez. Yeni birim için yeni bir malzeme kartı açın.",
            hata_kodu="BIRIM_KILITLI",
        )


async def kritik_esik_kontrol(db: AsyncSession, malzeme: Malzeme, *, eski: Decimal) -> bool:
    """Bakiye kritik eşiğin üstünden altına **ilk** geçtiğinde ``stok.kritik`` olayını yazar."""
    kritik, yeni = malzeme.kritik_stok, malzeme.mevcut_miktar
    if not (kritik > 0 and eski > kritik and yeni <= kritik):
        return False
    await olay_yayinla(
        db,
        olay_turu=OLAY_KRITIK,
        govde={
            "malzeme_id": malzeme.id,
            "kod": malzeme.kod,
            "ad": malzeme.ad,
            "mevcut_miktar": float(yeni),
            "kritik_stok": float(kritik),
        },
    )
    return True


def _yeni_bakiye(eski: Decimal, *, tur: str, miktar: Decimal) -> Decimal:
    if tur == "giris":
        return eski + miktar
    if tur == "cikis":
        yeni = eski - miktar
        if yeni < 0:
            raise DogrulamaHatasi(
                "Yetersiz stok",
                detaylar=[{"alan": "miktar", "mesaj": f"Mevcut bakiye {eski}, çıkış {miktar}"}],
            )
        return yeni
    # ⚠️ duzeltme: MUTLAK yazım (miktar = yeni bakiye) — bkz. ESKI_MUTLAK_TUR notu.
    # Aradaki hareketleri ezer; yeni akışlar delta kullanmalıdır.
    return miktar


async def stok_hareketi_uygula(
    db: AsyncSession,
    malzeme: Malzeme,
    *,
    tur: str,
    miktar: Decimal,
    aciklama: str = "",
    kaynak: str | None = None,
    kullanici: Kullanici,
    idempotency_anahtari: str | None = None,
    lokasyon_id: int | None = None,
    lot_no: str = "",
    hizli_kabul: bool = False,
) -> tuple[StokHareketi, bool]:
    """Bakiyeyi günceller, hareketi yazar, gerekirse kenar-tetikli ``stok.kritik`` yayınlar.

    S25: değişim lokasyon bakiyesine de yansır (``lokasyon_id`` yoksa varsayılan ANA/GENEL);
    lokasyonda yetersiz stok 422'dir. Lot takipli malzemede giriş lot numarası ister.
    """
    if malzeme.lot_takipli and tur == "giris" and not lot_no:
        raise DogrulamaHatasi(
            "Lot numarası gerekli",
            detaylar=[{"alan": "lot_no", "mesaj": "Bu malzeme lot takipli"}],
        )
    miktar = miktar_yuvarla(miktar)
    eski = malzeme.mevcut_miktar
    yeni = _yeni_bakiye(eski, tur=tur, miktar=miktar)
    hareket_lokasyonu = await depo_service.lokasyon_bakiyesine_uygula(
        db, malzeme, lokasyon_id=lokasyon_id, lot_no=lot_no, delta=yeni - eski
    )

    malzeme.mevcut_miktar = yeni
    hareket = StokHareketi(
        malzeme_id=malzeme.id,
        tur=tur,
        miktar=miktar,
        bakiye_sonrasi=yeni,
        aciklama=aciklama,
        kaynak=kaynak,
        olusturan_kullanici_id=kullanici.id,
        idempotency_anahtari=idempotency_anahtari,
        lokasyon_id=hareket_lokasyonu,
        lot_no=lot_no,
        hizli_kabul=hizli_kabul,
    )
    db.add(hareket)

    kritige_dustu = await kritik_esik_kontrol(db, malzeme, eski=eski)
    await db.flush()
    return hareket, kritige_dustu


def talep_gecici_kod() -> str:
    """Kalıcı kod üretilene dek (id bilinene dek) kullanılan geçici tekil değer."""
    return f"GECICI-{uuid.uuid4().hex}"


def talep_kalici_kod(talep_id: int) -> str:
    """İnsan-okur satınalma talebi numarası: ``ST-{yıl}-{id:06d}``."""
    return f"ST-{is_gunu().year}-{talep_id:06d}"


async def talep_durum_gecisi(
    db: AsyncSession,
    talep: SatinalmaTalebi,
    *,
    hedef: str,
    onaylayan: Kullanici | None = None,
    red_nedeni: str | None = None,
) -> SatinalmaTalebi:
    """Talebi ``hedef`` duruma geçirir; durum makinesi + onay/red alanlarını uygular.

    - Tanımsız hedef → 422; makineye aykırı geçiş → 409.
    - ``reddedildi`` ``red_nedeni`` gerektirir → 422.
    - ``onaylandi``/``reddedildi`` onaylayan + onay tarihini yazar.
    - Talebi açan kişi kendi talebini onaylayamaz (görev ayrımı, S28) → 403.
    """
    if (
        hedef == "onaylandi"
        and onaylayan is not None
        and talep.talep_eden_kullanici_id == onaylayan.id
    ):
        raise YetkiHatasi("Talebi açan kullanıcı kendi talebini onaylayamaz (görev ayrımı)")
    if (
        hedef == "onaylandi"
        and onaylayan is not None
        and await duzenledi_mi(db, "satinalma_talebi", talep.id, onaylayan)
    ):
        raise YetkiHatasi("Talebi düzenleyen kullanıcı onaylayamaz (görev ayrımı)")
    if hedef not in talep_durum.DURUMLAR:
        raise DogrulamaHatasi(
            "Geçersiz durum",
            detaylar=[
                {"alan": "durum", "mesaj": f"Geçerli: {', '.join(sorted(talep_durum.DURUMLAR))}"}
            ],
        )
    if not talep_durum.gecis_gecerli_mi(talep.durum, hedef):
        raise CakismaHatasi(f"Geçersiz durum geçişi: {talep.durum} → {hedef}")

    if hedef == "reddedildi" and not (red_nedeni and red_nedeni.strip()):
        raise DogrulamaHatasi(
            "Red nedeni gerekli",
            detaylar=[{"alan": "red_nedeni", "mesaj": "'reddedildi' için zorunlu"}],
        )

    talep.durum = hedef
    if hedef in ("onaylandi", "reddedildi"):
        talep.onaylayan_kullanici_id = onaylayan.id if onaylayan is not None else None
        talep.onay_tarihi = datetime.now(UTC)
    if hedef == "reddedildi":
        talep.red_nedeni = red_nedeni
    await db.flush()
    return talep
