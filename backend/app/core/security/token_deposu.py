"""Refresh token iptal listesi (denylist) — Redis.

Rotasyon/çıkışta refresh ``jti`` iptal listesine eklenir; süresi token'ın kalan ömrü
kadardır. Bir refresh token kullanılmadan önce iptalli olup olmadığı kontrol edilir.
"""

from __future__ import annotations

from app.core.exceptions import HizmetKullanilamaz
from app.core.security.redis_istemci import get_redis

_ONEK = "iptal:refresh:"


async def refresh_iptal_et(jti: str, ttl_sn: int) -> None:
    """``jti``'yi iptal listesine ekler (TTL = kalan ömür, en az 1 sn)."""
    await get_redis().set(_ONEK + jti, "1", ex=max(ttl_sn, 1))


async def tek_kullanim_al(jti: str, ttl_sn: int) -> bool:
    """Tek kullanımlık ``jti``'yi atomik olarak sahiplenir; ilk çağrıda ``True``.

    "İptalli mi?" sorup sonra iptal etmek iki komuttu: aynı refresh/2FA token'ı aynı anda iki kez
    gönderilince ikisi de denetimi geçiyor, tek token'dan iki oturum doğuyordu. ``SET NX`` bunu tek
    komuta indirir. Redis yoksa kabul edilmez (503), gerekçe ``refresh_iptalli_mi`` ile aynıdır.
    """
    try:
        return bool(await get_redis().set(_ONEK + jti, "1", ex=max(ttl_sn, 1), nx=True))
    except Exception as exc:  # noqa: BLE001
        raise HizmetKullanilamaz(
            "Oturum doğrulama geçici olarak kullanılamıyor; birazdan yeniden deneyin"
        ) from exc


async def refresh_iptalli_mi(jti: str) -> bool:
    """``jti`` iptal listesinde mi?

    Redis yoksa iptal durumu bilinemez: tek kullanımlık refresh'i kabul etmek replay'e kapı açar,
    bu yüzden yenileme reddedilir — ama 500 değil 503 (geçici; erişim token'ı süresince oturum
    sürer, Redis dönünce yenileme yeniden çalışır). S28 / ADR-0047.
    """
    try:
        return bool(await get_redis().exists(_ONEK + jti))
    except Exception as exc:  # noqa: BLE001
        raise HizmetKullanilamaz(
            "Oturum yenileme geçici olarak kullanılamıyor; birazdan yeniden deneyin"
        ) from exc
