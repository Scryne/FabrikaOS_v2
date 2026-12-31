"""Enerji modülü Pydantic DTO'ları.

İstek tüketimi ``Decimal`` (`gt=0`); cevap tüketimi ``float``. Trend noktası CAGG toplamı.
"""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, Field

from app.core.alanlar import Miktar, Zaman


class EnerjiOlcumOlusturDTO(BaseModel):
    makine_id: int | None = None
    enerji_turu: str = Field(min_length=1, max_length=20)
    tuketim: Miktar = Field(gt=0)
    birim: str = Field(min_length=1, max_length=20)
    zaman: Zaman | None = None


class EnerjiOlcumCevapDTO(BaseModel):
    id: int
    makine_id: int | None = None
    # Okunur makine kodu (ör. LAZER-1); ölçüm makineye bağlı değilse ya da makine silinmişse None.
    makine_kod: str | None = None
    enerji_turu: str
    tuketim: float
    birim: str
    zaman: datetime


class EnerjiTrendNoktaDTO(BaseModel):
    zaman: datetime
    toplam: float
    adet: int
    enerji_turu: str
    birim: str


class EnerjiOzetDTO(BaseModel):
    """Enerji KPI özeti (OzetSerit) — salt-okunur toplulaştırma."""

    toplam_kayit: int
    bugun_kayit: int
    tur_sayisi: int
    izlenen_makine: int
