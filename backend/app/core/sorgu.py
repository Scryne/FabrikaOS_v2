"""Liste sorguları için güvenli sıralama yardımcısı.

Sıralama kolonu adı **beyaz-listeden** çözülür; istemciden gelen ham metin asla
ORDER BY'a doğrudan girmez (SQL enjeksiyonu / geçersiz kolon koruması). Tanımsız
kolon veya yön sessizce varsayılana düşer (hata fırlatmaz) — liste uçları sağlamdır.
"""

from __future__ import annotations

from typing import Any

from sqlalchemy import ColumnElement, Select, func

_TR_KAYNAK, _TR_HEDEF = "İIı", "iii"


def sade_metin(metin: str) -> str:
    """Karşılaştırma için: küçük harf, İ/I/ı → i (``str.casefold`` "İ"yi iki karaktere böler)."""
    return metin.translate(str.maketrans(_TR_KAYNAK, _TR_HEDEF)).lower()


def sade_kolon(kolon: Any) -> ColumnElement[str]:
    """``sade_metin``'in SQL karşılığı."""
    return func.lower(func.translate(kolon, _TR_KAYNAK, _TR_HEDEF))


def icerir(kolon: Any, arama: str) -> ColumnElement[bool]:
    """Metin içinde geçer mi: Türkçe i/ı ve harf boyu duyarsız; joker karakterler düz metindir.

    ``ILIKE`` iki yerde yanıltıyordu: ``%`` ve ``_`` joker sayıldığından "50_A" araması "50XA"yı
    da getiriyor, "istanbul" yazan "İstanbul"u bulamıyordu (PostgreSQL İ'yi i'ye çevirmez).
    """
    return sade_kolon(kolon).contains(sade_metin(arama), autoescape=True)


def siralama_uygula[S: Select[*tuple[Any, ...]]](
    sorgu: S,
    *,
    siralama: str | None,
    yon: str | None,
    izinli: dict[str, Any],
    varsayilan: Any,
    varsayilan_yon: str = "asc",
) -> S:
    """``sorgu``ya ``ORDER BY`` ekler.

    ``izinli`` = {istemci kolon adı -> SQLAlchemy kolonu}. ``siralama`` bu sözlükte
    yoksa ``varsayilan`` kolonu kullanılır. ``yon`` 'desc' (büyük/küçük harf duyarsız)
    ise azalan, aksi hâlde artan sıralanır.
    """
    kolon = izinli.get(siralama or "", varsayilan)
    artan = (yon or varsayilan_yon).lower() != "desc"
    return sorgu.order_by(kolon.asc() if artan else kolon.desc())
