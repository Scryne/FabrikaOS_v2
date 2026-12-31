"""PATCH gövdesini modele uygulama (tek kural, bütün modüller)."""

from __future__ import annotations

from collections.abc import Iterable
from typing import Any

from pydantic import BaseModel
from sqlalchemy import inspect


def alanlari_uygula(nesne: Any, govde: BaseModel, alanlar: Iterable[str] | None = None) -> None:
    """Gövdede **gönderilen** alanları yazar; ``null`` yalnız boş bırakılabilen sütunu temizler.

    Eskiden her ``null`` atlanıyordu: "termin tarihini sil", "sorumluyu kaldır" istekleri
    "güncellendi" yanıtı alıyor, değer olduğu gibi kalıyordu. Zorunlu sütuna gelen ``null``
    eskisi gibi "değiştirme" sayılır.
    """
    sutunlar = inspect(type(nesne)).columns
    for alan, deger in govde.model_dump(exclude_unset=True, include=_kume(alanlar)).items():
        if deger is not None or (alan in sutunlar and sutunlar[alan].nullable):
            setattr(nesne, alan, deger)


def _kume(alanlar: Iterable[str] | None) -> set[str] | None:
    return None if alanlar is None else set(alanlar)
