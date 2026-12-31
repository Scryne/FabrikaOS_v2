"""Edge ajan döngü adımı: ikinci okumada özet tampona yazılır."""

from __future__ import annotations

import asyncio
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest

from edge.agent import calistir, dongu_adimi, surucu_yap
from edge.ayar import EdgeAyar
from edge.paket import HamOkuma
from edge.tampon import Tampon


def test_ikinci_okumada_tampona_yazar(tmp_path: Path) -> None:
    ayar = EdgeAyar(makine_kodlari=["MAK-1"], tohum=3, tampon_yolu=str(tmp_path / "t.sqlite"))
    surucu = surucu_yap(ayar)
    tampon = Tampon(ayar.tampon_yolu)
    onceki: dict[str, HamOkuma] = {}
    onceki = dongu_adimi(surucu, tampon, onceki)  # ilk okuma — özet yok
    assert tampon.bekleyen_sayisi() == 0
    for _ in range(5):
        onceki = dongu_adimi(surucu, tampon, onceki)
    assert tampon.bekleyen_sayisi() >= 1  # üretim birikti → paketler tamponda


def test_surucu_yap_bilinmeyen_hata() -> None:
    with pytest.raises(ValueError, match="Bilinmeyen sürücü"):
        surucu_yap(EdgeAyar(surucu="yok"))


@pytest.mark.asyncio
async def test_calistir_temiz_kapanir(tmp_path: Path) -> None:
    # dur önceden set → döngü gövdesi atlanır; tamponu kapatma sırası hatasız olmalı.
    ayar = EdgeAyar(makine_kodlari=["MAK-1"], tampon_yolu=str(tmp_path / "t.sqlite"))
    dur = asyncio.Event()
    dur.set()
    await calistir(ayar, dur=dur)  # hata fırlatmamalı (regresyon: kapat→bekleyen_sayisi)


def test_bosta_gecen_aralik_da_gonderilir_ve_okuma_hatasi_dusurmez(tmp_path: Path) -> None:
    t0 = datetime(2026, 12, 1, 8, 0, tzinfo=UTC)
    tampon = Tampon(str(tmp_path / "t.sqlite"))

    class Surucu:
        okumalar = 0

        def oku(self) -> list[HamOkuma]:
            self.okumalar += 1
            if self.okumalar == 2:
                raise ConnectionError("PLC yanıt vermiyor")
            zaman = t0 + timedelta(minutes=self.okumalar)
            return [HamOkuma("MAK-1", zaman, 100, 100, 0.0, 30.0)]

    surucu = Surucu()
    onceki: dict[str, HamOkuma] = {}
    for _ in range(3):
        onceki = dongu_adimi(surucu, tampon, onceki)
    (_, paket), *kalan = tampon.bekleyenler()
    assert not kalan
    assert '"planlanan_sure_dk":2.0' in paket  # hata alınan aralık da sayılır
    assert '"toplam_adet":0' in paket
