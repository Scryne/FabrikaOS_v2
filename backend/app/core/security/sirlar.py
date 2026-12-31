"""İhraç dosyalarına girmemesi gereken güvenlik sırları (KVKK kişi ihracı, kiracı ihracı).

İhraçlar tabloları ``SELECT *`` ile döker; yeni tablo kendiliğinden kapsanır, sırları da. Bu
sütunlar kişisel ya da iş verisi değil erişim aracıdır: özet, anahtar ve oturum kimliği.
"""

from __future__ import annotations

from typing import Any

SIR_SUTUNLARI = frozenset(
    {"parola_ozet", "totp_sirri", "kod_ozet", "anahtar_ozet", "gizli_anahtar", "jti"}
)


def sirsiz(satir: dict[str, Any]) -> dict[str, Any]:
    return {k: v for k, v in satir.items() if k not in SIR_SUTUNLARI}
