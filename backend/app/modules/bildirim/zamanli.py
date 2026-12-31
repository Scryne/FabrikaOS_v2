"""Zamanlanmış taramalar (S26-A, ADR-0025): tarih geçtiğinde kendiliğinden doğan olaylar.

Sözleşme bitişi, iş emri SLA'sı ve kalibrasyon geçerliliği bir kullanıcı eylemiyle değil, zamanın
geçmesiyle olay üretir. Üçünün de tarama fonksiyonu kenar tetiklidir (aynı kayıt için ikinci kez
olay yazmaz); bu yüzden sık koşmak güvenlidir, yalnız gereksizdir. Bildirim üreticisi bunları
``--tarama-araligi`` (varsayılan 15 dk) aralıkla, tenant başına ve tarama başına ayrı
transaction'da çağırır: bir taramanın hatası diğerlerini ve bildirim turunu durdurmaz.

Bakım vadesi (``bakim.service.vade_tara``) burada değil: olay değil iş emri üretir ve bir
kullanıcı kimliği ister; o karar bakım modülünde kalır.
"""

from __future__ import annotations

import logging
from collections.abc import Awaitable, Callable
from datetime import UTC, datetime, timedelta

from sqlalchemy import update
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.control_plane.models import TenantIhrac
from app.core.db.tenancy import search_path_ayarla
from app.core.gercekzaman import yayin_ertele
from app.core.hata_izleme import hata_bildir
from app.modules.ai.models import ModelKaydi
from app.modules.isemri.service import sla_tara
from app.modules.kalite.spc_service import kalibrasyon_tara
from app.modules.rapor.models import Rapor
from app.modules.sozlesme.service import yaklasan_tara
from app.modules.uyum.models import KvkkIhraci
from app.modules.uyum.service import suresi_dolanlari_temizle

logger = logging.getLogger("app.bildirim.zamanli")

Tarama = Callable[[AsyncSession, str], Awaitable[int]]

YARIM_KALMA_SURESI = timedelta(hours=1)
YARIM_KALDI = "İşlem yarıda kaldı (sunucu yeniden başlamış olabilir); yeniden başlatın."


async def yarim_kalanlari_kapat(db: AsyncSession, slug: str) -> int:
    """Süreç yeniden başlayınca sahipsiz kalan arka plan işlerini ``basarisiz`` yapar.

    Rapor, KVKK/kiracı ihracı ve model eğitimi istek sürecinin içinde koşar; süreç kapanırsa
    kayıt sonsuza dek "hazırlanıyor" görünür ve kullanıcı yeniden denemesi gerektiğini bilmez.
    """
    esik = datetime.now(UTC) - YARIM_KALMA_SURESI
    toplam = 0
    for model, kosullar in (
        (Rapor, [Rapor.durum.in_(("kuyrukta", "hazirlaniyor"))]),
        (KvkkIhraci, [KvkkIhraci.durum.in_(("kuyrukta", "hazirlaniyor"))]),
        (ModelKaydi, [ModelKaydi.durum == "egitiliyor"]),
        (
            TenantIhrac,
            [TenantIhrac.durum.in_(("kuyrukta", "hazirlaniyor")), TenantIhrac.slug == slug],
        ),
    ):
        sonuc = await db.execute(
            update(model)
            .where(*kosullar, model.guncelleme_tarihi < esik)
            .values(durum="basarisiz", hata=YARIM_KALDI)
            .returning(model.id)
        )
        toplam += len(sonuc.all())
    return toplam


TARAMALAR: dict[str, Tarama] = {
    "yarim.kalan": yarim_kalanlari_kapat,
    "sozlesme.yaklasiyor": lambda db, slug: yaklasan_tara(db, tenant_slug=slug),
    "sla.asildi": lambda db, slug: sla_tara(db, tenant_slug=slug),
    "kalibrasyon.yaklasiyor": lambda db, slug: kalibrasyon_tara(db, tenant_slug=slug),
}


async def tenant_zamanli_taramalar(
    sm: async_sessionmaker[AsyncSession], slug: str
) -> dict[str, int | None]:
    """Tenant'ta her taramayı ayrı transaction'da koşar; ad → işlenen kayıt (hata: ``None``)."""
    sonuc: dict[str, int | None] = {}
    for ad, tarama in TARAMALAR.items():
        try:
            async with yayin_ertele(), sm() as session, session.begin():
                await search_path_ayarla(session, slug)
                sonuc[ad] = await tarama(session, slug)
        except Exception as exc:  # noqa: BLE001 — bir tarama diğerlerini düşürmez
            sonuc[ad] = None
            hata_bildir(exc)
            logger.exception("zamanlı tarama hatası: tenant=%s tarama=%s", slug, ad)
    # KVKK ihraçları: süresi dolan kişisel veri dosyası kimse düğmeye basmasa da silinir. Kendi
    # içinde commit ettiği için (önce işaret, sonra imha) dış transaction açılmaz.
    try:
        async with sm() as session:
            await search_path_ayarla(session, slug)
            sonuc["kvkk.temizlik"] = await suresi_dolanlari_temizle(session, slug=slug)
            await session.commit()
    except Exception as exc:  # noqa: BLE001 — imha hatası bildirimleri durdurmaz
        sonuc["kvkk.temizlik"] = None
        hata_bildir(exc)
        logger.exception("KVKK ihraç temizliği hatası: tenant=%s", slug)
    if any(sonuc.values()):
        logger.info("zamanlı taramalar: tenant=%s %s", slug, sonuc)
    return sonuc
