"""Ürün/BOM iş kuralları — kapanışta BOM patlatma (otomatik stok tüketimi).

``bom_patlat`` iş emri kapanışıyla **aynı transaction'da** çalışır: reçetenin her
kalemi için ``recete.miktar × is_emri.miktar`` kadar stok çıkışı üretir (S9
``stok_hareketi_uygula`` yeniden kullanımı — kritik eşik kenar-tetiği dahil).

İdempotency iki katmanlı: durum makinesi terminalden çıkışı zaten engeller (çift
kapanış imkânsız); ek olarak hareket ``bom-{is_emri_id}-{malzeme_id}`` idempotency
anahtarı taşır — aynı anahtar varsa kalem atlanır (yarış/yeniden deneme koruması).
Yetersiz stok kapanışı 422 ile durdurur (negatif bakiye yazılamaz; kullanıcı önce
stok düzeltir) — transaction bütünüyle geri alınır, iş emri açık kalır.
"""

from __future__ import annotations

from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.exceptions import DogrulamaHatasi
from app.kimlik.models import Kullanici
from app.modules.isemri.models import IsEmri
from app.modules.stok.depo_service import varsayilan_lokasyon_id
from app.modules.stok.models import Malzeme, StokBakiyesi, StokHareketi
from app.modules.stok.service import miktar_yuvarla, stok_hareketi_uygula
from app.modules.urun.models import Recete


async def recete_getir(db: AsyncSession, urun_id: int) -> Recete | None:
    """Reçeteyi kalemleriyle **eager** yükler (async oturumda lazy erişim yasak)."""
    return (
        await db.execute(
            select(Recete).options(selectinload(Recete.kalemler)).where(Recete.urun_id == urun_id)
        )
    ).scalar_one_or_none()


async def bom_patlat(db: AsyncSession, is_emri: IsEmri, *, kullanici: Kullanici) -> int:
    """İş emri kapanışında reçete kalemlerini stok çıkışına dönüştürür; hareket sayısını döner.

    Ürünsüz/miktarsız iş emri veya reçetesiz/pasif reçeteli ürün sessizce atlanır
    (BOM patlatma opt-in'dir: ürün + miktar bağlanmış iş emrine uygulanır).
    """
    if is_emri.urun_id is None or is_emri.miktar is None or is_emri.miktar <= 0:
        return 0
    recete = await recete_getir(db, is_emri.urun_id)
    if recete is None or not recete.aktif or not recete.kalemler:
        return 0

    uretilen = 0
    # Malzemeler artan id sırasıyla kilitlenir (sipariş/transfer ile aynı sıra): iki iş emri aynı
    # malzemeleri farklı reçete sırasıyla kilitleyince birbirini bekleyip kilitleniyordu.
    for kalem in sorted(recete.kalemler, key=lambda k: k.malzeme_id):
        anahtar = f"bom-{is_emri.id}-{kalem.malzeme_id}"
        malzeme = (
            await db.execute(
                select(Malzeme).where(Malzeme.id == kalem.malzeme_id).with_for_update()
            )
        ).scalar_one_or_none()
        if malzeme is None:
            raise DogrulamaHatasi(
                "Reçete malzemesi bulunamadı",
                detaylar=[{"alan": "malzeme_id", "mesaj": f"#{kalem.malzeme_id}"}],
            )
        mevcut = (
            await db.execute(
                select(StokHareketi.id).where(StokHareketi.idempotency_anahtari == anahtar)
            )
        ).scalar_one_or_none()
        if mevcut is not None:
            continue  # bu kalem zaten tüketilmiş (idempotent)
        tuketim = miktar_yuvarla(Decimal(kalem.miktar) * Decimal(is_emri.miktar))
        for sira, (lokasyon_id, lot_no, miktar) in enumerate(
            await _tuketim_dagit(db, malzeme, tuketim)
        ):
            await stok_hareketi_uygula(
                db,
                malzeme,
                tur="cikis",
                miktar=miktar,
                aciklama=f"BOM tüketimi — {is_emri.kod}",
                kaynak=f"bom:{is_emri.id}",
                kullanici=kullanici,
                idempotency_anahtari=anahtar if sira == 0 else f"{anahtar}-{sira}",
                lokasyon_id=lokasyon_id,
                lot_no=lot_no,
            )
        uretilen += 1
    return uretilen


async def _tuketim_dagit(
    db: AsyncSession, malzeme: Malzeme, tuketim: Decimal
) -> list[tuple[int | None, str, Decimal]]:
    """Tüketimi stoğun gerçekten durduğu lokasyon ve lotlara böler: ``(lokasyon, lot, miktar)``.

    Önce varsayılan lokasyon (ANA/GENEL), sonra en eski açılan bakiye (ilk giren ilk çıkar).
    Yalnız ANA/GENEL'in lotsuz bakiyesinden düşülünce, başka rafa teslim alınan ya da lot takipli
    malzeme kullanan iş emri stok yeterliyken bile kapanamıyordu. Toplam yetmiyorsa bölünmez;
    "yetersiz stok" yanıtını ``stok_hareketi_uygula`` verir.
    """
    varsayilan = await varsayilan_lokasyon_id(db)
    if malzeme.mevcut_miktar < tuketim:
        return [(varsayilan, "", tuketim)]
    bakiyeler = (
        await db.execute(
            select(StokBakiyesi.lokasyon_id, StokBakiyesi.lot_no, StokBakiyesi.miktar)
            .where(StokBakiyesi.malzeme_id == malzeme.id, StokBakiyesi.miktar > 0)
            .order_by((StokBakiyesi.lokasyon_id != varsayilan), StokBakiyesi.id)
        )
    ).all()
    kalan = tuketim
    dagilim: list[tuple[int | None, str, Decimal]] = []
    for lokasyon_id, lot_no, eldeki in bakiyeler:
        if kalan <= 0:
            break
        pay = min(kalan, eldeki)
        dagilim.append((lokasyon_id, lot_no, pay))
        kalan -= pay
    return dagilim if kalan <= 0 else [(varsayilan, "", tuketim)]
