"""Enerji veri erişimi (repository) — ham liste + continuous aggregate trend sorgusu.

Trend, ``enerji_tuketim_saatlik`` CAGG'inden okur. Real-time aggregation açık
(``materialized_only = false``) → materialize edilmemiş son veri de dahil olur.
``aralik`` beyaz-liste (``saat``/``gun``) → SQL enjeksiyonu yok; ``gun`` CAGG üstünde
``time_bucket('1 day', kova)`` ile toplulaştırır.
"""

from __future__ import annotations

from collections.abc import Iterable, Sequence
from datetime import datetime
from decimal import Decimal
from typing import Any

from sqlalchemy import TIMESTAMP, BigInteger, String, bindparam, func, select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.sorgu import siralama_uygula
from app.modules.enerji.models import EnerjiTuketim
from app.modules.esg.hesap import birim_normalle
from app.modules.uretim.models import Makine

_OLCUM_SIRALAMA = {
    "id": EnerjiTuketim.id,
    "zaman": EnerjiTuketim.zaman,
    "tuketim": EnerjiTuketim.tuketim,
    "enerji_turu": EnerjiTuketim.enerji_turu,
}


async def olcum_listele(
    db: AsyncSession,
    *,
    sayfa: int,
    adet: int,
    makine_id: int | None = None,
    enerji_turu: str | None = None,
    baslangic: datetime | None = None,
    bitis: datetime | None = None,
    siralama: str | None = None,
    yon: str | None = None,
) -> tuple[Sequence[EnerjiTuketim], int]:
    filtreler: list[Any] = []
    if makine_id is not None:
        filtreler.append(EnerjiTuketim.makine_id == makine_id)
    if enerji_turu is not None:
        filtreler.append(EnerjiTuketim.enerji_turu == enerji_turu)
    if baslangic is not None:
        filtreler.append(EnerjiTuketim.zaman >= baslangic)
    if bitis is not None:
        filtreler.append(EnerjiTuketim.zaman < bitis)

    kosul = select(EnerjiTuketim)
    sayim = select(func.count()).select_from(EnerjiTuketim)
    for f in filtreler:
        kosul = kosul.where(f)
        sayim = sayim.where(f)
    toplam = await db.scalar(sayim) or 0
    kosul = siralama_uygula(
        kosul,
        siralama=siralama,
        yon=yon,
        izinli=_OLCUM_SIRALAMA,
        varsayilan=EnerjiTuketim.zaman,
        varsayilan_yon="desc",
    )
    sonuc = await db.execute(kosul.offset((sayfa - 1) * adet).limit(adet))
    return sonuc.scalars().all(), int(toplam)


async def trend(
    db: AsyncSession,
    *,
    makine_id: int | None = None,
    enerji_turu: str | None = None,
    baslangic: datetime | None = None,
    bitis: datetime | None = None,
    aralik: str = "saat",
) -> list[dict[str, Any]]:
    """Tür + birim başına ayrı seri: kWh ile m³ ya da kWh ile MWh tek sayıda toplanmaz.

    Saatlik özette birim yok. Süzgeçteki ölçümler türü başına tek birimle girilmişse özetten
    okunur; karışıksa ham tablodan, bilinen birimler (MWh → kWh) çevrilerek toplanır.
    """
    birimler = await _tur_birimleri(
        db, makine_id=makine_id, enerji_turu=enerji_turu, baslangic=baslangic, bitis=bitis
    )
    tek_birim = {t: next(iter(b)) for t, b in birimler.items() if len(b) == 1}
    karisik = len(tek_birim) != len(birimler)
    kaynak = "enerji_tuketim_saatlik"
    # aralik beyaz-liste (server-side) → f-string güvenli.
    zaman_ifade = "time_bucket(INTERVAL '1 day', kova, :dilim)" if aralik == "gun" else "kova"
    birim_ifade = "''"
    if karisik:
        birim_ifade = "birim"
        kaynak = """(
            SELECT time_bucket(INTERVAL '1 hour', zaman) AS kova, makine_id, enerji_turu, birim,
                   sum(tuketim) AS toplam_tuketim, count(*) AS olcum_adedi
            FROM enerji_tuketim GROUP BY 1, 2, 3, 4
        ) ham"""
    # asyncpg, NULL parametre için tür çıkarımı yapamaz → bindparam ile explicit tür belirt.
    sql = text(
        f"""
        SELECT {zaman_ifade} AS zaman,
               enerji_turu, {birim_ifade} AS birim,
               sum(toplam_tuketim) AS toplam,
               sum(olcum_adedi) AS adet
        FROM {kaynak}
        WHERE (:makine_id IS NULL OR makine_id = :makine_id)
          AND (:enerji_turu IS NULL OR enerji_turu = :enerji_turu)
          AND (:baslangic IS NULL OR kova >= :baslangic)
          AND (:bitis IS NULL OR kova < :bitis)
        GROUP BY 1, 2, 3
        ORDER BY 1, 2, 3
        """
    ).bindparams(
        *([bindparam("dilim", get_settings().is_saat_dilimi)] if aralik == "gun" else []),
        bindparam("makine_id", type_=BigInteger()),
        bindparam("enerji_turu", type_=String()),
        bindparam("baslangic", type_=TIMESTAMP(timezone=True)),
        bindparam("bitis", type_=TIMESTAMP(timezone=True)),
    )
    sonuc = await db.execute(
        sql,
        {
            "makine_id": makine_id,
            "enerji_turu": enerji_turu,
            "baslangic": baslangic,
            "bitis": bitis,
        },
    )
    noktalar: dict[tuple[datetime, str, str], dict[str, Any]] = {}
    for r in sonuc:
        miktar = Decimal(r.toplam or 0)
        birim = tek_birim.get(r.enerji_turu, "") if not karisik else r.birim
        if karisik:
            birim, miktar = birim_normalle(birim, miktar)
        n = noktalar.setdefault(
            (r.zaman, r.enerji_turu, birim),
            {
                "zaman": r.zaman,
                "toplam": 0.0,
                "adet": 0,
                "enerji_turu": r.enerji_turu,
                "birim": birim,
            },
        )
        n["toplam"] += float(miktar)
        n["adet"] += int(r.adet or 0)
    return list(noktalar.values())


async def _tur_birimleri(
    db: AsyncSession,
    *,
    makine_id: int | None,
    enerji_turu: str | None,
    baslangic: datetime | None,
    bitis: datetime | None,
) -> dict[str, set[str]]:
    sorgu = select(EnerjiTuketim.enerji_turu, EnerjiTuketim.birim).distinct()
    if makine_id is not None:
        sorgu = sorgu.where(EnerjiTuketim.makine_id == makine_id)
    if enerji_turu is not None:
        sorgu = sorgu.where(EnerjiTuketim.enerji_turu == enerji_turu)
    if baslangic is not None:
        sorgu = sorgu.where(EnerjiTuketim.zaman >= baslangic)
    if bitis is not None:
        sorgu = sorgu.where(EnerjiTuketim.zaman < bitis)
    sonuc: dict[str, set[str]] = {}
    for tur, birim in (await db.execute(sorgu)).all():
        sonuc.setdefault(tur, set()).add(birim)
    return sonuc


async def makine_kod_haritasi(db: AsyncSession, kimlikler: Iterable[int]) -> dict[int, str]:
    """makine id -> kod — liste başına TEK sorgu (satır başına sorgu yok, N+1 yok)."""
    idler = set(kimlikler)
    if not idler:
        return {}
    sonuc = await db.execute(select(Makine.id, Makine.kod).where(Makine.id.in_(idler)))
    return {int(mid): str(kod) for mid, kod in sonuc.all()}
