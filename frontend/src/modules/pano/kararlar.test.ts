import { describe, expect, it } from 'vitest';

import { kararListesi, type KararGirdisi } from './kararlar';

const makine = (id: number, durum: string) => ({
  makine_id: id,
  makine_kod: `MAK-${id}`,
  makine_ad: `Makine ${id}`,
  durum,
});

describe('kararListesi', () => {
  it('önce sorunlar, sonra bekleyenler; verisi olmayan modül satır üretmez', () => {
    const girdi = {
      ikiz: { dugumler: [], yerlesmemis: [makine(1, 'calisiyor'), makine(2, 'ariza')] },
      stok: { kritik_alti: 2 },
      finans: {
        para_birimi: 'TRY',
        vadesi_gecen_alacak: 0,
        dovizler: [{ para_birimi: 'EUR', vadesi_gecen_alacak: 450 }],
      },
      bakim: { gecikmis: 1 },
      onay: { kalemler: [{ baslik: 'Çelik sac alımı' }], kendi_kayitlarim: 0 },
    } as unknown as KararGirdisi;
    expect(kararListesi(girdi).map((k) => k.anahtar)).toEqual([
      'ariza-2',
      'stok',
      'vade-EUR',
      'bakim',
      'onay',
    ]);
    expect(kararListesi({})).toEqual([]);
  });

  it('geciken işler tek satırda toplanır, en çok geciken yazılır', () => {
    const cizelge = {
      makineler: [
        {
          kod: 'CNC-1',
          isler: [
            { baslik: 'Flanş', gecikme_dk: 30 },
            { baslik: 'Kabin', gecikme_dk: 240 },
            { baslik: 'Mil', gecikme_dk: 0 },
          ],
        },
      ],
    } as unknown as KararGirdisi['cizelge'];
    expect(kararListesi({ cizelge })).toMatchObject([
      { tur: 'geciken', gecikmeDk: 240, degerler: { count: 2, baslik: 'Kabin', makine: 'CNC-1' } },
    ]);
  });
});
