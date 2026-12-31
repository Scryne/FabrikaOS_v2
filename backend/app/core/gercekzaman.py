"""Gerçek-zaman yayın katmanı — Redis pub/sub, tenant-kapsamlı kanallar.

Kanal adı ``tenant:<slug>:olaylar`` olduğundan **izolasyon yapısaldır**: bir tenant'ın
WebSocket'i yalnız kendi kanalına abone olur, başka tenant'ın olayını asla almaz (R3).

Yayın **best-effort**'tur: Redis erişilemezse istek bozulmaz — canlı UI sinyali gözden
kaçsa bile istemci periyodik/olay-tetikli refetch ile yakalar. Dayanıklı domain olayları
(webhook teslimatı) ayrıca transactional outbox'ta (``core/olaylar.py``) tutulur (ADR-0009).

Sinyal **commit'ten sonra** gider: ``yayin_ertele`` bloğu içindeki ``yayinla`` çağrıları sıraya
alınır, blok hatasız biterse gönderilir, hata olursa atılır. Commit'ten önce giden sinyal iki kusur
doğuruyordu: istemci hemen yeniden okuyup eski veriyi görüyor ve bir daha yenilemiyordu; işlem
geri alınırsa da hiç olmamış bir değişikliği duyuruyordu.
"""

from __future__ import annotations

import json
import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from contextvars import ContextVar
from typing import Any

from app.core.db.tenancy import slug_gecerli_mi
from app.core.security.redis_istemci import get_redis

logger = logging.getLogger("app.gercekzaman")


class _YayinKuyrugu:
    """Commit bekleyen sinyaller. ``acik`` kapandıktan sonra (istekten doğan arka plan görevi
    bağlamı devralmış olabilir) sıraya alınmaz, doğrudan gönderilir."""

    def __init__(self) -> None:
        self.acik = True
        self.bekleyen: list[tuple[str, dict[str, Any]]] = []


_kuyruk_ctx: ContextVar[_YayinKuyrugu | None] = ContextVar("yayin_kuyrugu", default=None)


@asynccontextmanager
async def yayin_ertele() -> AsyncIterator[None]:
    """Blok içindeki ``yayinla`` çağrılarını blok hatasız bitene kadar bekletir.

    İşlemi (transaction) **saran** en dış blok olmalıdır: ``async with yayin_ertele(), sm() as s``.
    """
    onceki = _kuyruk_ctx.get()
    kuyruk = _YayinKuyrugu()
    _kuyruk_ctx.set(kuyruk)
    try:
        yield
    except BaseException:
        kuyruk.acik = False
        _kuyruk_ctx.set(onceki)
        raise
    kuyruk.acik = False
    _kuyruk_ctx.set(onceki)
    for slug, olay in kuyruk.bekleyen:
        await yayinla(slug, olay)


def kanal_adi(slug: str) -> str:
    """``slug`` → ``tenant:<slug>:olaylar`` pub/sub kanalı. Geçersiz slug'da ``ValueError``."""
    if not slug_gecerli_mi(slug):
        raise ValueError(f"Geçersiz tenant slug: {slug!r}")
    return f"tenant:{slug}:olaylar"


async def yayinla(slug: str, olay: dict[str, Any]) -> None:
    """Olayı tenant'ın gerçek-zaman kanalına yayınlar (best-effort; isteği bozmaz).

    Açık bir ``yayin_ertele`` bloğu varsa commit sonrasına bırakılır.
    """
    kuyruk = _kuyruk_ctx.get()
    if kuyruk is not None and kuyruk.acik:
        kuyruk.bekleyen.append((slug, olay))
        return
    try:
        kanal = kanal_adi(slug)
    except ValueError:
        logger.warning("geçersiz slug ile yayın atlandı: %r", slug)
        return
    try:
        redis = get_redis()
        await redis.publish(kanal, json.dumps(olay, ensure_ascii=False))
    except Exception:  # noqa: BLE001 — yayın asla isteği düşürmez
        logger.warning("gerçek-zaman yayını başarısız (kanal=%s)", kanal, exc_info=True)
