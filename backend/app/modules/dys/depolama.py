"""DYS nesne depolama soyutlaması (pluggable).

``NesneDepo`` protokolü içerik yüklemeyi/indirmeyi soyutlar. İki uygulama:

- ``MinioNesneDepo`` — MinIO/S3 (``minio`` SDK). Dev + üretim; ``.env`` ``MINIO_*``.
- ``BellekNesneDepo`` — bellek-içi sözlük; testler için (altyapısız).

**Tenant izolasyonu** anahtar önekiyle sağlanır: çağıran katman anahtarı
``tenant_<slug>/belge/...`` biçiminde üretir; bir bucket paylaşılsa bile tenant'lar önekle
ayrışır (bkz. ``belge_nesne_anahtari``). SDK çağrıları senkrondur; async uçlar
``asyncio.to_thread`` ile sarar (provizyon deseni).

Fabrika (``nesne_depo_al``) ayarlardan bir singleton kurar; ``nesne_depo_ayarla`` testlerde
sahte depoyu enjekte eder (``redis_ayarla`` deseni).
"""

from __future__ import annotations

import asyncio
import io
import logging
from typing import Protocol, runtime_checkable

import urllib3
from minio.error import S3Error
from sqlalchemy.exc import SQLAlchemyError

from app.core.config import get_settings
from app.core.exceptions import HizmetKullanilamaz, KaynakBulunamadi

logger = logging.getLogger("app.dys.depolama")


@runtime_checkable
class NesneDepo(Protocol):
    """Nesne depolama arabirimi (yükle/indir/sil/var-mı)."""

    def yukle(self, anahtar: str, veri: bytes, icerik_tipi: str) -> None: ...

    def indir(self, anahtar: str) -> bytes: ...

    def sil(self, anahtar: str) -> None: ...

    def var_mi(self, anahtar: str) -> bool: ...


def arka_plan_hatasi(hata: Exception) -> str:
    """Arka plan üretiminde (rapor, ihraç) kayda yazılıp kullanıcıya gösterilecek metin.

    Altyapı istisnasının ham metni (iç sunucu adı, SQL ve parametreleri) gösterilmez; ayrıntı
    sunucu günlüğündedir. Kodun kendi yazdığı mesajlar olduğu gibi kalır.
    """
    if isinstance(hata, urllib3.exceptions.HTTPError | S3Error | OSError):
        return "Dosya deposuna ulaşılamadı; birazdan yeniden deneyin."
    if isinstance(hata, SQLAlchemyError):
        return "Veri okunurken beklenmedik bir hata oluştu; ayrıntı sunucu günlüğünde."
    return str(hata)[:1000]


async def nesne_oku(anahtar: str, ad: str) -> bytes:
    """Nesneyi okur; dosya yoksa 404, depoya ulaşılamıyorsa 503 (ikisi de 500 değil)."""
    try:
        return await asyncio.to_thread(nesne_depo_al().indir, anahtar)
    except KeyError as exc:
        logger.warning("nesne depoda yok: %s", anahtar)
        raise KaynakBulunamadi(f"{ad} dosyası depoda bulunamadı") from exc
    except Exception as exc:  # noqa: BLE001 — bağlantı, kimlik, zaman aşımı: hepsi "şu an yok"
        logger.warning("nesne deposu okunamadı: %s", exc)
        raise HizmetKullanilamaz(
            "Dosya deposuna şu an ulaşılamıyor; birazdan yeniden deneyin"
        ) from exc


def belge_nesne_anahtari(slug: str, belge_id: int, surum_no: int, dosya_adi: str) -> str:
    """Tenant-izole nesne anahtarı: ``tenant_<slug>/belge/<id>/<surum>/<dosya>``."""
    return f"tenant_{slug}/belge/{belge_id}/{surum_no}/{dosya_adi}"


class BellekNesneDepo:
    """Bellek-içi (test/dev) nesne deposu — süreç ömrü boyunca kalıcı."""

    def __init__(self) -> None:
        self._veri: dict[str, bytes] = {}

    def yukle(self, anahtar: str, veri: bytes, icerik_tipi: str) -> None:
        self._veri[anahtar] = bytes(veri)

    def indir(self, anahtar: str) -> bytes:
        if anahtar not in self._veri:
            raise KeyError(anahtar)
        return self._veri[anahtar]

    def sil(self, anahtar: str) -> None:
        self._veri.pop(anahtar, None)

    def var_mi(self, anahtar: str) -> bool:
        return anahtar in self._veri


class MinioNesneDepo:
    """MinIO/S3 uyumlu nesne deposu (``minio`` SDK; ilk kullanımda bucket'ı oluşturur)."""

    def __init__(
        self, *, endpoint: str, access_key: str, secret_key: str, secure: bool, bucket: str
    ) -> None:
        import urllib3  # minio'nun kendi bağımlılığı
        from minio import Minio  # lazy import: dep yalnız gerçek depo kullanılırsa gerekir

        self._bucket = bucket
        # SDK varsayılanı 5 dk zaman aşımı + 5 yeniden deneme: depo kapalıyken bir yükleme isteği
        # yarım dakikaya yakın asılı kalıyordu (S28 sertleştirme taraması). Kısa bağlantı süresi ve
        # iki deneme ile kesinti hızla 503'e döner; okuma süresi büyük dosyalar için geniş kalır.
        http = urllib3.PoolManager(
            timeout=urllib3.Timeout(connect=3, read=60),
            # connect=1: ad çözümü/bağlantı reddi tekrarlandıkça süre katlanır (ölçüldü: 3 deneme
            # × 7 sn DNS = 21 sn); 5xx'te iki deneme kalır.
            retries=urllib3.Retry(
                total=2, connect=1, backoff_factor=0.2, status_forcelist=[500, 502, 503, 504]
            ),
            maxsize=10,
        )
        self._istemci = Minio(
            endpoint,
            access_key=access_key,
            secret_key=secret_key,
            secure=secure,
            http_client=http,
        )
        self._bucket_hazir = False

    def _bucket_sagla(self) -> None:
        if not self._bucket_hazir:
            if not self._istemci.bucket_exists(self._bucket):
                self._istemci.make_bucket(self._bucket)
            self._bucket_hazir = True

    def yukle(self, anahtar: str, veri: bytes, icerik_tipi: str) -> None:
        self._bucket_sagla()
        self._istemci.put_object(
            self._bucket,
            anahtar,
            io.BytesIO(veri),
            length=len(veri),
            content_type=icerik_tipi or "application/octet-stream",
        )

    def indir(self, anahtar: str) -> bytes:
        self._bucket_sagla()
        try:
            yanit = self._istemci.get_object(self._bucket, anahtar)
        except S3Error as exc:
            # Sözleşme BellekNesneDepo ile aynı: olmayan anahtar KeyError'dur (çağıran
            # "nesne yok"u depo türünden bağımsız yakalar).
            if exc.code == "NoSuchKey":
                raise KeyError(anahtar) from exc
            raise
        try:
            return yanit.read()
        finally:
            yanit.close()
            yanit.release_conn()

    def sil(self, anahtar: str) -> None:
        self._bucket_sagla()
        self._istemci.remove_object(self._bucket, anahtar)

    def var_mi(self, anahtar: str) -> bool:
        from minio.error import S3Error

        self._bucket_sagla()
        try:
            self._istemci.stat_object(self._bucket, anahtar)
            return True
        except S3Error:
            return False


_depo: NesneDepo | None = None


def nesne_depo_ayarla(depo: NesneDepo | None) -> None:
    """Aktif nesne deposunu enjekte eder (testlerde sahte depo için)."""
    global _depo
    _depo = depo


def nesne_depo_al() -> NesneDepo:
    """Aktif nesne deposunu döndürür (yoksa ayarlardan MinIO deposunu kurar)."""
    global _depo
    if _depo is None:
        ayar = get_settings()
        _depo = MinioNesneDepo(
            endpoint=ayar.minio_endpoint,
            access_key=ayar.minio_access_key,
            secret_key=ayar.minio_secret_key,
            secure=ayar.minio_secure,
            bucket=ayar.minio_bucket,
        )
        logger.info("MinIO nesne deposu kuruldu (endpoint=%s)", ayar.minio_endpoint)
    return _depo
