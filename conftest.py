"""Bütün testler için ortak ortam yalıtımı (backend/tests ve edge/tests'ten önce yüklenir).

Testler geliştiricinin ``.env`` dosyasını okumaz: repo kökünden koşulduğunda oradaki SMTP, Sentry,
MinIO ya da veritabanı adresi teste sızar, test gerçek bir servise bağlanabilir ve sonuç CI'dan
(dosyasız) ayrışırdı. ``app.main`` ayarları import anında okuduğu için yalıtım ondan önce, bu
dosyada yapılır. Dışarı ileti gönderebilen kanallar kabuk ortam değişkeniyle de açılmaz.
"""

from __future__ import annotations

import os

from app.core.config import Settings, get_settings
from edge.ayar import EdgeAyar

Settings.model_config["env_file"] = None
EdgeAyar.model_config["env_file"] = None
for _ad in ("SMTP_HOST", "SENTRY_DSN", "OTEL_ENDPOINT"):
    os.environ.pop(_ad, None)
get_settings.cache_clear()
