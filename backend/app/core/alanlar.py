"""İstek gövdesi ve sorgu parametreleri için ortak alan türleri.

Sınırlar veritabanı sütunlarıyla aynıdır: daha uzun değer PostgreSQL'de ya sessizce yuvarlanır
(``Numeric(18, 3)`` fazladan ondalığı atar) ya da 500 üretir. Burada açık bir 422 olur.
"""

from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from typing import Annotated

from pydantic import AfterValidator, Field

from app.core.zaman import is_saat_dilimi


def _yerel_zamana_bagla(deger: datetime) -> datetime:
    """Saat dilimi taşımayan anı fabrikanın yerel saati sayar.

    Dilimsiz değer olduğu gibi geçince sürücü onu sunucunun kendi saatiyle yorumluyordu (UTC
    kapta 3 saat kayma) ve dilimli bir değerle karşılaştırıldığında istek 500 ile düşüyordu.
    """
    return deger.replace(tzinfo=is_saat_dilimi()) if deger.tzinfo is None else deger


Zaman = Annotated[datetime, AfterValidator(_yerel_zamana_bagla)]
"""Bir an (tarih + saat); dilimsiz gelirse yerel saat kabul edilir."""

Sayi = Annotated[float, Field(allow_inf_nan=False)]
"""Sonlu ondalık sayı. JSON ayrıştırıcı ``Infinity``/``1e999`` kabul eder; saklanırsa sonraki
okumalarda yanıt JSON'a çevrilemez ve liste ucu 500 verir."""

Miktar = Annotated[Decimal, Field(max_digits=18, decimal_places=3)]
"""Stok/üretim miktarı: ``Numeric(18, 3)``."""

Para = Annotated[Decimal, Field(max_digits=18, decimal_places=2)]
"""Tutar ya da birim fiyat: ``Numeric(18, 2)``."""
