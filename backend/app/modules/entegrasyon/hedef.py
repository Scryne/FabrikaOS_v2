"""Webhook hedefinin ağ politikası (SSRF koruması).

Abonelik URL'ini kiracı yazar, isteği sunucu atar. Denetim olmadan ``https://10.0.0.5/`` ya da iç
ağa çözülen bir alan adı, relay'i iç servislere (MinIO, bulut metadata ucu) istek atan bir araca
çevirirdi; yanıtın ilk 500 karakteri de teslimat listesinde geri okunuyor.

Karar **bağlanılan IP** üzerinden verilir: ad çözülür, adreslerin hepsi denetlenir ve bağlantı
denetlenen adrese kurulur (denetimden sonra adı başka IP'ye çeviren DNS yanıtı işe yaramaz).
Fabrika içi alıcı (ör. yerel ERP) gerekiyorsa işletmeci ``WEBHOOK_OZEL_AG=true`` ile açar.
"""

from __future__ import annotations

import asyncio
import ipaddress
import socket

import httpx

from app.core.config import get_settings


def adres_serbest_mi(ip: str) -> bool:
    ayar = get_settings()
    adres = ipaddress.ip_address(ip.split("%", 1)[0])
    if isinstance(adres, ipaddress.IPv6Address) and adres.ipv4_mapped is not None:
        adres = adres.ipv4_mapped
    if adres.is_global and not adres.is_multicast:
        return True
    if adres.is_loopback:
        return not ayar.is_prod
    # Link-local (169.254.0.0/16) bulut metadata ucudur: özel ağ izniyle de açılmaz.
    return ayar.webhook_ozel_ag and adres.is_private and not adres.is_link_local


class HedefDenetimliTasima(httpx.AsyncBaseTransport):
    """Adı çözer, IP'yi denetler, isteği o IP'ye (özgün Host ve SNI ile) iletir."""

    def __init__(self, ic: httpx.AsyncBaseTransport | None = None) -> None:
        self._ic = ic or httpx.AsyncHTTPTransport()

    async def handle_async_request(self, request: httpx.Request) -> httpx.Response:
        host = request.url.host
        port = request.url.port or (443 if request.url.scheme == "https" else 80)
        try:
            bilgiler = await asyncio.get_running_loop().getaddrinfo(
                host, port, type=socket.SOCK_STREAM
            )
        except OSError as exc:
            raise httpx.ConnectError(f"ad çözülemedi: {host}", request=request) from exc
        adresler = list(dict.fromkeys(str(b[4][0]) for b in bilgiler))
        if not adresler or not all(adres_serbest_mi(a) for a in adresler):
            raise httpx.ConnectError(f"hedef adrese izin yok: {host}", request=request)
        uzantilar = {**request.extensions, "sni_hostname": host}
        hata: httpx.ConnectError | httpx.ConnectTimeout | None = None
        for adres in adresler:
            try:
                return await self._ic.handle_async_request(
                    httpx.Request(
                        request.method,
                        request.url.copy_with(host=adres),
                        headers=request.headers,  # Host başlığı özgün adı taşır
                        stream=request.stream,
                        extensions=uzantilar,
                    )
                )
            except (httpx.ConnectError, httpx.ConnectTimeout) as exc:
                hata = exc
        assert hata is not None
        raise hata

    async def aclose(self) -> None:
        await self._ic.aclose()
