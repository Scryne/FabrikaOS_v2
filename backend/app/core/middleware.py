"""İstek bağlamı middleware'i (saf ASGI).

- Her isteğe bir `request_id` atar (gelen `X-Request-Id` varsa korur) ve yanıta ekler.
- Tenant slug'ını (subdomain veya `X-Tenant`) yalnızca LOGLAMA bağlamına yazar.

NOT: Tenant'ın geçerliliği/aboneliği ve cross-tenant koruması S2'de `tenant_cozumle`
dependency'sinde DOĞRULANIR. Buradaki yakalama yalnızca log korelasyonu içindir.

Saf ASGI middleware kullanılır; böylece contextvar değerleri endpoint task'ına
güvenilir biçimde aktarılır (BaseHTTPMiddleware'in task-sınırı tuzağı yaşanmaz).
"""

from __future__ import annotations

import json
import logging
import re
import uuid
from collections.abc import Awaitable, Callable, MutableMapping
from typing import Any

from app.core.context import (
    cozulmus_tenant_ctx,
    istemci_ip_ctx,
    request_id_ctx,
    tenant_slug_ctx,
)
from app.core.hata_izleme import hata_bildir
from app.core.izleme import span_baglami_yaz

Scope = MutableMapping[str, Any]
Message = MutableMapping[str, Any]
Receive = Callable[[], Awaitable[Message]]
Send = Callable[[Message], Awaitable[None]]
ASGIApp = Callable[[Scope, Receive, Send], Awaitable[None]]


def _tenant_slug(headers: dict[str, str]) -> str:
    x_tenant = headers.get("x-tenant")
    if x_tenant:
        return x_tenant.strip().lower()
    host = headers.get("host", "").split(":")[0]
    parcalar = host.split(".")
    # ornek: fabrika-a.fabrikaos.localhost -> "fabrika-a"
    if len(parcalar) >= 3:
        return parcalar[0].lower()
    return "-"


_REQUEST_ID = re.compile(r"[A-Za-z0-9._:/+=-]{1,64}")


class RequestContextMiddleware:
    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        headers = {
            k.decode("latin1").lower(): v.decode("latin1") for k, v in scope.get("headers", [])
        }
        request_id = headers.get("x-request-id") or ""
        # Sütun ve günlük alanı 64 karakterdir; uzun ya da biçimsiz kimlik yazma isteğini 500 ile
        # düşürüyordu. Tanınmayan biçimde yenisi üretilir.
        if not _REQUEST_ID.fullmatch(request_id):
            request_id = uuid.uuid4().hex

        request_id_ctx.set(request_id)
        slug = _tenant_slug(headers)
        tenant_slug_ctx.set(slug)
        span_baglami_yaz(slug, request_id)  # S19: OTel sunucu span'i (kapalıysa no-op)
        # Doğrulanmış tenant her istekte sıfırdan kurulur (tenant_cozumle set eder).
        cozulmus_tenant_ctx.set(None)
        # ASGI ``client`` = (host, port) | None. Proxy başlığı çözümlemesi ASGI sunucusuna
        # (uvicorn --proxy-headers) bırakılır; burada doğrudan eş IP'si yakalanır.
        istemci = scope.get("client")
        istemci_ip_ctx.set(istemci[0] if istemci else None)

        async def send_wrapper(message: Message) -> None:
            if message["type"] == "http.response.start":
                yeni = list(message.get("headers", []))
                yeni.append((b"x-request-id", request_id.encode("latin1")))
                # İndirilen belge tarayıcıda başka türe (HTML/JS) yorumlanmasın.
                yeni.append((b"x-content-type-options", b"nosniff"))
                message["headers"] = yeni
            await send(message)

        await self.app(scope, receive, send_wrapper)


_hata_logger = logging.getLogger("app.exceptions")

_SUNUCU_HATASI = json.dumps(
    {"success": False, "message": "Sunucu hatası", "hata_kodu": "SUNUCU", "detaylar": []}
).encode()


class BeklenmeyenHataMiddleware:
    """Yakalanmamış istisnayı zincirin İÇİNDE standart 500 zarfına çevirir (saf ASGI).

    Starlette ``Exception`` yakalayıcısını en dıştaki ``ServerErrorMiddleware``'de koşturur:
    yanıt CORS ve istek-bağlamı katmanlarının DIŞINDA üretilir. Tarayıcı bu yüzden gerçek
    500 yerine "CORS engelledi" görür, yanıtta ``x-request-id`` de olmaz, istisna ayrıca
    yeniden fırlatılıp ikinci kez loglanır. Bu middleware en içe eklenir; ürettiği yanıt
    dıştaki CORS ve ``RequestContextMiddleware``'den geçer.
    """

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        basladi = False

        async def send_wrapper(message: Message) -> None:
            nonlocal basladi
            if message["type"] == "http.response.start":
                basladi = True
            await send(message)

        try:
            await self.app(scope, receive, send_wrapper)
        except Exception as exc:
            if basladi:
                raise  # yanıt yarıda kesildi; düzgün bir 500 artık gönderilemez
            _hata_logger.exception("Beklenmeyen hata: %s", exc)
            hata_bildir(exc)  # S19: Sentry (DSN yoksa no-op); bağlam etiketleri before_send'de
            await send(
                {
                    "type": "http.response.start",
                    "status": 500,
                    "headers": [
                        (b"content-type", b"application/json"),
                        (b"content-length", str(len(_SUNUCU_HATASI)).encode()),
                    ],
                }
            )
            await send({"type": "http.response.body", "body": _SUNUCU_HATASI})
