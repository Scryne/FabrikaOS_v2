"""Parola bağlantısı: unutulan parolayı sıfırlama ve yeni kullanıcıyı davet.

Aynı mekanizma iki işte kullanılır: tek kullanımlık, süreli bir bağlantı; sahibi yeni parolasını
kendisi belirler, yönetici parolayı hiç bilmez.

- Belirteç 256 bit rastgeledir; veritabanında yalnız SHA-256 özeti durur.
- Kullanıcı başına tek geçerli bağlantı vardır: yenisi üretilince eskisi düşer.
- Bağlantının belirteci URL'nin ``#`` kısmındadır; tarayıcı bunu sunucuya göndermez, erişim
  günlüğüne ve ``Referer`` başlığına düşmez.
- Parola belirlenince bütün oturumlar kapanır. 2FA açıksa açık kalır: bağlantıyı ele geçiren
  ikinci adımı geçemez.
- "Parolamı unuttum" ucu hesap var/yok ayrımı yapmaz; e-posta arka planda gider, yanıt süresi de
  ele vermez.
"""

from __future__ import annotations

import asyncio
import hashlib
import logging
import secrets
from datetime import UTC, datetime, timedelta
from urllib.parse import urlencode

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.control_plane.models import Tenant
from app.core.audit import denetim_yaz
from app.core.config import get_settings
from app.core.exceptions import AppError, CakismaHatasi, YetkiHatasi
from app.core.security.parola import parola_ozetle
from app.core.security.ratelimit import hatali_deneme_sifirla
from app.kimlik import service
from app.kimlik.models import Kullanici, ParolaBaglantisi

logger = logging.getLogger("app.kimlik.parola_baglantisi")

OMUR = {"sifirlama": timedelta(hours=1), "davet": timedelta(days=7)}

_KONU = {"sifirlama": "Parolanızı yenileyin", "davet": "FabrikaOS hesabınız hazır"}
_METIN = {
    "sifirlama": (
        "Merhaba {ad},\n\nFabrikaOS parolanızı yenilemek için bu bağlantıyı açın:\n{baglanti}\n\n"
        "Bağlantı 1 saat geçerlidir ve bir kez kullanılır. Bu isteği siz yapmadıysanız bir şey "
        "yapmanız gerekmez; parolanız değişmez."
    ),
    "davet": (
        "Merhaba {ad},\n\n{firma} için FabrikaOS hesabınız açıldı. Parolanızı belirlemek için bu "
        "bağlantıyı açın:\n{baglanti}\n\nBağlantı 7 gün geçerlidir ve bir kez kullanılır."
    ),
}

# Arka plan gönderimleri bitene kadar tutulur (asyncio görevi yalnız zayıf referansla saklar).
_gonderimler: set[asyncio.Task[bool]] = set()


class BaglantiGecersiz(AppError):
    durum_kodu = 410
    hata_kodu = "BAGLANTI_GECERSIZ"


def _ozet(belirtec: str) -> str:
    return hashlib.sha256(belirtec.encode()).hexdigest()


def baglanti_yolu(belirtec: str, tenant: Tenant) -> str:
    """Arayüzün göreli adresi; kökü istemci (kopyalama) ya da ``ARAYUZ_ADRESI`` (e-posta) ekler."""
    return f"/parola-belirle#{urlencode({'b': belirtec, 'f': tenant.slug})}"


def eposta_acik() -> bool:
    ayar = get_settings()
    return bool(ayar.smtp_host and ayar.arayuz_adresi)


async def uret(db: AsyncSession, kullanici: Kullanici, tur: str) -> tuple[str, datetime]:
    """Yeni bağlantı üretir, öncekileri düşürür; ``(belirteç, bitiş)`` döner."""
    await db.execute(
        update(ParolaBaglantisi)
        .where(
            ParolaBaglantisi.kullanici_id == kullanici.id, ParolaBaglantisi.kullanildi.is_(False)
        )
        .values(kullanildi=True)
    )
    belirtec = secrets.token_urlsafe(32)
    bitis = datetime.now(UTC) + OMUR[tur]
    db.add(
        ParolaBaglantisi(
            kullanici_id=kullanici.id, tur=tur, belirtec_ozet=_ozet(belirtec), bitis=bitis
        )
    )
    await db.flush()
    return belirtec, bitis


def _eposta_gonder(kullanici: Kullanici, tenant: Tenant, tur: str, belirtec: str) -> bool:
    """E-postayı arka planda yola çıkarır; kanal kapalıysa ``False``."""
    if not eposta_acik():
        return False
    from app.modules.bildirim.kanallar import EPostaKanali

    kok = get_settings().arayuz_adresi.rstrip("/")
    gorev = asyncio.create_task(
        EPostaKanali().gonder(
            alici_eposta=kullanici.eposta,
            baslik=_KONU[tur],
            govde=_METIN[tur].format(
                ad=kullanici.ad_soyad or kullanici.eposta,
                firma=tenant.ad,
                baglanti=kok + baglanti_yolu(belirtec, tenant),
            ),
        )
    )
    _gonderimler.add(gorev)
    gorev.add_done_callback(_gonderimler.discard)
    return True


async def sifirlama_iste(db: AsyncSession, tenant: Tenant, eposta: str) -> None:
    """ "Parolamı unuttum": hesap varsa bağlantıyı e-postalar; yoksa sessizce döner."""
    if not eposta_acik():
        return
    kullanici = await service.kullanici_bul(db, eposta)
    if kullanici is None or not kullanici.aktif:
        return
    belirtec, _ = await uret(db, kullanici, "sifirlama")
    await denetim_yaz(db, eylem="parola_sifirlama_iste", kaynak="kimlik", kullanici=kullanici)
    _eposta_gonder(kullanici, tenant, "sifirlama", belirtec)


async def yonetici_uret(
    db: AsyncSession, tenant: Tenant, *, hedef: Kullanici, yapan: Kullanici
) -> tuple[str, datetime, str, bool]:
    """Yönetici bağlantı üretir; ``(yol, bitiş, tür, e-posta gitti mi)`` döner.

    Hiç giriş yapmamış kullanıcıya davet, ötekine sıfırlama süresi uygulanır. Yönetici kendisinde
    olmayan bir yetkiyi taşıyan hesabın bağlantısını alamaz: bağlantı hesabı açmaya yeter.
    """
    if not hedef.aktif:
        raise CakismaHatasi("Pasif kullanıcıya bağlantı gönderilemez; önce hesabı açın")
    if hedef.izin_kodlari - yapan.izin_kodlari - {"dis:erisim"}:
        raise YetkiHatasi("Sizden fazla yetkisi olan bir hesabın parolasını yenileyemezsiniz")
    tur = "davet" if hedef.son_giris_tarihi is None else "sifirlama"
    belirtec, bitis = await uret(db, hedef, tur)
    await denetim_yaz(
        db,
        eylem="parola_baglantisi",
        kaynak="kullanici",
        kaynak_id=str(hedef.id),
        kullanici=yapan,
        detay={"eposta": hedef.eposta, "tur": tur},
    )
    gitti = _eposta_gonder(hedef, tenant, tur, belirtec)
    return baglanti_yolu(belirtec, tenant), bitis, tur, gitti


async def _gecerli(
    db: AsyncSession, belirtec: str, *, kilitle: bool = False
) -> tuple[ParolaBaglantisi, Kullanici]:
    sorgu = (
        select(ParolaBaglantisi, Kullanici)
        .join(Kullanici, Kullanici.id == ParolaBaglantisi.kullanici_id)
        .where(ParolaBaglantisi.belirtec_ozet == _ozet(belirtec))
    )
    if kilitle:  # aynı bağlantıyla eşzamanlı ikinci istek bekler, sonra kullanılmış bulur
        sorgu = sorgu.with_for_update(of=ParolaBaglantisi)
    satir = (await db.execute(sorgu)).one_or_none()
    if (
        satir is None
        or satir[0].kullanildi
        or satir[0].bitis <= datetime.now(UTC)
        or not satir[1].aktif
    ):
        raise BaglantiGecersiz("Bu bağlantı geçersiz ya da süresi dolmuş; yenisini isteyin")
    return satir[0], satir[1]


async def sorgula(db: AsyncSession, belirtec: str) -> tuple[str, Kullanici]:
    baglanti, kullanici = await _gecerli(db, belirtec)
    return baglanti.tur, kullanici


async def parola_belirle(
    db: AsyncSession, tenant: Tenant, *, belirtec: str, yeni_parola: str
) -> None:
    baglanti, kullanici = await _gecerli(db, belirtec, kilitle=True)
    # Politika ihlalinde bağlantı harcanmaz: kişi daha güçlü bir parolayla yeniden dener.
    service.parola_politikasi_uygula(tenant, yeni_parola)
    baglanti.kullanildi = True
    kullanici.parola_ozet = parola_ozetle(yeni_parola)
    kapanan = await service.oturumlari_kapat(db, kullanici.id)
    await hatali_deneme_sifirla(
        f"parola:{tenant.slug}:{service.eposta_normalle(kullanici.eposta)[:255]}"
    )
    await denetim_yaz(
        db,
        eylem="parola_belirle",
        kaynak="kimlik",
        kullanici=kullanici,
        detay={"tur": baglanti.tur, "kapatilan_oturum": kapanan},
    )
