"""İK iş kuralları — oto kod (izin talebi) + KVKK maskeleme + izin gün hesabı.

``tc_maskele`` KVKK veri minimizasyonu gereği TC kimlik numarasını yanıtta gizler
(yalnız son 2 hane görünür). ``izin_gun_sayisi`` başlangıç/bitiş dâhil gün sayısını hesaplar.
"""

from __future__ import annotations

import uuid
from datetime import UTC, date, datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import CakismaHatasi, DogrulamaHatasi, YetkiHatasi
from app.core.zaman import is_gunu
from app.kimlik.models import Kullanici
from app.modules.ik import izin_durum
from app.modules.ik.models import IzinTalebi, Personel
from app.modules.ik.olgunluk import onay_oncesi_bakiye_kontrol


def izin_gecici_kod() -> str:
    return f"GECICI-{uuid.uuid4().hex}"


def izin_kalici_kod(izin_id: int) -> str:
    """İnsan-okur izin talebi numarası: ``IZ-{yıl}-{id:06d}``."""
    return f"IZ-{is_gunu().year}-{izin_id:06d}"


def tc_maskele(tc: str) -> str:
    """KVKK: TC kimlik numarasını maskeler; yalnız son 2 hane görünür (boşsa boş döner)."""
    if not tc:
        return ""
    if len(tc) <= 2:
        return "*" * len(tc)
    return "*" * (len(tc) - 2) + tc[-2:]


def izin_gun_sayisi(baslangic: date, bitis: date) -> int:
    """İzin gün sayısı (başlangıç ve bitiş dâhil); bitiş başlangıçtan önceyse 0."""
    fark = (bitis - baslangic).days + 1
    return max(fark, 0)


async def izin_durum_gecisi(
    db: AsyncSession,
    izin: IzinTalebi,
    *,
    hedef: str,
    onaylayan: Kullanici | None = None,
    red_nedeni: str | None = None,
) -> IzinTalebi:
    """İzin talebini ``hedef`` duruma geçirir; durum makinesi + onay/red alanlarını uygular.

    - Tanımsız hedef → 422; makineye aykırı geçiş → 409.
    - ``reddedildi`` ``red_nedeni`` gerektirir → 422.
    - ``onaylandi``/``reddedildi`` onaylayan + onay tarihini yazar (``ik:onay`` router'da).
    - Talebi giren kişi onaylayamaz (görev ayrımı, S28) → 403.
    """
    if (
        hedef == "onaylandi"
        and onaylayan is not None
        and izin.talep_eden_kullanici_id == onaylayan.id
    ):
        raise YetkiHatasi("İzin talebini giren kullanıcı onaylayamaz (görev ayrımı)")
    if (
        hedef == "onaylandi"
        and onaylayan is not None
        and await db.scalar(
            select(Personel.id).where(
                Personel.id == izin.personel_id, Personel.kullanici_id == onaylayan.id
            )
        )
    ):
        raise YetkiHatasi("Kendi izninizi onaylayamazsınız (görev ayrımı)")
    if hedef not in izin_durum.DURUMLAR:
        raise DogrulamaHatasi(
            "Geçersiz durum",
            detaylar=[
                {"alan": "durum", "mesaj": f"Geçerli: {', '.join(sorted(izin_durum.DURUMLAR))}"}
            ],
        )
    if not izin_durum.gecis_gecerli_mi(izin.durum, hedef):
        raise CakismaHatasi(f"Geçersiz durum geçişi: {izin.durum} → {hedef}")

    if hedef == "reddedildi" and not (red_nedeni and red_nedeni.strip()):
        raise DogrulamaHatasi(
            "Red nedeni gerekli",
            detaylar=[{"alan": "red_nedeni", "mesaj": "'reddedildi' için zorunlu"}],
        )

    if hedef == "onaylandi":
        # S26-B: yıllık izin bakiyeden düşer; aşım 409 (personel kilitli, ADR-0044).
        await onay_oncesi_bakiye_kontrol(db, izin)
        cakisan = await db.scalar(
            select(IzinTalebi.kod)
            .where(
                IzinTalebi.personel_id == izin.personel_id,
                IzinTalebi.id != izin.id,
                IzinTalebi.durum == "onaylandi",
                IzinTalebi.baslangic_tarihi <= izin.bitis_tarihi,
                IzinTalebi.bitis_tarihi >= izin.baslangic_tarihi,
            )
            .limit(1)
        )
        if cakisan is not None:
            raise CakismaHatasi(
                f"Bu tarihlerde onaylı başka izin var: {cakisan}", hata_kodu="IZIN_CAKISMA"
            )

    izin.durum = hedef
    if hedef in ("onaylandi", "reddedildi"):
        izin.onaylayan_kullanici_id = onaylayan.id if onaylayan is not None else None
        izin.onay_tarihi = datetime.now(UTC)
    if hedef == "reddedildi" and red_nedeni is not None:
        izin.red_nedeni = red_nedeni
    await db.flush()
    return izin
