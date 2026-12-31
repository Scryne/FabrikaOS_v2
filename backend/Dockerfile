# FabrikaOS API imajı
# Dev imajı test araçlarını da taşır (container içi test); üretim katmanı EKSTRA="" ile kurar.
FROM python:3.15-slim AS base

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PIP_NO_CACHE_DIR=1 \
    PYTHONPATH=/code/backend

WORKDIR /code

# Proje meta + kaynak (hatchling wheel'i backend/app'ten üretir)
COPY pyproject.toml README.md ./
COPY backend/ ./backend/

ARG EKSTRA=[dev]
RUN pip install --upgrade pip && pip install ".${EKSTRA}"

# Uygulama root değildir; yalnız yazması gereken birim (yedek) compose'da ayrıca yetkilenir.
RUN useradd --system --uid 10001 --home-dir /code uygulama
USER uygulama

EXPOSE 8000

# Prod komutu; dev'de docker-compose.override.yml --reload ile değiştirir.
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
