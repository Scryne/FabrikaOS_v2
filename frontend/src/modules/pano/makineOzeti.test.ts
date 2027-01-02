import { describe, expect, it } from 'vitest';

import { baslikParcalari } from './makineOzeti';

const m = (id: number, durum: string) => ({
  makine_id: id,
  makine_kod: `MAK-${id}`,
  makine_ad: '',
  durum,
});
const parcalar = (...durumlar: string[]) =>
  baslikParcalari({ dugumler: [], yerlesmemis: durumlar.map((d, i) => m(i + 1, d)) }).map(
    (p) => p.anahtar,
  );

describe('baslikParcalari', () => {
  it('çalışan ve arızalı sayısına göre cümleyi seçer', () => {
    expect(parcalar('calisiyor', 'calisiyor')).toEqual(['pano.baslik_hepsi']);
    expect(parcalar('durdu', 'bakimda')).toEqual(['pano.baslik_hicbiri']);
    expect(parcalar('calisiyor', 'ariza')).toEqual(['pano.baslik_calisan', 'pano.baslik_ariza']);
    expect(parcalar('calisiyor', 'ariza', 'ariza')[1]).toBe('pano.baslik_ariza_iki');
    expect(parcalar('ariza', 'ariza', 'ariza')).toEqual([
      'pano.baslik_hicbiri',
      'pano.baslik_ariza_cok',
    ]);
  });
});
