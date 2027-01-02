"""Uygulama yapılandırması (Pydantic Settings).

Ortam değişkenlerinden veya `.env` dosyasından okur. `get_settings()` önbelleklidir.
"""

from __future__ import annotations

from functools import lru_cache

from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

# Üretimde MUTLAKA override edilmesi gereken güvensiz varsayılan secret.
VARSAYILAN_SECRET = "degistir-bu-degeri-uretimde"
VARSAYILAN_MINIO_PAROLA = "fabrikaos-minio-parola"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )
    # Takvim günü gerektiren iş kuralları için yerel gün (core.zaman.is_gunu).
    is_saat_dilimi: str = "Europe/Istanbul"

    # --- Uygulama ---
    app_env: str = "dev"  # dev | staging | prod
    app_name: str = "FabrikaOS"
    debug: bool = False
    api_v1_prefix: str = "/api/v1"
    log_level: str = "INFO"

    # Üretimde MUTLAKA override edilir (bkz. _guvenlik_dogrula).
    secret_key: str = VARSAYILAN_SECRET
    # Alan şifrelemesi (S28, TOTP sırrı): virgülle ayrılmış Fernet anahtarları, ilki yazım için.
    # Boşsa secret_key'den türetilir (app/core/security/sifreleme.py).
    veri_sifreleme_anahtarlari: str = ""

    cors_origins: list[str] = Field(default_factory=list)

    # --- Veri/cache ---
    database_url: str = "postgresql+asyncpg://fabrikaos:fabrikaos@db:5432/fabrikaos"
    redis_url: str = "redis://redis:6379/0"

    # --- Saha / MQTT (S8) ---
    mqtt_host: str = "mqtt"
    mqtt_port: int = 1883
    mqtt_kullanici: str = ""  # boş = anonim (yalnız dev broker'ı kabul eder)
    mqtt_parola: str = ""
    mqtt_tls: bool = False

    # --- Nesne depolama / MinIO (S12 DYS) ---
    minio_endpoint: str = "minio:9000"
    minio_access_key: str = "fabrikaos"
    minio_secret_key: str = VARSAYILAN_MINIO_PAROLA
    minio_secure: bool = False
    minio_bucket: str = "fabrikaos"

    # --- Kimlik / JWT (S2) ---
    jwt_algoritma: str = "HS256"
    access_token_dakika: int = 15  # kısa ömürlü access token
    refresh_token_gun: int = 7  # rotasyonlu refresh token

    # --- Rate limit (S2) ---
    rate_limit_istek: int = 100  # pencere başına izinli istek
    rate_limit_pencere_sn: int = 60  # pencere süresi (saniye)

    # --- Bildirim e-posta kanalı / SMTP (S-VB) ---
    # smtp_host boş = e-posta kanalı kapalı (dev/test varsayılanı; uygulama-içi otoritedir).
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_kullanici: str = ""
    smtp_parola: str = ""
    smtp_gonderen: str = "bildirim@fabrikaos.test"
    # Arayüzün dış adresi (ör. https://fabrikaos.ornek.com). E-postadaki parola bağlantısı bununla
    # kurulur: istek başlığındaki adrese güvenilmez (Host başlığıyla bağlantı çalınabilirdi).
    arayuz_adresi: str = ""

    # --- Webhook (S18) ---
    # Özel ağdaki (10/8, 172.16/12, 192.168/16) alıcılara teslimat; varsayılan kapalı (SSRF).
    webhook_ozel_ag: bool = False

    # --- Gözlemlenebilirlik (S19, ADR-0040) ---
    # Boş DSN = Sentry kapalı (dev/test varsayılanı). Ortam boşsa app_env kullanılır.
    sentry_dsn: str = ""
    sentry_ortam: str = ""
    sentry_iz_orani: float = 0.0  # Sentry performans izi örnekleme oranı (0 = kapalı)
    # /metrics: boş = açık (iç ağ / Traefik dışı); doluysa ``Authorization: Bearer <token>``.
    metrik_token: str = ""
    # OTLP/HTTP toplayıcı kökü (ör. http://otel-collector:4318); boş = dağıtık izleme kapalı.
    otel_endpoint: str = ""
    otel_servis_adi: str = "fabrikaos-api"
    # İşçi süreçlerinin (ingestion, bildirim, webhook relay) /metrics portu; 0 = kapalı.
    isci_metrik_portu: int = 0

    @property
    def is_prod(self) -> bool:
        return self.app_env == "prod"

    @model_validator(mode="after")
    def _guvenlik_dogrula(self) -> Settings:
        """Üretimde güvensiz secret ile başlamayı engeller (fail-fast).

        ``app_env=prod`` iken ``secret_key`` varsayılan/zayıf (≥32 karakter değil) ise
        açılış reddedilir — aksi hâlde JWT'ler taklit edilebilirdi. Nesne deposunun depoda
        yazılı varsayılan parolası da aynı nedenle reddedilir (bütün belgeler açılırdı).
        """
        if self.is_prod and (
            self.secret_key.startswith(VARSAYILAN_SECRET) or len(self.secret_key) < 32
        ):
            raise ValueError(
                "Üretim ortamında SECRET_KEY override edilmeli: varsayılan/zayıf değer "
                "reddedildi (en az 32 karakterlik güçlü bir secret verin)."
            )
        if self.is_prod and self.minio_secret_key == VARSAYILAN_MINIO_PAROLA:
            raise ValueError(
                "Üretim ortamında MINIO_SECRET_KEY override edilmeli: varsayılan parola reddedildi."
            )
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()
