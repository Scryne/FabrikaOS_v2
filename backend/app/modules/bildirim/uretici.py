"""Bildirim üretici — outbox → kişi-hedefli bildirim fan-out'u (S-VB / ADR-0021).

Webhook relay'den **bağımsız** ikinci outbox tüketicisidir: relay ``giden_olaylar.durum``
alanını koordinasyon için kullanır; üretici olayın ``bildirim_islendi`` işaretini. İki tüketici
tek outbox'ı çakışmasız paylaşır (decoupled). İşaret olay başınadır: "son işlenen id" imleciyle
okunurken, kimliği küçük ama commit'i geç kalan olay imlecin arkasında kalıp hiç bildirilmiyordu
(``bildirim_imleci`` yalnız gösterge olarak ilerler).

İdempotency iki katmanlıdır: işaret tarama penceresini daraltır; ``UNIQUE(kullanici_id,
giden_olay_id)`` kısıtı (ON CONFLICT DO NOTHING) tekrar taramada çift bildirimi yapısal
olarak önler. Kanal gönderimi (e-posta) best-effort'tur — uygulama-içi satır otoritedir.
"""

from __future__ import annotations

import logging

from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.core.db.tenancy import search_path_ayarla
from app.core.gercekzaman import yayin_ertele, yayinla
from app.core.olaylar import GidenOlay
from app.core.sorgu import sade_kolon, sade_metin
from app.kimlik.models import Izin, Kullanici, kullanici_rol, rol_izin
from app.modules.bildirim.hedefleme import (
    bildirim_hedef_kurali,
    bildirim_metni,
    bildirim_verisi,
)
from app.modules.bildirim.kanallar import EPostaKanali
from app.modules.bildirim.models import Bildirim, BildirimImleci, BildirimTercihi
from app.modules.ik.models import Personel

logger = logging.getLogger("app.bildirim.uretici")

PARTI_BOYU = 200  # tur başına işlenecek olay sınırı; kalan sonraki tura devreder


async def _imlec_getir(db: AsyncSession) -> BildirimImleci:
    """Tek satırlık imleci getirir; yoksa 0'dan oluşturur."""
    imlec = (await db.execute(select(BildirimImleci).limit(1))).scalar_one_or_none()
    if imlec is None:
        imlec = BildirimImleci(son_islenen_olay_id=0)
        db.add(imlec)
        await db.flush()
    return imlec


async def _izinli_kullanicilar(db: AsyncSession, izin_kodu: str) -> list[int]:
    """``izin_kodu`` iznine sahip aktif kullanıcı id'leri (tek sorgu)."""
    sorgu = (
        select(Kullanici.id)
        .distinct()
        .join(kullanici_rol, kullanici_rol.c.kullanici_id == Kullanici.id)
        .join(rol_izin, rol_izin.c.rol_id == kullanici_rol.c.rol_id)
        .join(Izin, Izin.id == rol_izin.c.izin_id)
        .where(Kullanici.aktif, Izin.kod == izin_kodu)
    )
    return list((await db.execute(sorgu)).scalars().all())


async def _tum_aktif_kullanicilar(db: AsyncSession) -> list[int]:
    return list((await db.execute(select(Kullanici.id).where(Kullanici.aktif))).scalars().all())


async def _baska_departmandakiler(db: AsyncSession, departman: str) -> set[int]:
    """Personel kaydı başka departmanda olan kullanıcılar.

    Personel kartına bağlı olmayan kullanıcının departmanı bilinmez; duyuru ona da gider
    (sessizce düşürmek, hedeften fazla kişiye göstermekten kötüdür).
    """
    satirlar = await db.execute(
        select(Personel.kullanici_id).where(
            Personel.kullanici_id.is_not(None),
            sade_kolon(func.trim(Personel.departman)) != sade_metin(departman),
        )
    )
    return {int(k) for k in satirlar.scalars() if k is not None}


async def olay_hedefleri(db: AsyncSession, olay: GidenOlay) -> tuple[list[int], str]:
    """Olayın hedef kullanıcı id kümesini ve önemini çözer (kural + izin sorgusu)."""
    kural = bildirim_hedef_kurali(olay.olay_turu, olay.govde)
    if kural is None:
        return [], "bilgi"
    hedefler: set[int] = set()
    if kural.herkese:
        hedefler.update(await _tum_aktif_kullanicilar(db))
        departman = str(olay.govde.get("hedef_departman") or "").strip()
        if departman:
            hedefler -= await _baska_departmandakiler(db, departman)
    if kural.izin_kodu:
        hedefler.update(await _izinli_kullanicilar(db, kural.izin_kodu))
    for alan in kural.kisi_alanlari:
        deger = olay.govde.get(alan)
        if isinstance(deger, int):
            hedefler.add(deger)
    return sorted(hedefler), kural.onem


async def _tercihler(
    db: AsyncSession, kullanici_idler: list[int], olay_turu: str
) -> dict[int, BildirimTercihi]:
    if not kullanici_idler:
        return {}
    kayitlar = (
        (
            await db.execute(
                select(BildirimTercihi).where(
                    BildirimTercihi.kullanici_id.in_(kullanici_idler),
                    BildirimTercihi.olay_turu == olay_turu,
                )
            )
        )
        .scalars()
        .all()
    )
    return {t.kullanici_id: t for t in kayitlar}


async def bildirim_uret(
    db: AsyncSession, *, tenant_slug: str, epostalar: list[tuple[str, str, str]] | None = None
) -> int:
    """Bir tenant şemasında bir üretim turu koşar; üretilen bildirim sayısını döner.

    Çağıran ``search_path``'i ayarlamış olmalıdır (tenant-rbac-conventions). Commit
    çağırana aittir; fonksiyon yalnız flush eder. Gönderilecek e-postalar ``epostalar``'a
    ``(alıcı, başlık, gövde)`` olarak eklenir; çağıran onları commit'ten **sonra** gönderir.
    """
    imlec = await _imlec_getir(db)
    olaylar = (
        (
            await db.execute(
                select(GidenOlay)
                .where(GidenOlay.bildirim_islendi.is_(False))
                .order_by(GidenOlay.id)
                .limit(PARTI_BOYU)
                # İki üretici aynı anda koşarsa ikincisi bu satırları atlar.
                .with_for_update(skip_locked=True)
            )
        )
        .scalars()
        .all()
    )
    if not olaylar:
        return 0

    uretilen = 0
    eposta_gorevleri: list[tuple[int, str, str]] = []  # (kullanici_id, baslik, govde)
    for olay in olaylar:
        hedefler, onem = await olay_hedefleri(db, olay)
        if hedefler:
            baslik, govde_metin = bildirim_metni(olay.olay_turu, olay.govde)
            veri = bildirim_verisi(olay.olay_turu, olay.govde)
            tercihler = await _tercihler(db, hedefler, olay.olay_turu)
            for kullanici_id in hedefler:
                tercih = tercihler.get(kullanici_id)
                if tercih is not None and tercih.eposta:
                    eposta_gorevleri.append((kullanici_id, baslik, govde_metin))
                if tercih is not None and not tercih.uygulama_ici:
                    continue  # kullanıcı bu olay türünün uygulama içi bildirimini kapatmış
                sonuc = await db.execute(
                    pg_insert(Bildirim)
                    .values(
                        kullanici_id=kullanici_id,
                        giden_olay_id=olay.id,
                        olay_turu=olay.olay_turu,
                        baslik=baslik,
                        govde=govde_metin,
                        veri=veri,
                        onem=onem,
                    )
                    .on_conflict_do_nothing()
                    .returning(Bildirim.id)
                )
                yeni_id = sonuc.scalar_one_or_none()
                if yeni_id is None:
                    continue  # kısıt: bu olay bu kullanıcıya zaten düşmüş
                uretilen += 1
                # Canlı zil güncellemesi: tenant kanalı + FE kendi kullanıcısına süzer.
                await yayinla(
                    tenant_slug,
                    {
                        "tur": "bildirim.yeni",
                        "id": yeni_id,
                        "kullanici_id": kullanici_id,
                        "onem": onem,
                    },
                )
        olay.bildirim_islendi = True
        imlec.son_islenen_olay_id = max(imlec.son_islenen_olay_id, olay.id)
    await db.flush()

    if eposta_gorevleri and epostalar is not None:
        idler = {k for k, _, _ in eposta_gorevleri}
        sorgu = select(Kullanici.id, Kullanici.eposta).where(
            Kullanici.id.in_(idler), Kullanici.aktif
        )
        adresler = dict((await db.execute(sorgu)).tuples().all())
        epostalar.extend(
            (adresler[kullanici_id], baslik, govde_metin)
            for kullanici_id, baslik, govde_metin in eposta_gorevleri
            if kullanici_id in adresler
        )
    return uretilen


async def tenant_uretici_turu(
    sm: async_sessionmaker[AsyncSession],
    slug: str,
    *,
    eposta_kanali: EPostaKanali | None = None,
) -> int:
    """Tek tenant için bir üretim turu (kendi transaction'ında); üretilen sayıyı döner.

    E-posta ve canlı sinyal commit'ten sonra çıkar: önce gönderilirse geri alınan tur bir
    sonrakinde aynı iletiyi yeniden yollar, SMTP yavaşken satır kilitleri de açık kalırdı.
    """
    epostalar: list[tuple[str, str, str]] = []
    async with yayin_ertele(), sm() as session, session.begin():
        await search_path_ayarla(session, slug)
        uretilen = await bildirim_uret(session, tenant_slug=slug, epostalar=epostalar)
    if eposta_kanali is not None:
        for alici, baslik, govde in epostalar:  # best-effort: hata bildirimi düşürmez
            await eposta_kanali.gonder(alici_eposta=alici, baslik=baslik, govde=govde)
    if uretilen:
        logger.info("bildirim turu: tenant=%s uretilen=%d", slug, uretilen)
    return uretilen
