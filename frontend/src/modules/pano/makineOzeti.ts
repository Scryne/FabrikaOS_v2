/** Makinelerin durumundan pano ve kiosk başlığını kurar. Metin üretmez: i18n anahtarı + değişken. */

import { iyelikli } from '@/i18n/ek';
import type { IkizDurumCevap } from '@/modules/ikiz/sunum';

export type BaslikParcasi = {
  anahtar: string;
  degerler: Record<string, string | number>;
  /** Sorun bildiren parça kırmızı yazılır. */
  sorun?: boolean;
};

/** Başlık cümlesi: kaç makine çalışıyor + (varsa) arızalı olanlar; parçalar virgülle birleşir. */
export function baslikParcalari(
  veri: Pick<IkizDurumCevap, 'dugumler' | 'yerlesmemis'>,
): BaslikParcasi[] {
  const hepsi = [...veri.dugumler, ...veri.yerlesmemis];
  const toplam = hepsi.length;
  const calisan = hepsi.filter((m) => m.durum === 'calisiyor').length;
  const arizali = hepsi.filter((m) => m.durum === 'ariza').map((m) => m.makine_kod);
  const ilk: BaslikParcasi =
    calisan === toplam
      ? { anahtar: 'pano.baslik_hepsi', degerler: { toplam } }
      : calisan === 0
        ? { anahtar: 'pano.baslik_hicbiri', degerler: { toplam } }
        : { anahtar: 'pano.baslik_calisan', degerler: { toplam, calisan: iyelikli(calisan) } };
  if (arizali.length === 0) return [ilk];
  return [
    ilk,
    {
      sorun: true,
      ...(arizali.length === 1
        ? { anahtar: 'pano.baslik_ariza', degerler: { kod: arizali[0]! } }
        : arizali.length === 2
          ? { anahtar: 'pano.baslik_ariza_iki', degerler: { kod: arizali[0]!, kod2: arizali[1]! } }
          : { anahtar: 'pano.baslik_ariza_cok', degerler: { adet: iyelikli(arizali.length) } }),
    },
  ];
}
