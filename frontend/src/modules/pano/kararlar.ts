/**
 * "Karar bekleyenler" listesi: farklı modüllerin özetlerinden bugün birinin el atması gereken
 * işleri çıkarır (saf hesap). Yetki dışı modülün verisi hiç istenmediği için gelmez.
 */

import type { BakimOzet } from '@/modules/bakim/hooks';
import type { Cizelge } from '@/modules/planlama/hooks';
import { type FinansOzet, ozetBirimleri } from '@/modules/finans/hooks';
import type { IkizDurumCevap } from '@/modules/ikiz/sunum';
import type { OnayKutusu } from '@/modules/deneyim/hooks';
import type { StokOzet } from '@/modules/stok/hooks';

export type Karar = {
  anahtar: string;
  onem: 'sorun' | 'uyari';
  yol: string;
  /** Başlık ve açıklama i18n anahtarlarının değişkenleri (`pano.karar_<tür>`, `…_alt`). */
  tur: 'ariza' | 'geciken' | 'stok' | 'vade' | 'bakim' | 'onay';
  degerler: Record<string, string | number>;
  /** Tutar ve süre ekranda biçimlenir. */
  tutar?: { deger: number; birim: string };
  gecikmeDk?: number;
};

export type KararGirdisi = {
  ikiz?: Pick<IkizDurumCevap, 'dugumler' | 'yerlesmemis'>;
  cizelge?: Cizelge;
  stok?: StokOzet;
  finans?: FinansOzet;
  bakim?: BakimOzet;
  onay?: OnayKutusu;
};

export function kararListesi(g: KararGirdisi): Karar[] {
  const liste: Karar[] = [];
  const makineler = [...(g.ikiz?.dugumler ?? []), ...(g.ikiz?.yerlesmemis ?? [])];
  for (const m of makineler.filter((x) => x.durum === 'ariza'))
    liste.push({
      anahtar: `ariza-${m.makine_id}`,
      tur: 'ariza',
      onem: 'sorun',
      yol: `/makineler/${m.makine_id}`,
      degerler: { kod: m.makine_kod, ad: m.makine_ad },
    });
  const geciken = (g.cizelge?.makineler ?? [])
    .flatMap((m) => m.isler.map((is) => ({ ...is, makine: m.kod })))
    .filter((is) => is.gecikme_dk > 0)
    .sort((a, b) => b.gecikme_dk - a.gecikme_dk);
  if (geciken[0])
    liste.push({
      anahtar: 'geciken',
      tur: 'geciken',
      onem: 'sorun',
      yol: '/uretim-plani',
      degerler: { count: geciken.length, baslik: geciken[0].baslik, makine: geciken[0].makine },
      gecikmeDk: geciken[0].gecikme_dk,
    });
  if (g.stok && g.stok.kritik_alti > 0)
    liste.push({
      anahtar: 'stok',
      tur: 'stok',
      onem: 'sorun',
      yol: '/stok/kritik',
      degerler: { count: g.stok.kritik_alti },
    });
  for (const b of g.finans ? ozetBirimleri(g.finans) : [])
    if (b.vadesi_gecen_alacak > 0)
      liste.push({
        anahtar: `vade-${b.para_birimi}`,
        tur: 'vade',
        onem: 'sorun',
        yol: '/cari-hesaplar',
        degerler: {},
        tutar: { deger: b.vadesi_gecen_alacak, birim: b.para_birimi },
      });
  if (g.bakim && g.bakim.gecikmis > 0)
    liste.push({
      anahtar: 'bakim',
      tur: 'bakim',
      onem: 'uyari',
      yol: '/bakim-planlari',
      degerler: { count: g.bakim.gecikmis },
    });
  if (g.onay && g.onay.kalemler.length > 0)
    liste.push({
      anahtar: 'onay',
      tur: 'onay',
      onem: 'uyari',
      yol: '/onaylarim',
      degerler: { count: g.onay.kalemler.length, baslik: g.onay.kalemler[0]!.baslik },
    });
  return liste;
}
