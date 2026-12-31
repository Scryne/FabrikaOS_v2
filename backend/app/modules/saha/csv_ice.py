"""CSV → OlcumPaketi ayrıştırma. Başlık satırı zorunlu; kolon adları OlcumPaketi alanları.

Beklenen kolonlar: makine_kod, zaman (ISO-8601), vardiya, planlanan_sure_dk, durus_sure_dk,
toplam_adet, saglam_adet, ideal_cevrim_sn. Ayraç virgül ya da noktalı virgül.
``olcum_id`` yoksa satırdan deterministik üretilir (aynı CSV iki kez yüklenirse idempotent kalır).
"""

from __future__ import annotations

import csv
import io
import uuid

from pydantic import ValidationError

from app.modules.saha.schemas import EN_COK_OLCUM, OlcumPaketi

# Sabit ad alanı: (cihaz_kod, makine_kod, zaman) → kararlı olcum_id (CSV idempotency).
_AD_ALANI = uuid.UUID("0a8c3f9e-4b1d-4c2a-9f6e-7d5b2c1a0e9f")


_ONDALIK = ("planlanan_sure_dk", "durus_sure_dk", "ideal_cevrim_sn")


class CsvGecersiz(Exception):
    """CSV biçimi/başlığı/satırı geçersiz."""


def csv_satirlari_coz(metin: str, *, cihaz_kod: str) -> list[OlcumPaketi]:
    # newline="": tırnaklı alandaki satır sonu csv modülüne bırakılır (yoksa csv.Error).
    # Türkçe Excel "CSV UTF-8" dosyasını noktalı virgülle ayırır; ondalık da virgül olur.
    baslik = metin.split("\n", 1)[0]
    noktali = baslik.count(";") > baslik.count(",")
    okuyucu = csv.DictReader(io.StringIO(metin, newline=""), delimiter=";" if noktali else ",")
    try:
        return _coz(okuyucu, cihaz_kod=cihaz_kod, virgul_ondalik=noktali)
    except csv.Error as exc:  # bozuk tırnak/satır yapısı: istemci hatası, 500 değil (S28)
        raise CsvGecersiz(f"CSV okunamadı: {exc}") from exc


def _hata_metni(exc: ValidationError) -> str:
    ilk = exc.errors()[0]
    alan = ".".join(str(x) for x in ilk["loc"])
    return f"{alan}: {ilk['msg']}" if alan else str(ilk["msg"])


def _coz(
    okuyucu: csv.DictReader[str], *, cihaz_kod: str, virgul_ondalik: bool
) -> list[OlcumPaketi]:
    if okuyucu.fieldnames is None or "makine_kod" not in okuyucu.fieldnames:
        raise CsvGecersiz("CSV başlığı eksik veya 'makine_kod' kolonu yok")
    paketler: list[OlcumPaketi] = []
    for i, satir in enumerate(okuyucu, start=2):  # 1 = başlık
        # Fazla hücre DictReader'da ``None`` anahtarına düşer: kolonlar sessizce kayardı.
        if None in satir:
            raise CsvGecersiz(f"Satır {i} başlıktan fazla kolon içeriyor")
        if i > EN_COK_OLCUM + 1:
            raise CsvGecersiz(f"Tek dosyada en çok {EN_COK_OLCUM} ölçüm yüklenebilir")
        ham = {k: v or None for k, v in satir.items()}
        if virgul_ondalik:
            for alan in _ONDALIK:
                if deger := ham.get(alan):
                    ham[alan] = deger.replace(",", ".")
        if not ham.get("olcum_id"):
            cekirdek = f"{cihaz_kod}|{ham.get('makine_kod')}|{ham.get('zaman')}"
            ham["olcum_id"] = str(uuid.uuid5(_AD_ALANI, cekirdek))
        try:
            paketler.append(OlcumPaketi.model_validate(ham))
        except ValidationError as exc:
            raise CsvGecersiz(f"Satır {i} geçersiz: {_hata_metni(exc)}") from exc
    if not paketler:
        raise CsvGecersiz("CSV boş")
    return paketler
