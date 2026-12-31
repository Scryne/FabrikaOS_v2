"""Duruş repository'si — kayıt sorguları + pencere içi duruş dakikası toplamları.

``pencere_durus_dakikalari`` OEE entegrasyonunun tek kaynağıdır: verilen zaman
penceresiyle **kesişen** kayıtların kesişim süresi makine başına toplanır (kayıt
pencereden taşarsa yalnız pencere içindeki kısmı sayılır — çift sayım yok).
"""

from __future__ import annotations

from datetime import date, datetime
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.zaman import gun_araligi, is_gunu
from app.modules.durus.models import DurusKaydi, DurusNedeni


async def kayit_listele(
    db: AsyncSession,
    *,
    sayfa: int,
    adet: int,
    makine_id: int | None = None,
    neden_id: int | None = None,
    baslangic: datetime | None = None,
    bitis: datetime | None = None,
) -> tuple[list[DurusKaydi], int]:
    kosullar = []
    if makine_id is not None:
        kosullar.append(DurusKaydi.makine_id == makine_id)
    if neden_id is not None:
        kosullar.append(DurusKaydi.neden_id == neden_id)
    if baslangic is not None:
        kosullar.append(DurusKaydi.bitis >= baslangic)
    if bitis is not None:
        kosullar.append(DurusKaydi.baslangic <= bitis)
    toplam = (
        await db.execute(select(func.count()).select_from(DurusKaydi).where(*kosullar))
    ).scalar_one()
    kayitlar = (
        (
            await db.execute(
                select(DurusKaydi)
                .where(*kosullar)
                .order_by(DurusKaydi.baslangic.desc())
                .offset((sayfa - 1) * adet)
                .limit(adet)
            )
        )
        .scalars()
        .all()
    )
    return list(kayitlar), int(toplam)


def _kesisim_dk(baslangic: datetime | None, bitis: datetime | None) -> Any:
    """Pencereyle kesişim süresi (dakika) SQL ifadesi."""
    bas = (
        DurusKaydi.baslangic
        if baslangic is None
        else func.greatest(DurusKaydi.baslangic, baslangic)
    )
    bit = DurusKaydi.bitis if bitis is None else func.least(DurusKaydi.bitis, bitis)
    return func.extract("epoch", bit - bas) / 60.0


async def _birlesik_araliklar(
    db: AsyncSession,
    *,
    baslangic: datetime | None,
    bitis: datetime | None,
    makine_id: int | None = None,
) -> list[tuple[int, datetime, datetime]]:
    """Makine başına pencereyle kesişen duruş aralıkları; çakışanlar birleştirilir.

    Aynı anda iki nedenle kayıt girilebilir (elektrik kesintisi + kalıp bekleme); makine o sürede
    bir kez durmuştur. Ayrı ayrı toplanınca bir saatlik duruş iki saat sayılıyordu.
    """
    kosullar = []
    if baslangic is not None:
        kosullar.append(DurusKaydi.bitis > baslangic)
    if bitis is not None:
        kosullar.append(DurusKaydi.baslangic < bitis)
    if makine_id is not None:
        kosullar.append(DurusKaydi.makine_id == makine_id)
    satirlar = (
        await db.execute(
            select(DurusKaydi.makine_id, DurusKaydi.baslangic, DurusKaydi.bitis)
            .where(*kosullar)
            .order_by(DurusKaydi.makine_id, DurusKaydi.baslangic)
        )
    ).all()
    sonuc: list[tuple[int, datetime, datetime]] = []
    for mid, bas, bit in satirlar:
        bas = bas if baslangic is None else max(bas, baslangic)
        bit = bit if bitis is None else min(bit, bitis)
        if sonuc and sonuc[-1][0] == mid and bas <= sonuc[-1][2]:
            sonuc[-1] = (mid, sonuc[-1][1], max(sonuc[-1][2], bit))
        else:
            sonuc.append((mid, bas, bit))
    return sonuc


async def pencere_durus_dakikalari(
    db: AsyncSession,
    *,
    baslangic: datetime | None = None,
    bitis: datetime | None = None,
    makine_id: int | None = None,
) -> dict[int, float]:
    """Pencereyle kesişen kayıtlı duruşların makine başına dakika toplamı (çakışma bir kez)."""
    toplam: dict[int, float] = {}
    for mid, bas, bit in await _birlesik_araliklar(
        db, baslangic=baslangic, bitis=bitis, makine_id=makine_id
    ):
        toplam[mid] = toplam.get(mid, 0.0) + (bit - bas).total_seconds() / 60.0
    return toplam


async def gunluk_durus_dakikalari(
    db: AsyncSession, *, baslangic: datetime, bitis: datetime | None = None
) -> dict[tuple[int, date], float]:
    """(makine, iş günü) → kayıtlı duruş dakikası; gece yarısını aşan duruş günlere bölünür."""
    toplam: dict[tuple[int, date], float] = {}
    for mid, bas, bit in await _birlesik_araliklar(db, baslangic=baslangic, bitis=bitis):
        while bas < bit:
            gun = is_gunu(bas)
            parca = min(bit, gun_araligi(gun)[1])
            toplam[mid, gun] = toplam.get((mid, gun), 0.0) + (parca - bas).total_seconds() / 60.0
            bas = parca
    return toplam


async def pareto_girdileri(
    db: AsyncSession,
    *,
    baslangic: datetime | None = None,
    bitis: datetime | None = None,
) -> list[tuple[str, str, float]]:
    """Neden bazında (ad, sınıf, pencere içi toplam dakika) — saf pareto'nun girdisi."""
    kosullar = []
    if baslangic is not None:
        kosullar.append(DurusKaydi.bitis > baslangic)
    if bitis is not None:
        kosullar.append(DurusKaydi.baslangic < bitis)
    sorgu = (
        select(DurusNedeni.ad, DurusNedeni.sinif, func.sum(_kesisim_dk(baslangic, bitis)))
        .join(DurusKaydi, DurusKaydi.neden_id == DurusNedeni.id)
        .where(*kosullar)
        .group_by(DurusNedeni.ad, DurusNedeni.sinif)
    )
    satirlar = (await db.execute(sorgu)).all()
    return [(str(ad), str(sinif), float(dk or 0.0)) for ad, sinif, dk in satirlar]
