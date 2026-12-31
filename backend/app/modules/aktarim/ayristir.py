"""Yüklenen tabloyu (CSV ya da XLSX) satır sözlüklerine çevirir.

Türkiye'deki Excel'in "CSV (noktalı virgülle ayrılmış)" çıktısı ``;`` ayraçlı, Windows-1254
kodlu ve ondalıkta virgüllü gelir; aynı dosya başka bir yerde virgül ayraçlı UTF-8 olur.
Ayrıştırıcı ikisini de kabul eder: BOM'lu/BOM'suz UTF-8, olmazsa cp1254; ayraç ilk satırdan
seçilir. Başlıklar küçük harfe, Türkçe karakterleri sadeleştirerek normalleştirilir
("Sicil No" → ``sicil_no``, "Ünvan" → ``unvan``).
"""

from __future__ import annotations

import csv
import io
import unicodedata
from datetime import datetime

from openpyxl import load_workbook

AZAMI_BAYT = 5 * 1024 * 1024
AZAMI_SATIR = 10_000

_TR = str.maketrans("çğıöşüÇĞİÖŞÜâîû", "cgiosuCGIOSUaiu")


class DosyaGecersiz(ValueError):
    """Dosya okunamadı ya da biçim/limit dışı (satır hatası değil)."""


class SayiHucre(str):
    """Excel'in sayı olarak sakladığı hücre: ondalık ayracı kesin nokta, yoruma açık değil."""

    __slots__ = ()


class Satir(dict[str, str]):
    """Satır sözlüğü + dosyadaki gerçek satır numarası + başlıksız kolona taşan değer."""

    no: int = 0
    tasan: str = ""


def baslik_normallestir(ham: str) -> str:
    metin = unicodedata.normalize("NFC", (ham or "").strip()).translate(_TR).lower()
    parcalar = "".join(c if c.isalnum() else " " for c in metin).split()
    return "_".join(parcalar)


def _metin_coz(veri: bytes) -> str:
    if veri.startswith((b"\xff\xfe", b"\xfe\xff")):  # Excel "Unicode Metin"
        return veri.decode("utf-16")
    if veri.startswith(b"\xef\xbb\xbf"):
        return veri[3:].decode("utf-8")
    try:
        return veri.decode("utf-8")
    except UnicodeDecodeError:
        return veri.decode("cp1254")


def _csv(veri: bytes) -> list[Satir]:
    try:
        metin = _metin_coz(veri)
    except UnicodeDecodeError as exc:
        raise DosyaGecersiz("Dosyanın karakter kodlaması tanınmadı (UTF-8 kaydedin)") from exc
    ilk = metin.split("\n", 1)[0]
    ayrac = max((";", ",", "\t"), key=ilk.count)
    try:
        satirlar = list(csv.reader(io.StringIO(metin, newline=""), delimiter=ayrac))
    except csv.Error as exc:
        raise DosyaGecersiz("CSV dosyası okunamadı") from exc
    return _sozluklere(satirlar)


def _xlsx(veri: bytes) -> list[Satir]:
    try:
        kitap = load_workbook(io.BytesIO(veri), read_only=True, data_only=True)
    except Exception as exc:  # noqa: BLE001 — bozuk/şifreli dosya kullanıcı hatasıdır
        raise DosyaGecersiz("XLSX dosyası okunamadı") from exc
    sayfa = kitap.worksheets[0]
    satirlar: list[list[str]] = []
    dolu = 0
    for satir in sayfa.iter_rows(values_only=True):
        hucreler = ["" if h is None else _hucre(h) for h in satir]
        satirlar.append(hucreler if any(hucreler) else [])
        dolu += bool(satirlar[-1])
        if dolu > AZAMI_SATIR + 1:  # 5 MB'lık zip milyonlarca satıra açılabilir
            break
    kitap.close()
    return _sozluklere(satirlar)


def _hucre(deger: object) -> str:
    # Tarih hücreleri datetime gelir; tamsayı gibi duran ondalıklar "12.0" değil "12" yazılır.
    if isinstance(deger, datetime):
        return deger.date().isoformat()
    if isinstance(deger, bool):
        return "evet" if deger else "hayır"
    if isinstance(deger, float) and deger.is_integer():
        return SayiHucre(int(deger))
    if isinstance(deger, int | float):
        return SayiHucre(deger)
    return str(deger)


def _sozluklere(satirlar: list[list[str]]) -> list[Satir]:
    # Boş satırlar atlanır ama numaraları sayılır: hata mesajındaki satır Excel'dekiyle aynı olmalı.
    numarali = [(no, s) for no, s in enumerate(satirlar, 1) if any((h or "").strip() for h in s)]
    if not numarali:
        raise DosyaGecersiz("Dosya boş")
    basliklar = [baslik_normallestir(b) for b in numarali[0][1]]
    yinelenen = sorted({b for b in basliklar if b and basliklar.count(b) > 1})
    if yinelenen:
        raise DosyaGecersiz(f"Başlık birden çok kez geçiyor: {', '.join(yinelenen)}")
    if len(numarali) - 1 > AZAMI_SATIR:
        raise DosyaGecersiz(f"En fazla {AZAMI_SATIR} satır yüklenebilir")
    sonuc = []
    for no, s in numarali[1:]:
        satir = Satir()
        satir.no = no
        for i, h in enumerate(s):
            baslik = basliklar[i] if i < len(basliklar) else ""
            if baslik:
                satir[baslik] = h if isinstance(h, SayiHucre) else h.strip()
            elif h.strip() and not satir.tasan:
                satir.tasan = h.strip()
        for b in basliklar:
            if b:
                satir.setdefault(b, "")
        sonuc.append(satir)
    return sonuc


def dosya_oku(ad: str, veri: bytes) -> list[Satir]:
    if len(veri) > AZAMI_BAYT:
        raise DosyaGecersiz("Dosya 5 MB'tan büyük")
    if ad.lower().endswith(".xlsx"):
        return _xlsx(veri)
    if ad.lower().endswith((".csv", ".txt")):
        return _csv(veri)
    raise DosyaGecersiz("Desteklenen biçimler: .csv, .xlsx")
