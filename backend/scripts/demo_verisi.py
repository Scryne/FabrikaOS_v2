"""FabrikaOS demo verisi — tenant provizyonlar ve TÜM modülleri gerçekçi veriyle doldurur.

Amaç: arayüzü "dolu" hâlde göstermek (pano, ticari pano, listeler, grafikler, onay akışları).
Veri API üzerinden girilir; böylece iş kuralları (stok bakiyesi, durum makineleri, OEE,
outbox olayları, MinIO nesne depolama) gerçek akışla çalışır.

Kullanım (repo kökünden; DB+Redis+MinIO ve API ayakta olmalı):

    docker compose up -d db redis minio
    ./.venv/Scripts/python.exe -m uvicorn app.main:app --port 8000   # ayrı terminal
    ./.venv/Scripts/python.exe backend/scripts/demo_verisi.py --tenant demo

Var olan tenant'ta ikinci çalıştırma kayıtları çoğaltmaz: yalnız eksik modülleri doldurur,
üretim/enerji zaman serisini bugüne getirir ve AI modellerini yeniden eğitir (demo zamanla
"yaşlanmasın"). ``--force`` tam seed'i yine de baştan girer (kayıtları çoğaltır).
"""

from __future__ import annotations

import argparse
import asyncio
import random
import sys
import time
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any

import httpx

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

VARSAYILAN_ADMIN_EPOSTA = "admin@demo.test"
VARSAYILAN_ADMIN_PAROLA = "Demo1234!"

rng = random.Random(42)  # tekrarlanabilir demo


def _gun(gun_once: int, saat: int = 8, dakika: int = 0) -> str:
    """``gun_once`` gün öncesi (negatifse sonrası) ISO **datetime** — date-time alanları için."""
    t = datetime.now(UTC).replace(hour=saat, minute=dakika, second=0, microsecond=0)
    return (t - timedelta(days=gun_once)).isoformat()


def _tarih(gun_once: int) -> str:
    """``gun_once`` gün öncesi (negatifse sonrası) ISO **date** — date alanları için."""
    return (datetime.now(UTC) - timedelta(days=gun_once)).date().isoformat()


class Istemci:
    """Zarf-farkında küçük HTTP yardımcıs — hata olursa mesajla birlikte patlar."""

    def __init__(self, base: str, tenant: str) -> None:
        self.http = httpx.Client(base_url=base, timeout=60)
        self.tenant = tenant
        self.token: str | None = None

    def _basliklar(self) -> dict[str, str]:
        h = {"X-Tenant": self.tenant}
        if self.token:
            h["Authorization"] = f"Bearer {self.token}"
        return h

    def giris(self, eposta: str, parola: str) -> None:
        r = self.http.post(
            "/api/v1/kimlik/token",
            data={"username": eposta, "password": parola},
            headers={"X-Tenant": self.tenant},
        )
        r.raise_for_status()
        self.token = r.json()["data"]["access_token"]

    def istek(self, yontem: str, yol: str, govde: Any | None = None, **kw: Any) -> Any:
        # Not: API'de commit yanıt gönderildikten sonra kapanır; art arda hızlı isteklerde
        # yeni kayıt milisaniyelik pencerede henüz görünmeyebilir. 404'te kısa bekleyip
        # birkaç kez yeniden dene (yalnızca bu betiğin hızlı ardışık akışı için).
        for deneme in range(4):
            r = self.http.request(yontem, yol, json=govde, headers=self._basliklar(), **kw)
            if r.status_code != 404 or deneme == 3:
                break
            time.sleep(0.25)
        if r.status_code >= 400:
            raise RuntimeError(f"{yontem} {yol} -> {r.status_code}: {r.text[:300]}")
        j = r.json()
        return j.get("data")

    def post(self, yol: str, govde: Any) -> Any:
        return self.istek("POST", yol, govde)

    def patch(self, yol: str, govde: Any) -> Any:
        return self.istek("PATCH", yol, govde)

    def put(self, yol: str, govde: Any) -> Any:
        return self.istek("PUT", yol, govde)

    def get(self, yol: str) -> Any:
        return self.istek("GET", yol)


def _onayci(c: Istemci, eposta: str) -> Istemci:
    """Görev ayrımı (S28): kaydı açan admin onaylayamaz; onayı ilgili demo kullanıcısı verir."""
    o = Istemci(str(c.http.base_url), c.tenant)
    o.giris(eposta, "Demo1234!")
    return o


# ---------------------------------------------------------------- modüller


SATIS_KULLANICILARI = [
    ("satis@demo.test", "Burak Öztürk", ["satis"]),
    ("satis.onay@demo.test", "Ceren Tan", ["satis-onaylayan"]),
]


def kullanicilar(c: Istemci) -> None:
    for eposta, ad, roller in [
        ("uretim.sefi@demo.test", "Mehmet Yılmaz", ["izleyici"]),
        ("depo@demo.test", "Ayşe Demir", ["depo"]),
        ("satinalma.onay@demo.test", "Hakan Koç", ["satinalma-onaylayan"]),
        ("kalite@demo.test", "Elif Şahin", ["kalite"]),
        ("ik@demo.test", "Zeynep Arslan", ["ik"]),
        ("ik.yonetici@demo.test", "Murat Çelik", ["ik-onaylayan"]),
        ("crm@demo.test", "Deniz Aydın", ["crm"]),
        ("finans@demo.test", "Selin Kaya", ["finans"]),
        ("mali.isler@demo.test", "Okan Yurt", ["finans-onaylayan"]),
        *SATIS_KULLANICILARI,
    ]:
        c.post(
            "/api/v1/kullanicilar",
            {"eposta": eposta, "parola": "Demo1234!", "ad_soyad": ad, "roller": roller},
        )
    print("  kullanıcılar: 11")


# Gerçekçi metal işleme hattı — soldan sağa akış (Kesim → Büküm → Talaşlı İmalat →
# Kaynak → Pres → Montaj → Boya). Her makinenin OEE profili (yuksek/orta/dusuk) ve
# dijital ikiz şemasındaki yüzde koordinatı (x, y ∈ 0-100) + bölge etiketi.
# Alanlar: (kod, ad, durum, oee_profil, x, y, bolge)
MAKINE_TANIMLARI = [
    ("LAZER-1", "Fiber Lazer Kesim 1", "calisiyor", "yuksek", 10.0, 22.0, "Kesim"),
    ("LAZER-2", "Fiber Lazer Kesim 2", "calisiyor", "orta", 10.0, 55.0, "Kesim"),
    ("ABKANT-1", "Abkant Pres Büküm", "calisiyor", "yuksek", 25.0, 38.0, "Büküm"),
    ("CNC-1", "CNC Dik İşleme Merkezi 1", "calisiyor", "yuksek", 40.0, 18.0, "Talaşlı İmalat"),
    ("CNC-2", "CNC Dik İşleme Merkezi 2", "calisiyor", "orta", 40.0, 46.0, "Talaşlı İmalat"),
    ("TORNA-1", "CNC Torna Tezgahı", "calisiyor", "orta", 53.0, 18.0, "Talaşlı İmalat"),
    ("FREZE-1", "Üniversal Freze", "durdu", "dusuk", 53.0, 46.0, "Talaşlı İmalat"),
    ("KAYNAK-1", "Robot Kaynak Hücresi 1", "calisiyor", "orta", 68.0, 22.0, "Kaynak"),
    ("KAYNAK-2", "Robot Kaynak Hücresi 2", "bakimda", "orta", 68.0, 52.0, "Kaynak"),
    ("PRES-1", "Hidrolik Pres 250t", "ariza", "dusuk", 82.0, 22.0, "Pres"),
    ("MONTAJ-1", "Montaj Hattı A", "calisiyor", "yuksek", 82.0, 52.0, "Montaj"),
    ("BOYA-1", "Toz Boya Hattı", "calisiyor", "orta", 93.0, 38.0, "Boya"),
]

# OEE profili → (durus_dk_min, durus_dk_max, perf_min, perf_max, kalite_min, kalite_max).
# Duruş = kullanılabilirlik kaybı; perf = performans oranı; kalite = sağlam oranı.
PROFIL_PARAM = {
    "yuksek": (10, 35, 0.90, 0.99, 0.985, 0.999),
    "orta": (30, 70, 0.82, 0.93, 0.965, 0.992),
    "dusuk": (60, 130, 0.70, 0.85, 0.930, 0.980),
}


def makineler(c: Istemci) -> list[dict]:
    kayitlar = []
    for kod, ad, durum, profil, x, y, bolge in MAKINE_TANIMLARI:
        m = c.post("/api/v1/makineler", {"kod": kod, "ad": ad, "oee_hedefi": 0.85})
        # Varsayılan durum "durdu"; hedef durumu her zaman açıkça ayarla.
        c.patch(f"/api/v1/makineler/{m['id']}/durum", {"durum": durum})
        m.update(durum=durum, profil=profil, x=x, y=y, bolge=bolge)
        kayitlar.append(m)
    print(f"  makineler: {len(kayitlar)}")
    return kayitlar


def ikiz_yerlesim(c: Istemci, makineler: list[dict]) -> None:
    """Dijital ikiz şemasına tüm makineleri yerleştir (/ikiz + /kiosk dolu görünsün)."""
    dugumler = [
        {"makine_id": m["id"], "x": m["x"], "y": m["y"], "bolge": m["bolge"]} for m in makineler
    ]
    c.put("/api/v1/ikiz/yerlesim", {"dugumler": dugumler})
    print(f"  dijital ikiz yerleşimi: {len(dugumler)} düğüm")


VARDIYA_SAATLERI = [("Gündüz", 8), ("Gece", 20)]


def _uretim_kaydi(c: Istemci, m: dict, cevrim: int, zaman: str, vardiya: str) -> None:
    d_lo, d_hi, p_lo, p_hi, k_lo, k_hi = PROFIL_PARAM[m["profil"]]
    planlanan = 480
    durus = rng.randint(d_lo, d_hi)
    calisma_dk = planlanan - durus
    toplam = int(calisma_dk * 60 / cevrim * rng.uniform(p_lo, p_hi))
    saglam = int(toplam * rng.uniform(k_lo, k_hi))
    c.post(
        "/api/v1/uretim-verileri",
        {
            "makine_id": m["id"],
            "zaman": zaman,
            "vardiya": vardiya,
            "planlanan_sure_dk": planlanan,
            "durus_sure_dk": durus,
            "toplam_adet": toplam,
            "saglam_adet": saglam,
            "ideal_cevrim_sn": cevrim,
        },
    )


def uretim_verileri(c: Istemci, makineler: list[dict], gun_sayisi: int = 14) -> None:
    n = 0
    for m in makineler:
        cevrim = rng.choice([24, 36, 45, 60, 75])
        for gun in range(gun_sayisi, 0, -1):
            for vardiya, saat in VARDIYA_SAATLERI:
                _uretim_kaydi(c, m, cevrim, _gun(gun, saat), vardiya)
                n += 1
    print(f"  üretim verileri: {n} ({gun_sayisi} gün × 2 vardiya × {len(makineler)} makine)")


def saha(c: Istemci) -> None:
    for kod, ad, protokol in [
        ("GW-1", "Saha Ağ Geçidi (hat A)", "simulasyon"),
        ("PLC-PRES", "Pres Hattı PLC", "modbus"),
        ("OPC-CNC", "CNC OPC-UA Sunucusu", "opcua"),
    ]:
        c.post("/api/v1/saha/cihazlar", {"kod": kod, "ad": ad, "protokol": protokol})
    print("  saha cihazları: 3")


def is_emirleri(c: Istemci, makineler: list[dict], admin_id: int) -> None:
    koda_gore = {m["kod"]: m for m in makineler}
    # (başlık, makine_kod, öncelik, hedef_durum) — başlık makineyle tutarlı.
    kayitlar = [
        ("PRES-1 hidrolik pompa arızası — hat durdu", "PRES-1", "kritik", "devam_ediyor"),
        ("KAYNAK-2 periyodik bakım uygulaması", "KAYNAK-2", "yuksek", "devam_ediyor"),
        ("FREZE-1 mil rulmanı değişimi", "FREZE-1", "yuksek", "atandi"),
        ("LAZER-1 optik lens temizliği ve kalibrasyon", "LAZER-1", "orta", "kapandi"),
        ("CNC-1 takım tezgahı ofset ayarı", "CNC-1", "orta", "kapandi"),
        ("MONTAJ-1 konveyör bandı gerginlik ayarı", "MONTAJ-1", "orta", "atandi"),
        ("CNC-2 soğutma sıvısı değişimi", "CNC-2", "dusuk", "atandi"),
        ("TORNA-1 ayna çenesi yenileme", "TORNA-1", "orta", "acik"),
        ("ABKANT-1 büküm bıçağı aşınma kontrolü", "ABKANT-1", "dusuk", "acik"),
        ("BOYA-1 fırın sıcaklık kalibrasyonu", "BOYA-1", "orta", "kapandi"),
        ("LAZER-2 kesim kafası nozul değişimi", "LAZER-2", "dusuk", "kapandi"),
        ("KAYNAK-1 torç nozulu tıkanması", "KAYNAK-1", "orta", "iptal"),
    ]
    hedef_yol = {
        "atandi": ["atandi"],
        "devam_ediyor": ["atandi", "devam_ediyor"],
        "kapandi": ["atandi", "devam_ediyor", "kapandi"],
        "iptal": ["iptal"],
        "acik": [],
    }
    for baslik, kod, oncelik, durum in kayitlar:
        m = koda_gore[kod]
        ie = c.post(
            "/api/v1/is-emirleri",
            {
                "baslik": baslik,
                "makine_id": m["id"],
                "oncelik": oncelik,
                "aciklama": "Demo iş emri — vardiya amiri bildirimi.",
            },
        )
        for hedef in hedef_yol[durum]:
            govde: dict[str, Any] = {"durum": hedef}
            if hedef == "atandi":
                govde["atanan_kullanici_id"] = admin_id
            c.patch(f"/api/v1/is-emirleri/{ie['id']}/durum", govde)
        if durum == "kapandi":
            c.post(
                f"/api/v1/is-emirleri/{ie['id']}/yorum",
                {"metin": "Müdahale tamamlandı, makine devrede."},
            )
    print(f"  iş emirleri: {len(kayitlar)}")


def bakim(c: Istemci, makineler: list[dict]) -> None:
    n = 0
    for i, m in enumerate(makineler):
        tip = ["onleyici", "kestirimci", "periyodik"][i % 3]
        periyot = [30, 60, 90][i % 3]
        is_adi = "yağlama" if tip == "periyodik" else "kontrol"
        # İki plan bilinçli gecikmiş (sonraki bakım geçmişte) — panoda uyarı görünsün.
        gecikme = -rng.randint(2, 9) if i < 2 else rng.randint(5, periyot)
        c.post(
            "/api/v1/bakim-planlari",
            {
                "makine_id": m["id"],
                "ad": f"{m['kod']} {periyot} günlük {is_adi}",
                "tip": tip,
                "periyot_gun": periyot,
                "son_bakim_tarihi": _gun(
                    periyot - gecikme if gecikme > 0 else periyot + abs(gecikme)
                ),
                "sonraki_bakim_tarihi": _gun(-gecikme) if gecikme > 0 else _gun(abs(gecikme)),
                "aciklama": "Demo bakım planı.",
            },
        )
        n += 1
    print(f"  bakım planları: {n}")


def stok(c: Istemci) -> list[dict]:
    tanimlar = [
        ("SAC-2MM", "DKP Sac 2mm", "kg", "hammadde", 500, 200),
        ("SAC-3MM", "DKP Sac 3mm", "kg", "hammadde", 500, 150),
        ("PROFIL-40", "Kutu Profil 40x40", "metre", "hammadde", 300, 100),
        ("ELEKTROT-308", "Paslanmaz Elektrot 308L", "kg", "sarf", 50, 20),
        ("BOYA-RAL7016", "Toz Boya RAL7016", "kg", "sarf", 80, 30),
        ("HIDROLIK-46", "Hidrolik Yağ 46", "litre", "sarf", 120, 60),
        ("RULMAN-6205", "Rulman 6205-2RS", "adet", "yedek", 40, 15),
        ("CIVATA-M8", "Cıvata M8x30 8.8", "adet", "sarf", 2000, 500),
        ("CONTA-NBR", "NBR Conta Seti", "adet", "yedek", 25, 10),
        ("KESKI-10", "Karbür Kesici Uç 10mm", "adet", "sarf", 60, 25),
        ("AMBALAJ-KOLI", "Koli 60x40x40", "adet", "ambalaj", 400, 150),
        ("GAZ-ARGON", "Argon Tüpü", "adet", "sarf", 12, 5),
    ]
    kayitlar = []
    for kod, ad, birim, kategori, mmax, kritik in tanimlar:
        mkayit = c.post(
            "/api/v1/malzemeler",
            {
                "kod": kod,
                "ad": ad,
                "birim": birim,
                "kategori": kategori,
                "min_stok": kritik,
                "max_stok": mmax * 2,
                "kritik_stok": kritik,
            },
        )
        kayitlar.append(mkayit)
        # Giriş + tüketim hareketleri; ilk 3 malzeme kritik eşiğin ALTINA insin.
        hedef = kritik * (0.6 if len(kayitlar) <= 3 else rng.uniform(1.6, 3.0))
        giris = max(hedef + rng.uniform(0.2, 0.5) * mmax, hedef)
        c.post(
            "/api/v1/stok-hareketleri",
            {
                "malzeme_id": mkayit["id"],
                "tur": "giris",
                "miktar": round(giris, 1),
                "aciklama": "Açılış sayımı",
                "kaynak": "sayim",
            },
        )
        c.post(
            "/api/v1/stok-hareketleri",
            {
                "malzeme_id": mkayit["id"],
                "tur": "cikis",
                "miktar": round(giris - hedef, 1),
                "aciklama": "Üretim tüketimi",
                "kaynak": "uretim",
            },
        )
    print(f"  malzemeler: {len(kayitlar)} (3'ü kritik eşik altında)")
    return kayitlar


def satinalma(c: Istemci, malzemeler: list[dict]) -> None:
    onay = _onayci(c, "satinalma.onay@demo.test")

    def kalem(i: int, miktar: float, fiyat: float) -> dict:
        m = malzemeler[i]
        return {
            "malzeme_id": m["id"],
            "miktar": miktar,
            "birim": m["birim"],
            "tahmini_birim_fiyat": fiyat,
            "aciklama": "",
        }

    senaryolar = [
        ("Kritik sac stoğu ikmali", [kalem(0, 800, 32.5), kalem(1, 500, 38.0)], "onaylandi"),
        ("Kaynak sarf malzemeleri", [kalem(3, 40, 950.0), kalem(11, 6, 1400.0)], "onay_bekliyor"),
        ("Bakım yedek parça talebi", [kalem(6, 20, 210.0), kalem(8, 10, 320.0)], "reddedildi"),
        ("Ambalaj yenileme", [kalem(10, 600, 9.75)], "taslak"),
    ]
    for baslik, kalemler, durum in senaryolar:
        t = c.post(
            "/api/v1/satinalma-talepleri",
            {
                "baslik": baslik,
                "aciklama": "Demo talebi",
                "para_birimi": "TRY",
                "kalemler": kalemler,
            },
        )
        if durum != "taslak":
            c.post(f"/api/v1/satinalma-talepleri/{t['id']}/gonder", {})
        if durum == "onaylandi":
            onay.post(f"/api/v1/satinalma-talepleri/{t['id']}/onayla", {})
        elif durum == "reddedildi":
            onay.post(
                f"/api/v1/satinalma-talepleri/{t['id']}/reddet",
                {"red_nedeni": "Bütçe onayı bekliyor; sonraki döneme ertelendi."},
            )
    print("  satınalma talepleri: 4")


def kalite(c: Istemci, makineler: list[dict]) -> None:
    for i in range(28):
        m = makineler[i % len(makineler)]
        sonuc = rng.choices(["gecti", "kaldi", "sartli"], weights=[10, 2, 2])[0]
        hedef = 25.0
        olculen = round(rng.uniform(24.4, 25.6) if sonuc == "gecti" else rng.uniform(25.7, 26.4), 2)
        c.post(
            "/api/v1/kalite-kontrolleri",
            {
                "makine_id": m["id"],
                "kontrol_turu": rng.choice(["uretim", "giris", "final"]),
                "sonuc": sonuc,
                "olculen_deger": olculen,
                "alt_limit": hedef - 0.5,
                "ust_limit": hedef + 0.5,
                "numune_adedi": 5,
                "uygunsuz_adet": 0 if sonuc == "gecti" else rng.randint(1, 3),
                "aciklama": "Demo ölçümü",
                "zaman": _gun(rng.randint(0, 6), rng.randint(8, 18)),
            },
        )
    # CAPA: farklı aşamalarda 4 uygunsuzluk.
    senaryolar = [
        (
            "Çap ölçüsü tolerans dışı (CNC-1)",
            "yuksek",
            ["kok_neden", "aksiyon_plani", "uygulama", "dogrulama", "kapandi"],
        ),
        ("Boya kalınlığı düşük", "orta", ["kok_neden", "aksiyon_plani", "uygulama"]),
        ("Kaynak dikişinde gözenek", "kritik", ["kok_neden", "aksiyon_plani"]),
        ("Ambalaj etiket hatası", "dusuk", []),
    ]
    for i, (baslik, onem, yol) in enumerate(senaryolar):
        u = c.post(
            "/api/v1/uygunsuzluklar",
            {
                "baslik": baslik,
                "onem": onem,
                "makine_id": makineler[i % len(makineler)]["id"],
                "aciklama": "Demo uygunsuzluk kaydı.",
            },
        )
        if yol:
            c.post(
                f"/api/v1/uygunsuzluklar/{u['id']}/aksiyonlar",
                {
                    "tur": "duzeltici",
                    "aciklama": "Kök neden analizi ve düzeltici aksiyon.",
                    "termin_tarihi": _gun(-14),
                },
            )
        for hedef in yol:
            govde: dict[str, Any] = {"hedef": hedef}
            if hedef == "kok_neden":
                govde["kok_neden"] = "Takım aşınması / parametre sapması (demo)."
            if hedef == "dogrulama":
                govde["dogrulama_notu"] = "Numune ölçümleri tolerans içinde (demo)."
            c.patch(f"/api/v1/uygunsuzluklar/{u['id']}/durum", govde)
    print("  kalite kontrolleri: 28 + CAPA: 4")


def enerji(c: Istemci, makineler: list[dict]) -> None:
    n = 0
    for gun in range(7, 0, -1):
        for saat in range(0, 24, 2):
            taban = 42 if 7 <= saat <= 19 else 18  # mesai profili
            c.post(
                "/api/v1/enerji-tuketimleri",
                {
                    "enerji_turu": "elektrik",
                    "tuketim": round(taban * rng.uniform(0.85, 1.2), 1),
                    "birim": "kWh",
                    "zaman": _gun(gun, saat),
                },
            )
            n += 1
    for gun in range(7, 0, -1):
        c.post(
            "/api/v1/enerji-tuketimleri",
            {
                "enerji_turu": "dogalgaz",
                "tuketim": round(rng.uniform(60, 140), 1),
                "birim": "m3",
                "zaman": _gun(gun, 12),
            },
        )
        c.post(
            "/api/v1/enerji-tuketimleri",
            {
                "makine_id": makineler[0]["id"],
                "enerji_turu": "hava",
                "tuketim": round(rng.uniform(200, 400), 0),
                "birim": "m3",
                "zaman": _gun(gun, 14),
            },
        )
        n += 2
    print(f"  enerji ölçümleri: {n}")


def isg(c: Istemci, makineler: list[dict]) -> None:
    kazalar = [
        ("kaza", "orta", "Pres hattı", "El sıkışması — koruyucu eldivenle atlatıldı", 3),
        ("kaza", "hafif", "Depo", "Ayak burkulması (palet kenarı)", 1),
        ("ramak_kala", "hafif", "Kaynak hücresi", "Askıdaki parça salınımı — kimse etkilenmedi", 0),
        ("ramak_kala", "orta", "CNC alanı", "Talaş fırlaması — siperlik sayesinde atlatıldı", 0),
        ("meslek_hastaligi", "orta", "Boyahane", "Solunum yolu tahrişi şüphesi", 5),
    ]
    for i, (tur, agirlik, yer, aciklama, kayip) in enumerate(kazalar):
        c.post(
            "/api/v1/is-kazalari",
            {
                "tur": tur,
                "agirlik": agirlik,
                "yer": yer,
                "aciklama": aciklama,
                "kaybedilen_gun": kayip,
                "yaralanma_turu": "—",
                "olay_tarihi": _gun(rng.randint(2, 25), rng.randint(8, 18)),
                "makine_id": makineler[i % len(makineler)]["id"],
            },
        )
    riskler = [
        ("Pres kalıp değişiminde el sıkışması", "Pres hattı", 4, 4),
        ("Yüksekte çalışma — vinç bakımı", "Bakım", 3, 5),
        ("Kimyasal maruziyet — boyahane", "Boyahane", 3, 3),
        ("Forklift-yaya çarpışması", "Depo", 2, 4),
        ("Gürültü maruziyeti", "Üretim sahası", 4, 2),
        ("Kablo takılma-düşme", "Ofis", 2, 1),
    ]
    for baslik, bolum, olasilik, siddet in riskler:
        c.post(
            "/api/v1/risk-degerlendirmeleri",
            {
                "baslik": baslik,
                "bolum": bolum,
                "tehlike": baslik,
                "olasilik": olasilik,
                "siddet": siddet,
                "onlem": "Prosedür + KKD + eğitim",
                "durum": "acik",
                "gecerlilik_tarihi": _tarih(-180),
            },
        )
    print("  İSG: 5 kaza + 6 risk")


def ik(c: Istemci) -> None:
    ik_onay = _onayci(c, "ik.yonetici@demo.test")
    personel_tanimlari = [
        ("P-001", "Mehmet", "Yılmaz", "Üretim", "Vardiya Amiri"),
        ("P-002", "Ayşe", "Demir", "Depo", "Depo Sorumlusu"),
        ("P-003", "Elif", "Şahin", "Kalite", "Kalite Mühendisi"),
        ("P-004", "Murat", "Çelik", "Bakım", "Bakım Teknisyeni"),
        ("P-005", "Zeynep", "Arslan", "İK", "İK Uzmanı"),
        ("P-006", "Deniz", "Aydın", "Satış", "Satış Temsilcisi"),
        ("P-007", "Hakan", "Koç", "Satınalma", "Satınalma Uzmanı"),
        ("P-008", "Selin", "Kaya", "Üretim", "CNC Operatörü"),
        ("P-009", "Emre", "Öztürk", "Üretim", "Kaynak Operatörü"),
        ("P-010", "Fatma", "Güneş", "Muhasebe", "Muhasebe Uzmanı"),
    ]
    personeller = []
    for i, (sicil, ad, soyad, dep, unvan) in enumerate(personel_tanimlari):
        p = c.post(
            "/api/v1/personeller",
            {
                "sicil_no": sicil,
                "ad": ad,
                "soyad": soyad,
                "tc_kimlik_no": f"1000000{i:02d}46",
                "departman": dep,
                "unvan": unvan,
                "eposta": f"{sicil.lower()}@demo.test",
                "telefon": f"0532 000 00 {i:02d}",
                # S26-B: yıllık izin onayı bakiye ister; herkes en az 1 yıllık (ADR-0044).
                "ise_giris_tarihi": _tarih(365 * (i % 5 + 1) + 90),
                "yillik_izin_hakki": 14,
            },
        )
        personeller.append(p)

    izinler = [
        (0, "yillik", 10, 5, "onaylandi"),
        (1, "yillik", 30, 4, "onaylandi"),
        (2, "mazeret", -3, 1, "onay_bekliyor"),
        (3, "hastalik", 2, 3, "onay_bekliyor"),
        (4, "yillik", -10, 7, "reddedildi"),
        (5, "ucretsiz", -20, 15, "taslak"),
    ]
    for pi, tur, basla_gun_once, sure, durum in izinler:
        z = c.post(
            "/api/v1/izin-talepleri",
            {
                "personel_id": personeller[pi]["id"],
                "izin_turu": tur,
                "baslangic_tarihi": _tarih(basla_gun_once),
                "bitis_tarihi": _tarih(basla_gun_once - sure),
                "aciklama": "Demo izin talebi",
            },
        )
        if durum != "taslak":
            c.post(f"/api/v1/izin-talepleri/{z['id']}/gonder", {})
        if durum == "onaylandi":
            ik_onay.post(f"/api/v1/izin-talepleri/{z['id']}/onayla", {})
        elif durum == "reddedildi":
            ik_onay.post(
                f"/api/v1/izin-talepleri/{z['id']}/reddet",
                {"red_nedeni": "Dönem yoğunluğu nedeniyle uygun değil."},
            )

    for pi, gun_once, saat in [(0, 3, 2.5), (3, 5, 4.0), (7, 2, 3.0), (8, 1, 2.0)]:
        fm = c.post(
            "/api/v1/fazla-mesailer",
            {
                "personel_id": personeller[pi]["id"],
                "tarih": _tarih(gun_once),
                "saat": saat,
                "aciklama": "Sipariş yetiştirme",
            },
        )
        if pi in (0, 3):
            ik_onay.post(f"/api/v1/fazla-mesailer/{fm['id']}/onayla", {})

    zimmetler = [
        (0, "Dizüstü bilgisayar Dell 5540", "DL5540-071"),
        (1, "El terminali Zebra TC26", "ZB-TC26-114"),
        (3, "Tork anahtarı seti", "TK-SET-09"),
        (7, "Kumpas Mitutoyo 150mm", "MT-150-233"),
        (8, "Kaynak maskesi otomatik", "KM-AUTO-41"),
    ]
    for i, (pi, demirbas, seri) in enumerate(zimmetler):
        z = c.post(
            "/api/v1/zimmetler",
            {
                "personel_id": personeller[pi]["id"],
                "demirbas": demirbas,
                "seri_no": seri,
                "zimmet_tarihi": _tarih(120 - i * 20),
            },
        )
        if i == 2:
            c.post(f"/api/v1/zimmetler/{z['id']}/iade", {})

    sertifikalar = [
        (3, "Yüksekte Çalışma Eğitimi", "İSG Akademi"),
        (8, "MIG/MAG Kaynakçı Sertifikası", "TSE"),
        (7, "CNC Operatörlüğü Seviye 4", "MYK"),
        (0, "İlk Yardım Sertifikası", "Kızılay"),
        (2, "ISO 9001 İç Denetçi", "TÜV"),
        (1, "Forklift Operatör Belgesi", "MEB"),
    ]
    for pi, ad, kurum in sertifikalar:
        c.post(
            "/api/v1/sertifikalar",
            {
                "personel_id": personeller[pi]["id"],
                "ad": ad,
                "kurum": kurum,
                "alinma_tarihi": _tarih(rng.randint(100, 700)),
                "gecerlilik_tarihi": _tarih(-rng.randint(100, 900)),
            },
        )
    print("  İK: 10 personel + 6 izin + 4 mesai + 5 zimmet + 6 sertifika")


def crm(c: Istemci, admin_id: int) -> None:
    firmalar_tanim = [
        ("Aksa Makina San. A.Ş.", "musteri", "İstanbul", "Otomotiv yan sanayi"),
        ("Demir Çelik Ltd. Şti.", "tedarikci", "Kocaeli", "Metal tedarik"),
        ("Nova Beyaz Eşya A.Ş.", "musteri", "Manisa", "Beyaz eşya"),
        ("Ege Profil Sanayi", "tedarikci", "İzmir", "Profil/boru tedarik"),
        ("Kuzey Enerji Sistemleri", "her_ikisi", "Ankara", "Enerji ekipmanları"),
        ("Marmara Savunma Teknolojileri", "musteri", "Bursa", "Savunma sanayi"),
    ]
    firmalar = []
    for ad, tip, il, sektor in firmalar_tanim:
        f = c.post(
            "/api/v1/firmalar",
            {
                "ad": ad,
                "tip": tip,
                "il": il,
                "sektor": sektor,
                "eposta": "info@" + ad.split()[0].lower() + ".example",
                "telefon": "0212 000 00 00",
                "sorumlu_kullanici_id": admin_id,
            },
        )
        firmalar.append(f)
        c.post(
            "/api/v1/ortaklar",
            {
                "firma_id": f["id"],
                "ad_soyad": f"{ad.split()[0]} Yetkilisi",
                "unvan": "Satınalma Müdürü",
                "eposta": "yetkili@" + ad.split()[0].lower() + ".example",
                "birincil": True,
            },
        )

    sozlesmeler = [
        (0, "Yıllık parça tedarik çerçeve sözleşmesi", "satis", -300, 65, 2_450_000, "aktif"),
        (2, "Beyaz eşya sac parça üretimi", "satis", -120, 12, 880_000, "aktif"),  # yaklaşan bitiş!
        (1, "Hammadde alım sözleşmesi", "alis", -200, 165, 1_200_000, "aktif"),
        (5, "Savunma projesi gizlilik sözleşmesi", "nda", -90, 275, 0, "aktif"),
        (4, "Enerji panosu üretim teklifi", "satis", -10, 355, 640_000, "taslak"),
        (3, "Eski profil tedarik sözleşmesi", "alis", -700, -30, 350_000, "sonlandi"),
    ]
    for fi, baslik, tur, basla, bitis_gun_sonra, tutar, durum in sozlesmeler:
        s = c.post(
            "/api/v1/sozlesmeler",
            {
                "firma_id": firmalar[fi]["id"],
                "baslik": baslik,
                "tur": tur,
                "baslangic_tarihi": _tarih(-basla),
                "bitis_tarihi": _tarih(-bitis_gun_sonra),
                "tutar": tutar,
                "para_birimi": "TRY",
                "sorumlu_kullanici_id": admin_id,
            },
        )
        if durum in ("aktif", "sonlandi"):
            c.patch(f"/api/v1/sozlesmeler/{s['id']}/durum", {"durum": "aktif"})
        if durum == "sonlandi":
            c.patch(f"/api/v1/sozlesmeler/{s['id']}/durum", {"durum": "sonlandi"})
    # Yaklaşan bitişleri tara → kenar-tetikli 'sozlesme.yaklasiyor' outbox olayı.
    c.post("/api/v1/sozlesmeler/yaklasanlari-tara", {})

    talepler = [
        (0, "Yeni model braket için fiyat teklifi", "teklif", "yuksek", "cozuldu"),
        (2, "Sevkiyat gecikmesi şikayeti", "sikayet", "yuksek", "inceleniyor"),
        (5, "Teknik çizim revizyon talebi", "destek", "orta", "acik"),
        (4, "Pano montaj kapasitesi bilgisi", "bilgi", "dusuk", "kapandi"),
        (0, "Ek kalıp yatırımı görüşmesi", "teklif", "orta", "inceleniyor"),
        (2, "Fatura düzeltme talebi", "diger", "dusuk", "cozuldu"),
        (3, "Profil ölçü değişikliği", "destek", "orta", "acik"),
    ]
    yol = {
        "acik": [],
        "inceleniyor": ["inceleniyor"],
        "cozuldu": ["inceleniyor", "cozuldu"],
        "kapandi": ["inceleniyor", "cozuldu", "kapandi"],
    }
    for fi, baslik, tur, oncelik, durum in talepler:
        t = c.post(
            "/api/v1/talepler",
            {
                "firma_id": firmalar[fi]["id"],
                "baslik": baslik,
                "tur": tur,
                "oncelik": oncelik,
                "talep_eden_ad": "Firma yetkilisi",
                "aciklama": "Demo müşteri talebi.",
            },
        )
        for hedef in yol[durum]:
            c.patch(f"/api/v1/talepler/{t['id']}/durum", {"durum": hedef})
    print("  CRM: 6 firma + 6 sözleşme + 7 talep")


def dys(c: Istemci) -> None:
    belgeler = [
        ("Kalite El Kitabı", "Kalite", "kalite-el-kitabi", 2),
        ("İSG Acil Durum Prosedürü", "İSG", "isg-acil-durum", 1),
        ("CNC-1 Bakım Talimatı", "Bakım", "cnc-1-bakim", 2),
        ("Müşteri Sözleşme Şablonu", "Sözleşme", "sozlesme-sablonu", 1),
    ]
    for ad, kategori, dosya, surum_sayisi in belgeler:
        b = c.post("/api/v1/belgeler", {"ad": ad, "kategori": kategori, "aciklama": "Demo belgesi"})
        for s in range(1, surum_sayisi + 1):
            icerik = f"%PDF-1.4\n% FabrikaOS demo belgesi: {ad} v{s}\n".encode() + bytes(
                rng.randbytes(256)
            )
            r = c.http.post(
                f"/api/v1/belgeler/{b['id']}/surumler",
                files={"dosya": (f"{dosya}-v{s}.pdf", icerik, "application/pdf")},
                data={"aciklama": f"Sürüm {s}"},
                headers=c._basliklar(),
            )
            if r.status_code >= 400:
                raise RuntimeError(f"belge yükleme -> {r.status_code}: {r.text[:200]}")
    print("  DYS: 4 belge (6 sürüm, MinIO)")


def duyurular(c: Istemci) -> None:
    tanimlar = [
        (
            "Cumartesi planlı elektrik kesintisi",
            "uyari",
            "Cumartesi 06:00-10:00 arası trafo bakımı yapılacaktır.",
            True,
        ),
        (
            "Yeni İSG eğitim takvimi yayınlandı",
            "bilgi",
            "Temmuz ayı eğitim oturumları İK panosunda.",
            True,
        ),
        (
            "PRES-1 hattı geçici olarak devre dışı",
            "kritik",
            "Hidrolik pompa arızası; iş emirleri PRES-2'ye yönlendirildi.",
            True,
        ),
        ("Yemekhane menüsü güncellendi", "bilgi", "Yaz menüsü pazartesi başlıyor.", True),
        ("Yıl sonu envanter sayımı (taslak)", "uyari", "Planlama devam ediyor.", False),
    ]
    for baslik, onem, icerik, yayinla in tanimlar:
        d = c.post(
            "/api/v1/duyurular",
            {"baslik": baslik, "onem": onem, "icerik": icerik, "bitis_tarihi": _gun(-30)},
        )
        if yayinla:
            c.post(f"/api/v1/duyurular/{d['id']}/yayinla", {})
    print("  duyurular: 5 (4 yayında)")


# ---------------------------------------------------------------- ana akış


# ------------------------------------------------ S24 / Zekâ / demo tazeliği (2026-09-26)
#
# Seed ilk yazıldığında vardiya/duruş, ürün/reçete, izlenebilirlik ve rapor modülleri yoktu;
# bu ekranlar demo tenant'ta boş açılıyordu. Ayrıca zaman serisi seed anına sabitti: birkaç gün
# sonra kiosk ve "son 24 saat" göstergeleri sıfıra düşüyordu. Aşağıdaki adımlar hem tam seed'de
# hem de var olan tenant'ta (``tamamla``) çalışır; her biri kendi modülü boşsa veri girer.


def _liste(c: Istemci, yol: str) -> list[dict]:
    return list(c.get(yol) or [])


def _makineler_profilli(c: Istemci) -> list[dict]:
    profil = {t[0]: t[3] for t in MAKINE_TANIMLARI}
    kayitlar = _liste(c, "/api/v1/makineler?sayfa=1&adet=100")
    for m in kayitlar:
        m["profil"] = profil.get(m["kod"], "orta")
    return kayitlar


DURUS_NEDENLERI = [
    # (ad, sınıf, ağırlık) — ağırlık Pareto gerçekçi görünsün diye (birkaç neden baskın)
    ("Malzeme bekleme", "plansiz", 9),
    ("Mekanik arıza", "plansiz", 7),
    ("Kalıp / set-up değişimi", "planli", 6),
    ("Elektrik arızası", "plansiz", 3),
    ("Kalite kontrol beklemesi", "plansiz", 3),
    ("Planlı bakım", "planli", 2),
    ("Operatör yok", "plansiz", 1),
]


def vardiya_durus(c: Istemci, makineler: list[dict]) -> None:
    if not _liste(c, "/api/v1/vardiyalar"):
        for ad, bas, bit in [("Gündüz", "08:00", "20:00"), ("Gece", "20:00", "08:00")]:
            c.post("/api/v1/vardiyalar", {"ad": ad, "baslangic_saat": bas, "bitis_saat": bit})
        print("  vardiyalar: 2")
    if _liste(c, "/api/v1/durus-kayitlari?sayfa=1&adet=1"):
        return
    nedenler = [
        (c.post("/api/v1/durus-nedenleri", {"ad": ad, "sinif": sinif}), agirlik)
        for ad, sinif, agirlik in DURUS_NEDENLERI
    ]
    havuz = [n for n, agirlik in nedenler for _ in range(agirlik)]
    # Düşük OEE profilli makineler daha sık durur.
    agirlik_profil = {"dusuk": 4, "orta": 2}
    makine_havuzu = [m for m in makineler for _ in range(agirlik_profil.get(m["profil"], 1))]
    simdi = datetime.now(UTC)
    n = 0
    for _ in range(34):
        neden = rng.choice(havuz)
        m = rng.choice(makine_havuzu)
        bas = simdi - timedelta(days=rng.uniform(0.3, 14), minutes=rng.randint(0, 59))
        sure = rng.randint(12, 95) if neden["sinif"] == "plansiz" else rng.randint(20, 60)
        c.post(
            "/api/v1/durus-kayitlari",
            {
                "makine_id": m["id"],
                "neden_id": neden["id"],
                "baslangic": bas.isoformat(),
                "bitis": (bas + timedelta(minutes=sure)).isoformat(),
                "aciklama": f"{m['kod']} — {neden['ad'].lower()}",
            },
        )
        n += 1
    print(f"  duruş: {len(nedenler)} neden + {n} kayıt")


# (kod, ad, birim, açıklama, [(malzeme_kod, miktar)], makine_kod, iş emri miktarı, hedef durum)
URUNLER = [
    (
        "BRK-120",
        "Beyaz eşya montaj braketi",
        "adet",
        "Buzdolabı arka panel braketi — 2 mm DKP, toz boyalı.",
        [("SAC-2MM", 0.42), ("CIVATA-M8", 2), ("BOYA-RAL7016", 0.03)],
        "ABKANT-1",
        150,
        "kapandi",
    ),
    (
        "KBN-608",
        "Elektrik pano kabini 600×800",
        "adet",
        "Duvar tipi pano gövdesi — 3 mm DKP, profil iskelet, kolili sevk.",
        [
            ("SAC-3MM", 14),
            ("PROFIL-40", 3.2),
            ("CIVATA-M8", 16),
            ("BOYA-RAL7016", 0.9),
            ("AMBALAJ-KOLI", 1),
        ],
        "MONTAJ-1",
        4,
        "kapandi",
    ),
    (
        "SAS-40",
        "Kaynaklı taşıyıcı şase",
        "adet",
        "40×40 kutu profil şase — robot kaynak, argon koruma gazı.",
        [("PROFIL-40", 6.5), ("ELEKTROT-308", 0.25), ("GAZ-ARGON", 0.05), ("BOYA-RAL7016", 0.6)],
        "KAYNAK-1",
        3,
        "devam_ediyor",
    ),
]


def urun_recete_uretim(c: Istemci, makineler: list[dict], admin_id: int) -> None:
    """Ürün + reçete + lotlu üretim iş emri. Kapanan iş emri reçeteyi stoktan düşer (BOM
    patlatma); lot, izlenebilirlik ekranında iş emri → makine → malzeme zinciri olur."""
    if _liste(c, "/api/v1/urunler?sayfa=1&adet=1"):
        return
    malzeme = {m["kod"]: m for m in _liste(c, "/api/v1/malzemeler?sayfa=1&adet=100")}
    makine = {m["kod"]: m for m in makineler}
    yol = {
        "devam_ediyor": ["atandi", "devam_ediyor"],
        "kapandi": ["atandi", "devam_ediyor", "kapandi"],
    }
    for i, (kod, ad, birim, aciklama, kalemler, mkod, miktar, durum) in enumerate(URUNLER):
        urun = c.post(
            "/api/v1/urunler", {"kod": kod, "ad": ad, "birim": birim, "aciklama": aciklama}
        )
        c.put(
            f"/api/v1/urunler/{urun['id']}/recete",
            {
                "ad": f"{kod} standart reçete",
                "kalemler": [
                    {"malzeme_id": malzeme[mk]["id"], "miktar": mkt} for mk, mkt in kalemler
                ],
            },
        )
        lot = f"LOT-{datetime.now(UTC):%y%m}-{kod}"
        ie = c.post(
            "/api/v1/is-emirleri",
            {
                "baslik": f"Üretim: {ad} × {miktar}",
                "makine_id": makine[mkod]["id"],
                "oncelik": "orta",
                "aciklama": f"Müşteri siparişi — lot {lot}.",
                "urun_id": urun["id"],
                "miktar": miktar,
                "lot_no": lot,
                "hedef_tarih": _gun(-(i + 2), 17),
            },
        )
        for hedef in yol[durum]:
            govde: dict[str, Any] = {"durum": hedef}
            if hedef == "atandi":
                govde["atanan_kullanici_id"] = admin_id
            c.patch(f"/api/v1/is-emirleri/{ie['id']}/durum", govde)
    print(f"  ürün + reçete + lotlu üretim emri: {len(URUNLER)}")


# S30 planlama demosu: "şimdi"ye göreli teslimler (saat), tohum hangi saatte koşarsa koşsun
# aynı üç durum oluşur. LAZER-1: iki iş 30 saat sürüyor, ikincisinin teslimi 24 saat sonra →
# hiçbir sırayla yetişmez (kapasite aşımı). MONTAJ-1: acil iş (20 sa sonra teslim) elle sırayla
# ikinci sıraya itilir → sıra kaynaklı gecikme. Diğerleri miktar × çevrim süresinden tahminle.
PLAN_ISLERI = [
    # (başlık, makine, öncelik, teslim_saat, miktar, ürün_kod | None, elle_süre_dk, elle_sıra)
    ("Sipariş kesimi: KBN-608 yan panel × 400", "LAZER-1", "yuksek", 20, 400, "KBN-608", 600, None),
    (
        "Sipariş kesimi: BRK-120 sac açınım × 1500",
        *("LAZER-1", "orta", 24, 1500, "BRK-120", 1200, None),
    ),
    (
        "Pano kabini montajı × 60 (acil sevkiyat)",
        *("MONTAJ-1", "kritik", 20, 60, "KBN-608", 1000, None),
    ),
    ("Braket alt montajı × 800", "MONTAJ-1", "orta", 72, 800, "BRK-120", 1000, 1),
    ("Büküm: BRK-120 × 600", "ABKANT-1", "orta", 40, 600, "BRK-120", None, None),
    ("Büküm: KBN-608 kapak × 120", "ABKANT-1", "orta", 64, 120, "KBN-608", None, None),
    ("Toz boya: pano gövdesi × 60", "BOYA-1", "yuksek", 48, 60, "KBN-608", None, None),
    ("Mil işleme × 240", "CNC-1", "orta", 30, 240, None, None, None),
    ("Flanş delik delme × 180", "CNC-1", "dusuk", 56, 180, None, None, None),
]


def planlama(c: Istemci, makineler: list[dict]) -> None:
    # İş başına idempotent: yarıda kalan bir koşu tekrarlanınca eksikler tamamlanır.
    mevcut = {ie["baslik"]: ie for ie in _liste(c, "/api/v1/is-emirleri?sayfa=1&adet=100")}
    makine = {m["kod"]: m for m in makineler}
    simdi = datetime.now(UTC).replace(second=0, microsecond=0)
    yeni = 0
    for baslik, mkod, oncelik, saat, miktar, ukod, sure, sira in PLAN_ISLERI:
        if baslik in mevcut:
            continue
        yeni += 1
        govde: dict[str, Any] = {
            "baslik": baslik,
            "makine_id": makine[mkod]["id"],
            "oncelik": oncelik,
            "aciklama": "Demo üretim emri — planlama çizelgesi.",
            "miktar": miktar,
            "hedef_tarih": (simdi + timedelta(hours=saat)).isoformat(),
        }
        # Operasyon işi (kesim/büküm/boya): ürün bağlanmaz. S24'te ürün + miktar taşıyan iş emri
        # kapanırken reçeteyi stoktan düşer; aynı ürünün her operasyonu düşerse tüketim katlanır
        # (S31 MRP'de "ayrılmış" da katlanıyordu, 2026-11-01). Ürün yalnız açıklamada anılır.
        if ukod:
            govde["aciklama"] = f"Demo operasyon işi ({ukod}) — planlama çizelgesi."
        ie = c.post("/api/v1/is-emirleri", govde)
        if sure is not None or sira is not None:
            c.put(f"/api/v1/is-emirleri/{ie['id']}/plan", {"sure_dk": sure, "elle_sira": sira})
    if yeni:
        print(f"  planlama: {yeni} üretim emri")


def satis(c: Istemci, makineler: list[dict]) -> None:
    """S31: satış temsilcisi sipariş açar, satış onaylayan onaylar (görev ayrımı) → MRP üretim
    emri ve eksik malzeme için satınalma talebi açar. Bir sipariş taslak kalır (MRP önizlemesi)."""
    if _liste(c, "/api/v1/satis-siparisleri?sayfa=1&adet=1"):
        return
    for eposta, ad, roller in SATIS_KULLANICILARI:  # var olan tenant: kullanıcılar eksikse aç
        try:
            c.post(
                "/api/v1/kullanicilar",
                {"eposta": eposta, "parola": "Demo1234!", "ad_soyad": ad, "roller": roller},
            )
        except RuntimeError as e:
            if "409" not in str(e):
                raise
    firmalar = _liste(c, "/api/v1/firmalar?sayfa=1&adet=100")
    musteriler = [f for f in firmalar if f["tip"] in ("musteri", "her_ikisi")]
    urun = {u["kod"]: u for u in _liste(c, "/api/v1/urunler?sayfa=1&adet=100")}
    makine = {m["kod"]: m for m in makineler}
    if len(musteriler) < 2 or not {"BRK-120", "KBN-608"} <= set(urun):
        print("  satış: müşteri/ürün eksik, atlandı")
        return
    temsilci, onayci = _onayci(c, "satis@demo.test"), _onayci(c, "satis.onay@demo.test")
    s1 = temsilci.post(
        "/api/v1/satis-siparisleri",
        {
            "firma_id": musteriler[0]["id"],
            "teslim_tarihi": _tarih(-10),
            "makine_id": makine["MONTAJ-1"]["id"],
            "aciklama": "Pano kabini çerçeve sözleşmesi, 1. çağrı.",
            "kalemler": [{"urun_id": urun["KBN-608"]["id"], "miktar": "40", "birim_fiyat": "4850"}],
        },
    )
    onayci.post(f"/api/v1/satis-siparisleri/{s1['id']}/onayla", {})
    temsilci.post(
        "/api/v1/satis-siparisleri",
        {
            "firma_id": musteriler[1]["id"],
            "teslim_tarihi": _tarih(-21),
            "makine_id": makine["ABKANT-1"]["id"],
            "aciklama": "Beyaz eşya montaj braketi, çeyrek siparişi.",
            "kalemler": [
                {"urun_id": urun["BRK-120"]["id"], "miktar": "1200", "birim_fiyat": "38.5"},
                {"urun_id": urun["KBN-608"]["id"], "miktar": "15", "birim_fiyat": "4850"},
            ],
        },
    )
    print("  satış: 2 sipariş (1 onaylı → MRP tetiği, 1 taslak)")


# Demo fabrikanın iki tesisi (coğrafi site haritası, S-VB): kesim/büküm/talaşlı imalat
# Bursa'da, kaynak/pres/montaj/boya Gebze'de. Aynı tesisteki makineler küçük ofsetle dağılır.
TESISLER = {
    "Bursa": (40.2466, 28.9480, {"Kesim", "Büküm", "Talaşlı İmalat"}),
    "Gebze": (40.8120, 29.4380, {"Kaynak", "Pres", "Montaj", "Boya"}),
}


def makine_konumlari(c: Istemci, makineler: list[dict]) -> None:
    if any(m.get("enlem") is not None for m in makineler):
        return
    bolge = {t[0]: t[6] for t in MAKINE_TANIMLARI}
    n = 0
    for i, m in enumerate(makineler):
        for enlem, boylam, bolgeler in TESISLER.values():
            if bolge.get(m["kod"]) in bolgeler:
                c.patch(
                    f"/api/v1/makineler/{m['id']}",
                    {
                        "enlem": round(enlem + (i % 4) * 0.0009, 5),
                        "boylam": round(boylam + (i // 4) * 0.0011, 5),
                    },
                )
                n += 1
                break
    print(f"  makine konumları: {n} (Bursa + Gebze tesisleri)")


def lot_uretim_kayitlari(c: Istemci, makineler: list[dict]) -> None:
    """Lotlu iş emrinin üretimini o lotla kaydeder: izlenebilirlik zinciri iş emri →
    tüketilen malzeme → **üretim kaydı** olarak tamamlanır (yoksa son halka boş kalıyordu)."""
    makine = {m["id"]: m for m in makineler}
    emirler = [
        e
        for e in _liste(c, "/api/v1/is-emirleri?sayfa=1&adet=100")
        if e.get("lot_no") and e.get("durum") in ("devam_ediyor", "kapandi")
    ]
    n = 0
    for e in emirler:
        zincir = c.get(f"/api/v1/izlenebilirlik?lot={e['lot_no']}") or {}
        if zincir.get("uretim"):
            continue
        m = makine.get(e["makine_id"])
        hedef = float(e.get("miktar") or 0)
        if m is None or hedef <= 0:
            continue
        # Kapanan emir hedefin tamamını, devam eden yarısını üretmiş olsun (%1-2 fire).
        uretilen = hedef if e["durum"] == "kapandi" else max(1.0, round(hedef / 2))
        toplam = int(round(uretilen * 1.015)) if uretilen >= 50 else int(uretilen)
        c.post(
            "/api/v1/uretim-verileri",
            {
                "makine_id": m["id"],
                "zaman": _gun(1, 14),
                "vardiya": "Gündüz",
                "planlanan_sure_dk": 480,
                "durus_sure_dk": rng.randint(15, 40),
                "toplam_adet": toplam,
                "saglam_adet": int(uretilen),
                "ideal_cevrim_sn": 60,
                "lot_no": e["lot_no"],
            },
        )
        n += 1
    if n:
        print(f"  lot üretim kayıtları: {n}")


def raporlar(c: Istemci) -> None:
    if _liste(c, "/api/v1/raporlar?sayfa=1&adet=1"):
        return
    for tur, bicim, gun in [("uretim", "pdf", 14), ("stok", "xlsx", 30), ("kalite", "pdf", 30)]:
        c.post("/api/v1/raporlar", {"tur": tur, "bicim": bicim, "gun": gun})
    print("  raporlar: 3 (arka planda üretilir, MinIO)")


def ai_egit(c: Istemci) -> None:
    """Modelleri güncel veriyle yeniden eğitir (tahmin ekranı taze veriye dayansın)."""
    # /egit 202 döner, eğitim arka planda biter: "başlatıldı" "eğitildi" değildir. Her kaydın
    # sonucunu bekleyip gerçeği yaz (ör. nesne deposu kapalıysa model kaydedilemez → başarısız).
    baslatilan: dict[str, int] = {}
    for tur in ["kestirimci_bakim", "anomali", "oee", "stok"]:
        try:
            baslatilan[tur] = c.post("/api/v1/tahmin/egit", {"tur": tur})["id"]
        except RuntimeError as exc:
            print(f"  ! {tur} eğitimi başlatılamadı: {exc}")
    egitilen = []
    son = time.monotonic() + 180
    for tur, kayit_id in baslatilan.items():
        kayit: dict[str, Any] = {}
        while time.monotonic() < son:
            kayitlar = c.get(f"/api/v1/tahmin/modeller?tur={tur}") or []
            kayit = next((k for k in kayitlar if k["id"] == kayit_id), {})
            if kayit.get("durum") != "egitiliyor":
                break
            time.sleep(1)
        if kayit.get("durum") == "hazir":
            egitilen.append(tur)
        else:  # yetersiz veri ya da depo hatası: model "başarısız" kalır, seed durmaz
            neden = kayit.get("hata") or "süre doldu, hâlâ eğitiliyor"
            print(f"  ! {tur} eğitilemedi: {neden[:160]}")
    print(f"  AI modelleri eğitildi: {', '.join(egitilen) or '-'}")


def yonetici_adi(c: Istemci, ben: dict) -> None:
    """Provizyon yöneticiyi "Tenant Yöneticisi" adıyla açar; pano "Tekrar hoş geldiniz,
    Tenant Yöneticisi" diyordu. Demo yöneticisine bir kişi adı verilir."""
    if ben.get("ad_soyad") in (None, "", "Tenant Yöneticisi"):
        c.patch(f"/api/v1/kullanicilar/{ben['id']}", {"ad_soyad": "Kerem Aydın"})
        print("  yönetici adı: Kerem Aydın")


def _son_zaman(c: Istemci, yol: str) -> datetime | None:
    kayit = _liste(c, f"{yol}?sayfa=1&adet=1&siralama=zaman&yon=desc")
    return datetime.fromisoformat(kayit[0]["zaman"]) if kayit else None


# ------------------------------------------------ S25 tedarik zinciri (2026-10-31)
#
# Depo/lokasyon, transfer, sayım ve satınalma siparişi → teslim alma ekranları demo tenant'ta
# boş açılıyordu. Var olan tenant'ta da çalışır; sipariş varsa hiçbir şey yazmaz.


def tedarik_zinciri(c: Istemci) -> None:
    if _liste(c, "/api/v1/satinalma-siparisleri"):
        return
    onay = _onayci(c, "satinalma.onay@demo.test")
    depolar = _liste(c, "/api/v1/depolar")
    ana = next(d for d in depolar if d["kod"] == "ANA")
    genel = next(lok for lok in ana["lokasyonlar"] if lok["kod"] == "GENEL")
    mevcut = {lok["kod"]: lok["id"] for d in depolar for lok in d["lokasyonlar"]}
    loklar: dict[str, int] = {}
    for kod, ad in [
        ("RAF-A-01", "Hammadde rafı A1"),
        ("RAF-B-02", "Yarı mamul rafı B2"),
        ("SEVK", "Sevkiyat alanı"),
    ]:
        loklar[kod] = (
            mevcut.get(kod)
            or c.post("/api/v1/lokasyonlar", {"depo_id": ana["id"], "kod": kod, "ad": ad})["id"]
        )
    if not any(d["kod"] == "YDK" for d in depolar):
        ydk = c.post(
            "/api/v1/depolar",
            {"kod": "YDK", "ad": "Yedek parça deposu", "adres": "B blok zemin kat"},
        )
        loklar["YDK-01"] = c.post(
            "/api/v1/lokasyonlar", {"depo_id": ydk["id"], "kod": "YDK-01", "ad": "Rulman dolabı"}
        )["id"]

    # Genel alandaki stoğun bir kısmı raflara taşınır (iki bacaklı transfer).
    bakiyeler = _liste(c, f"/api/v1/stok-bakiyeleri?lokasyon_id={genel['id']}")
    for b, hedef in zip(
        bakiyeler[:6],
        ["RAF-A-01", "RAF-A-01", "RAF-B-02", "RAF-B-02", "SEVK", "RAF-A-01"],
        strict=False,
    ):
        miktar = round(b["miktar"] * 0.4, 3)
        if miktar > 0:
            c.post(
                "/api/v1/stok-transferleri",
                {
                    "malzeme_id": b["malzeme_id"],
                    "kaynak_lokasyon_id": genel["id"],
                    "hedef_lokasyon_id": loklar[hedef],
                    "miktar": miktar,
                    "aciklama": "Raf düzeni",
                },
            )

    # Rafta açık bir sayım: bir satır eksik, bir satır tam (onay ayrı kullanıcıyı bekler).
    raf = _liste(c, f"/api/v1/stok-bakiyeleri?lokasyon_id={loklar['RAF-A-01']}")
    if raf:
        sayim = c.post(
            "/api/v1/sayimlar", {"lokasyon_id": loklar["RAF-A-01"], "aciklama": "Ay sonu sayımı"}
        )
        for i, b in enumerate(raf[:3]):
            fark = -2 if i == 0 else 0
            c.put(
                f"/api/v1/sayimlar/{sayim['id']}/satirlar",
                {"malzeme_id": b["malzeme_id"], "sayilan_miktar": max(b["miktar"] + fark, 0)},
            )
        c.post(f"/api/v1/sayimlar/{sayim['id']}/gonder", {})

    # Siparişler: onaylı talepten; biri gecikmiş ve kısmi, biri zamanında tamam.
    firmalar = _liste(c, "/api/v1/firmalar?tip=tedarikci&sayfa=1&adet=20")
    if not firmalar:
        print("  tedarik zinciri: tedarikçi firma yok, sipariş atlandı")
        return
    talepler = [
        t
        for t in _liste(c, "/api/v1/satinalma-talepleri?sayfa=1&adet=100")
        if t["durum"] == "onaylandi"
    ]
    if len(talepler) < 2:
        malzemeler = _liste(c, "/api/v1/malzemeler?sayfa=1&adet=20")
        m = malzemeler[2]
        t = c.post(
            "/api/v1/satinalma-talepleri",
            {
                "baslik": "Profil ve boru ikmali",
                "aciklama": "Demo talebi",
                "para_birimi": "TRY",
                "kalemler": [
                    {
                        "malzeme_id": m["id"],
                        "miktar": 120,
                        "birim": m["birim"],
                        "tahmini_birim_fiyat": 64.0,
                    }
                ],
            },
        )
        c.post(f"/api/v1/satinalma-talepleri/{t['id']}/gonder", {})
        onay.post(f"/api/v1/satinalma-talepleri/{t['id']}/onayla", {})
        talepler.append(c.get(f"/api/v1/satinalma-talepleri/{t['id']}"))
    bugun = datetime.now(UTC)
    gecikmis = c.post(
        "/api/v1/satinalma-siparisleri",
        {
            "talep_id": talepler[0]["id"],
            "tedarikci_firma_id": firmalar[0]["id"],
            "beklenen_teslim_tarihi": (bugun - timedelta(days=2)).date().isoformat(),
            "aciklama": "Sac ikmali, iki partide teslim",
            "kalemler": [
                {"talep_kalemi_id": k["id"], "fazla_teslim_toleransi_yuzde": 5}
                for k in c.get(f"/api/v1/satinalma-talepleri/{talepler[0]['id']}")["kalemler"]
            ],
        },
    )
    ilk = gecikmis["kalemler"][0]
    c.post(
        f"/api/v1/satinalma-siparisleri/{gecikmis['id']}/teslim-al",
        {
            "irsaliye_no": "IRS-2026-0141",
            # Fiili tarih verilmez (= şimdi): sipariş bugün açıldığı için geçmiş bir an,
            # yerel saat 20:00'den önce sipariş gününden önceye düşüp reddediliyordu (§4b).
            # Gecikme yine görünür: beklenen teslim iki gün önceydi.
            "lokasyon_id": loklar["RAF-A-01"],
            "kalemler": [{"siparis_kalemi_id": ilk["id"], "miktar": round(ilk["miktar"] * 0.6, 3)}],
        },
    )
    zamaninda = c.post(
        "/api/v1/satinalma-siparisleri",
        {
            "talep_id": talepler[1]["id"],
            "tedarikci_firma_id": firmalar[-1]["id"],
            "beklenen_teslim_tarihi": (bugun + timedelta(days=3)).date().isoformat(),
        },
    )
    c.post(
        f"/api/v1/satinalma-siparisleri/{zamaninda['id']}/teslim-al",
        {
            "irsaliye_no": "IRS-2026-0147",
            "kalemler": [
                {"siparis_kalemi_id": k["id"], "miktar": k["miktar"]} for k in zamaninda["kalemler"]
            ],
        },
    )
    # Siparişsiz gelen mal: hızlı kabulle stoğa girer, eşleşmeyi bekler.
    m = gecikmis["kalemler"][-1]
    c.post(
        "/api/v1/stok-hareketleri",
        {
            "malzeme_id": m["malzeme_id"],
            "tur": "giris",
            "miktar": 40,
            "kaynak": "IRS-2026-0152",
            "hizli_kabul": True,
            "aciklama": "Sabah gelen parti, sipariş eşleşmesi bekliyor",
        },
    )
    print("  tedarik zinciri: lokasyonlar, transfer, sayım, 2 sipariş, 1 hızlı kabul")


def kalite_olgunluk(c: Istemci) -> None:
    """S26-A: ölçüm cihazları + kalibrasyon, kontrol planı, SPC ölçümleri (son noktalarda kayma)."""
    if _liste(c, "/api/v1/olcum-cihazlari"):
        return
    cihazlar = [
        ("OC-001", "Dijital kumpas 0–150 mm", "Kumpas", "Son kontrol", 365, 40, "uygun"),
        ("OC-002", "Mikrometre 0–25 mm", "Mikrometre", "CNC-2", 180, 170, "ayarlandi"),
        ("OC-003", "Komparatör saat", "Komparatör", "Kalite lab", 365, None, None),
    ]
    kimlik: dict[str, int] = {}
    for kod, ad, tur, konum, periyot, gun_once, sonuc in cihazlar:
        ch = c.post(
            "/api/v1/olcum-cihazlari",
            {"kod": kod, "ad": ad, "tur": tur, "konum": konum, "kalibrasyon_periyodu_gun": periyot},
        )
        kimlik[kod] = ch["id"]
        if gun_once is not None:
            c.post(
                f"/api/v1/olcum-cihazlari/{ch['id']}/kalibrasyonlar",
                {
                    "tarih": _tarih(gun_once),
                    "sonuc": sonuc,
                    "sertifika_no": f"KAL-{kod}",
                    "kurum": "Akredite kalibrasyon lab.",
                },
            )
    plan = c.post(
        "/api/v1/kontrol-planlari",
        {
            "ad": "Mil işleme – son kontrol",
            "operasyon": "CNC tornalama",
            "karakteristikler": [
                {
                    "ad": "Mil çapı",
                    "birim": "mm",
                    "nominal": 25.0,
                    "alt_tolerans": 24.95,
                    "ust_tolerans": 25.05,
                    "alt_grup_boyutu": 5,
                    "cihaz_id": kimlik["OC-001"],
                },
                {
                    "ad": "Toplam boy",
                    "birim": "mm",
                    "nominal": 120.0,
                    "alt_tolerans": 119.8,
                    "ust_tolerans": 120.2,
                    "alt_grup_boyutu": 4,
                    "cihaz_id": kimlik["OC-001"],
                },
                {
                    "ad": "Yüzey pürüzlülüğü Ra",
                    "birim": "µm",
                    "ust_tolerans": 1.6,
                    "alt_grup_boyutu": 3,
                    "cihaz_id": kimlik["OC-003"],
                },
            ],
        },
    )
    cap, boy, _ra = plan["karakteristikler"]
    for i in range(25):
        kayma = 0.012 if i >= 21 else 0.0  # son dört alt grupta takım aşınması
        degerler = [round(rng.gauss(25.0 + kayma, 0.006), 4) for _ in range(5)]
        c.post(f"/api/v1/karakteristikler/{cap['id']}/olcumler", {"degerler": degerler})
        if i == 19:
            c.post(f"/api/v1/karakteristikler/{cap['id']}/limitleri-sabitle", {})
    for _ in range(12):
        degerler = [round(rng.gauss(120.02, 0.03), 3) for _ in range(4)]
        c.post(f"/api/v1/karakteristikler/{boy['id']}/olcumler", {"degerler": degerler})
    print("  kalite olgunluğu: 3 cihaz, 1 plan, 37 alt grup")


def isg_ik_olgunluk(c: Istemci) -> None:
    """S26-B: org şeması, eğitim + KKD gereksinimleri, eğitimler, KKD teslimleri, tatbikat,
    işe giriş listesi, kazadan CAPA."""
    if _liste(c, "/api/v1/isg/tatbikatlar"):
        return
    personel = {p["sicil_no"]: p for p in _liste(c, "/api/v1/personeller")}
    if "P-000" not in personel:
        personel["P-000"] = c.post(
            "/api/v1/personeller",
            {
                "sicil_no": "P-000",
                "ad": "Kerem",
                "soyad": "Aydın",
                "departman": "Yönetim",
                "unvan": "Genel Müdür",
                "ise_giris_tarihi": _tarih(365 * 9),
                "dogum_tarihi": "1978-04-12",
            },
        )
    pid = {s: p["id"] for s, p in personel.items()}
    org = {
        "P-001": "P-000",
        "P-003": "P-000",
        "P-004": "P-000",
        "P-005": "P-000",
        "P-006": "P-000",
        "P-007": "P-000",
        "P-010": "P-000",
        "P-008": "P-001",
        "P-009": "P-001",
        "P-002": "P-007",
    }
    for ast, ust in org.items():
        if ast in pid and ust in pid:
            c.put(f"/api/v1/personeller/{pid[ast]}/yonetici", {"yonetici_id": pid[ust]})

    for dep, konu in [
        ("", "temel_isg"),
        ("Üretim", "yuksekte_calisma"),
        ("Üretim", "is_makinesi"),
        ("Bakım", "elektrik"),
        ("Depo", "is_makinesi"),
    ]:
        c.post("/api/v1/isg/gereksinimler/egitim", {"departman": dep, "ad": konu})
    for dep, kkd in [
        ("Üretim", "Baret"),
        ("Üretim", "İş ayakkabısı"),
        ("Üretim", "Koruyucu gözlük"),
        ("Bakım", "İş ayakkabısı"),
        ("Bakım", "Yalıtkan eldiven"),
        ("Depo", "İş ayakkabısı"),
    ]:
        c.post("/api/v1/isg/gereksinimler/kkd", {"departman": dep, "ad": kkd})

    herkes = [pid[s] for s in pid if s not in ("P-010",)]
    egitimler = [
        ("temel_isg", "Temel İSG eğitimi (yıllık tekrar)", 300, 12, 8, herkes),
        (
            "is_makinesi",
            "Forklift ve iş makinesi güvenliği",
            350,
            12,
            4,
            [pid["P-001"], pid["P-008"], pid["P-002"]],
        ),
        ("yuksekte_calisma", "Yüksekte çalışma", 400, 12, 4, [pid["P-008"]]),
        ("elektrik", "Elektrik güvenliği (LOTO)", 90, 24, 6, [pid["P-004"]]),
        ("ilk_yardim", "İlk yardım sertifika programı", 200, 36, 16, [pid["P-003"], pid["P-005"]]),
    ]
    for konu, baslik, gun_once, ay, saat, katilim in egitimler:
        c.post(
            "/api/v1/isg/egitimler",
            {
                "konu": konu,
                "baslik": baslik,
                "tarih": _tarih(gun_once),
                "gecerlilik_ay": ay,
                "sure_saat": saat,
                "egitmen": "OSGB İSG uzmanı",
                "personel_idler": katilim,
            },
        )
    for sicil, kkdler in [
        ("P-001", ["Baret", "İş ayakkabısı", "Koruyucu gözlük"]),
        ("P-008", ["Baret", "İş ayakkabısı"]),
        ("P-004", ["İş ayakkabısı"]),
        ("P-002", ["İş ayakkabısı"]),
    ]:
        for kkd in kkdler:
            c.post(
                "/api/v1/zimmetler",
                {
                    "personel_id": pid[sicil],
                    "demirbas": kkd,
                    "kategori": "kkd",
                    "zimmet_tarihi": _tarih(120),
                },
            )

    c.post(
        "/api/v1/isg/tatbikatlar",
        {
            "tur": "deprem",
            "tarih": _tarih(300),
            "yer": "Tüm tesis",
            "katilimci_sayisi": 46,
            "tahliye_suresi_sn": 312,
            "bulgular": "Toplanma alanı tabelası arka girişten görünmüyor.",
            "sonraki_tarih": _tarih(65),
        },
    )
    c.post(
        "/api/v1/isg/tatbikatlar",
        {
            "tur": "yangin",
            "tarih": _tarih(120),
            "yer": "Üretim holü",
            "katilimci_sayisi": 38,
            "tahliye_suresi_sn": 214,
            "bulgular": "B kapısı kilitliydi; anahtar güvenlikte.",
            "sonraki_tarih": _tarih(-60),
        },
    )

    liste = c.post(f"/api/v1/personeller/{pid['P-009']}/kontrol-listeleri", {"tur": "giris"})
    for madde in liste["maddeler"][:4]:
        c.put(
            f"/api/v1/kontrol-listeleri/{liste['id']}/maddeler/{madde['anahtar']}", {"tamam": True}
        )

    kazalar = _liste(c, "/api/v1/is-kazalari")
    agir = next((k for k in kazalar if k["agirlik"] in ("agir", "orta")), None)
    if agir is not None:
        c.post(f"/api/v1/is-kazalari/{agir['id']}/capa", {})
    print("  İSG + İK olgunluğu: org, 5 eğitim, 6 KKD gereksinimi, 2 tatbikat, giriş listesi")


def tazele(c: Istemci, makineler: list[dict]) -> None:
    """Zaman serisini son kayıttan bugüne kadar uzatır (üretim vardiyaları + enerji).

    Başlamış her vardiya dilimi yazılır; böylece "son 24 saat" göstergeleri ve kiosk,
    seed'in ne zaman çalıştığından bağımsız olarak dolu kalır.
    """
    simdi = datetime.now(UTC)
    son = _son_zaman(c, "/api/v1/uretim-verileri")
    if son is not None:
        son_kayitlar = _liste(c, "/api/v1/uretim-verileri?sayfa=1&adet=100&siralama=zaman&yon=desc")
        cevrim = {k["makine_id"]: k["ideal_cevrim_sn"] for k in reversed(son_kayitlar)}
        n = 0
        gun = son.replace(hour=0, minute=0, second=0, microsecond=0)
        while gun <= simdi:
            for vardiya, saat in VARDIYA_SAATLERI:
                t = gun.replace(hour=saat)
                if son < t <= simdi:
                    for m in makineler:
                        _uretim_kaydi(c, m, int(cevrim.get(m["id"], 45)), t.isoformat(), vardiya)
                        n += 1
            gun += timedelta(days=1)
        print(f"  üretim verisi tazelendi: +{n}")
    son_e = _son_zaman(c, "/api/v1/enerji-tuketimleri")
    if son_e is not None:
        n = 0
        t = son_e + timedelta(hours=2)
        while t <= simdi:
            taban = 42 if 7 <= t.hour <= 19 else 18
            c.post(
                "/api/v1/enerji-tuketimleri",
                {
                    "enerji_turu": "elektrik",
                    "tuketim": round(taban * rng.uniform(0.85, 1.2), 1),
                    "birim": "kWh",
                    "zaman": t.isoformat(),
                },
            )
            n += 1
            t += timedelta(hours=2)
        print(f"  enerji tazelendi: +{n}")


def finans(c: Istemci) -> None:
    """S29: satış/alış faturaları, tahsilat ve ödemeler; kimi vadesi geçmiş, biri onay bekliyor.

    Faturayı finans kullanıcısı hazırlar, mali işler yöneticisi keser (görev ayrımı); tahsilatı
    finans, firmaya ödemeyi mali işler girer.
    """
    if _liste(c, "/api/v1/faturalar"):
        return
    kullanicilar = {k["eposta"] for k in _liste(c, "/api/v1/kullanicilar")}
    for eposta, ad, rol in (
        ("finans@demo.test", "Selin Kaya", "finans"),
        ("mali.isler@demo.test", "Okan Yurt", "finans-onaylayan"),
    ):
        if eposta not in kullanicilar:
            c.post(
                "/api/v1/kullanicilar",
                {"eposta": eposta, "parola": "Demo1234!", "ad_soyad": ad, "roller": [rol]},
            )
    hazirlayan = _onayci(c, "finans@demo.test")
    mali = _onayci(c, "mali.isler@demo.test")

    firmalar = _liste(c, "/api/v1/firmalar")
    for i, f in enumerate(firmalar):
        if not f.get("vergi_no"):
            c.patch(
                f"/api/v1/firmalar/{f['id']}",
                {"vergi_no": f"99900{i:05d}", "vergi_dairesi": f"{f.get('il') or 'Merkez'} VD"},
            )
    musteriler = [f for f in firmalar if f["tip"] in ("musteri", "her_ikisi")]
    tedarikciler = [f for f in firmalar if f["tip"] in ("tedarikci", "her_ikisi")]
    if not musteriler or not tedarikciler:
        print("  finans: firma yok, atlandı")
        return

    # (firma, tür, gün önce, vade, kalemler [(açıklama, miktar, fiyat, kdv)], ödeme oranı, son)
    tanimlar = [
        (
            musteriler[0],
            "satis",
            95,
            30,
            [("Sac parça seti — Ağustos sevkiyatı", 1200, 38.5, 20)],
            1.0,
            "kes",
        ),
        (
            musteriler[0],
            "satis",
            64,
            30,
            [("Sac parça seti — Eylül sevkiyatı", 1500, 38.5, 20)],
            0.4,
            "kes",
        ),
        (
            musteriler[0],
            "satis",
            20,
            45,
            [("Kaynaklı montaj alt grubu", 300, 210.0, 20), ("Nakliye", 1, 4500, 20)],
            0.0,
            "kes",
        ),
        (
            musteriler[1 % len(musteriler)],
            "satis",
            75,
            30,
            [("Kapak paneli — boyalı", 2400, 22.75, 20)],
            0.0,
            "kes",
        ),
        (
            musteriler[1 % len(musteriler)],
            "satis",
            12,
            30,
            [("Kapak paneli — boyalı", 1800, 22.75, 20)],
            0.0,
            "kes",
        ),
        (
            musteriler[2 % len(musteriler)],
            "satis",
            40,
            60,
            [("Gövde işleme hizmeti", 80, 1650.0, 20)],
            0.5,
            "kes",
        ),
        (
            musteriler[2 % len(musteriler)],
            "satis",
            3,
            30,
            [("Prototip parça", 12, 3200.0, 20)],
            0.0,
            "onay",
        ),
        (musteriler[0], "satis", 1, 30, [("Numune sevkiyatı", 50, 41.0, 20)], 0.0, "taslak"),
        (tedarikciler[0], "alis", 80, 30, [("DKP sac 2 mm", 18000, 31.2, 20)], 1.0, "kes"),
        (tedarikciler[0], "alis", 35, 30, [("DKP sac 3 mm", 9000, 33.8, 20)], 0.5, "kes"),
        (
            tedarikciler[1 % len(tedarikciler)],
            "alis",
            50,
            45,
            [("Kare profil 40×40", 2500, 58.0, 20)],
            0.0,
            "kes",
        ),
        (
            tedarikciler[1 % len(tedarikciler)],
            "alis",
            8,
            30,
            [("Kaynak teli ve gaz", 1, 18750, 20)],
            0.0,
            "kes",
        ),
    ]
    sayac = {"kes": 0, "onay": 0, "taslak": 0, "odeme": 0}
    for firma, tur, gun_once, vade, kalemler, odeme_orani, son in tanimlar:
        f = hazirlayan.post(
            "/api/v1/faturalar",
            {
                "tur": tur,
                "firma_id": firma["id"],
                "fatura_tarihi": _tarih(gun_once),
                "vade_gun": vade,
                "kalemler": [
                    {
                        "aciklama": a,
                        "miktar": m,
                        "birim_fiyat": fy,
                        "kdv_orani": kdv,
                        "birim": "adet",
                    }
                    for a, m, fy, kdv in kalemler
                ],
                "aciklama": "Demo faturası",
            },
        )
        sayac[son] += 1
        if son == "taslak":
            continue
        hazirlayan.post(f"/api/v1/faturalar/{f['id']}/gonder", {})
        if son == "onay":
            continue
        f = mali.post(f"/api/v1/faturalar/{f['id']}/kes", {})
        if odeme_orani > 0:
            tutar = (
                round(f["genel_toplam"] * odeme_orani, 2) if odeme_orani < 1 else f["genel_toplam"]
            )
            kayit = hazirlayan if tur == "satis" else mali
            kayit.post(
                "/api/v1/odemeler",
                {
                    "tur": "tahsilat" if tur == "satis" else "odeme",
                    "firma_id": firma["id"],
                    "fatura_id": f["id"],
                    "tutar": tutar,
                    "tarih": _tarih(max(gun_once - vade // 2, 0)),
                    "yontem": "havale",
                },
            )
            sayac["odeme"] += 1
    print(
        f"  finans: {sayac['kes']} kesilmiş + {sayac['onay']} onay bekleyen + "
        f"{sayac['taslak']} taslak fatura, {sayac['odeme']} tahsilat/ödeme"
    )


DIS_PORTAL_KULLANICI = ("portal@demo.test", "Gökhan Erdem", ["dis-panel"])


def dis_portal(c: Istemci) -> None:
    """S18 dış portal: kurgusal müşteri temsilcisi, ilk müşteri firmaya bağlı ``dis-panel``
    kullanıcısı. /dis ekranı yalnız kendi firmasının taleplerini görür. Var olan tenant'ta
    kullanıcı varsa (409) dokunulmaz."""
    firmalar = _liste(c, "/api/v1/firmalar?sayfa=1&adet=100")
    musteri = next((f for f in firmalar if f["tip"] in ("musteri", "her_ikisi")), None)
    if musteri is None:
        return
    eposta, ad, roller = DIS_PORTAL_KULLANICI
    try:
        c.post(
            "/api/v1/kullanicilar",
            {
                "eposta": eposta,
                "parola": "Demo1234!",
                "ad_soyad": ad,
                "roller": roller,
                "firma_id": musteri["id"],
            },
        )
        print(f"  dış portal: {eposta} → {musteri['ad']}")
    except RuntimeError as e:
        if "409" not in str(e):
            raise


def tamamla(c: Istemci, ben: dict) -> None:
    """Var olan tenant: eksik modülleri doldur, zaman serisini bugüne getir, modelleri eğit."""
    m = _makineler_profilli(c)
    yonetici_adi(c, ben)
    tazele(c, m)
    vardiya_durus(c, m)
    urun_recete_uretim(c, m, ben["id"])
    planlama(c, m)
    satis(c, m)
    dis_portal(c)
    lot_uretim_kayitlari(c, m)
    makine_konumlari(c, m)
    tedarik_zinciri(c)
    kalite_olgunluk(c)
    isg_ik_olgunluk(c)
    finans(c)
    raporlar(c)
    ai_egit(c)


async def provizyonla(slug: str, ad: str, eposta: str, parola: str) -> None:
    from app.control_plane.provizyon import tenant_provizyonla

    # Demo tüm modülleri ve 8 kullanıcıyı gösterir: "deneme" planının 5 koltuğu ve modül
    # kısıtı (S16) seed'i kullanıcılar adımında 409 KOLTUK_LIMITI ile durduruyordu.
    await tenant_provizyonla(
        slug=slug, ad=ad, admin_eposta=eposta, admin_parola=parola, plan_kodu="kurumsal"
    )


def main() -> int:
    p = argparse.ArgumentParser(description="FabrikaOS demo verisi")
    p.add_argument("--base-url", default="http://localhost:8000")
    p.add_argument("--tenant", default="demo")
    p.add_argument("--tenant-ad", default="Demo Fabrika A.Ş.")
    p.add_argument("--admin-eposta", default=VARSAYILAN_ADMIN_EPOSTA)
    p.add_argument("--admin-parola", default=VARSAYILAN_ADMIN_PAROLA)
    p.add_argument("--force", action="store_true", help="Var olan veriye rağmen devam et")
    args = p.parse_args()

    print(f"tenant provizyonlanıyor: {args.tenant}")
    asyncio.run(provizyonla(args.tenant, args.tenant_ad, args.admin_eposta, args.admin_parola))

    c = Istemci(args.base_url, args.tenant)
    c.giris(args.admin_eposta, args.admin_parola)
    ben = c.get("/api/v1/kimlik/ben")

    mevcut = c.get("/api/v1/makineler?sayfa=1&adet=1")
    if mevcut and not args.force:
        print("Bu tenant'ta veri var: eksik modüller tamamlanıyor, veri bugüne getiriliyor…")
        tamamla(c, ben)
        print(
            f"\nTamam. Giriş: {args.admin_eposta} / {args.admin_parola}  (X-Tenant: {args.tenant})"
        )
        return 0

    print("demo verisi giriliyor…")
    kullanicilar(c)
    m = makineler(c)
    ikiz_yerlesim(c, m)
    uretim_verileri(c, m)
    saha(c)
    is_emirleri(c, m, ben["id"])
    bakim(c, m)
    malzemeler_l = stok(c)
    satinalma(c, malzemeler_l)
    kalite(c, m)
    enerji(c, m)
    isg(c, m)
    ik(c)
    crm(c, ben["id"])
    dys(c)
    duyurular(c)
    yonetici_adi(c, ben)
    vardiya_durus(c, _makineler_profilli(c))
    urun_recete_uretim(c, m, ben["id"])
    planlama(c, m)
    satis(c, _makineler_profilli(c))
    dis_portal(c)
    lot_uretim_kayitlari(c, m)
    makine_konumlari(c, _makineler_profilli(c))
    tedarik_zinciri(c)
    kalite_olgunluk(c)
    isg_ik_olgunluk(c)
    finans(c)
    raporlar(c)
    ai_egit(c)
    print(f"\nTamam. Giriş: {args.admin_eposta} / {args.admin_parola}  (X-Tenant: {args.tenant})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
