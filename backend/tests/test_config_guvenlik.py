"""Yapılandırma güvenlik doğrulaması: üretimde güvensiz SECRET_KEY fail-fast reddedilir.

Saf birim testi (DB gerektirmez). Üretim ortamında varsayılan/zayıf secret ile açılış
engellenir; aksi hâlde JWT'ler taklit edilebilirdi.
"""

from __future__ import annotations

import pytest
from pydantic import ValidationError

from app.core.config import VARSAYILAN_MINIO_PAROLA, VARSAYILAN_SECRET, Settings


def test_prod_varsayilan_secret_reddedilir() -> None:
    with pytest.raises(ValidationError):
        Settings(app_env="prod", secret_key=VARSAYILAN_SECRET)


def test_prod_zayif_secret_reddedilir() -> None:
    # 32 karakterden kısa secret üretimde reddedilir.
    with pytest.raises(ValidationError):
        Settings(app_env="prod", secret_key="kisa-secret")


def test_prod_guclu_secret_kabul() -> None:
    ayar = Settings(app_env="prod", secret_key="g" * 48, minio_secret_key="m" * 24)
    assert ayar.is_prod is True
    assert ayar.secret_key == "g" * 48


def test_prod_ornek_dosyadaki_secret_reddedilir() -> None:
    # .env.example olduğu gibi kopyalanırsa: 32 karakterden uzun ama herkese açık bir değer.
    with pytest.raises(ValidationError):
        Settings(
            app_env="prod",
            secret_key=f"{VARSAYILAN_SECRET}-rastgele-uzun-bir-deger",
            minio_secret_key="m" * 24,
        )


def test_prod_varsayilan_depo_parolasi_reddedilir() -> None:
    with pytest.raises(ValidationError, match="MINIO_SECRET_KEY"):
        Settings(app_env="prod", secret_key="g" * 48, minio_secret_key=VARSAYILAN_MINIO_PAROLA)


def test_dev_varsayilan_secret_serbest() -> None:
    # Geliştirme/test ortamında varsayılan secret sorun değildir (fail-fast yalnız prod).
    ayar = Settings(app_env="dev", secret_key=VARSAYILAN_SECRET)
    assert ayar.is_prod is False
