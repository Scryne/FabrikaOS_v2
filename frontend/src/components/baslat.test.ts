import { describe, expect, it } from 'vitest';

import { ApiHata } from '@/api/client';

import { baslat } from './baslat';

/** ``catch``e verilen işleyiciyi doğrudan çağırır: yeniden fırlatıyor mu görülür. */
function isle(hata: unknown) {
  let isleyici: (h: unknown) => unknown = () => undefined;
  baslat({ catch: (f: typeof isleyici) => (isleyici = f) } as unknown as Promise<unknown>);
  return () => isleyici(hata);
}

describe('baslat', () => {
  it('form doğrulama hatasını yutar (alanların altında zaten yazıyor)', () => {
    expect(isle({ errorFields: [{ name: ['ad'], errors: ['gerekli'] }] })).not.toThrow();
  });
  it('sunucu hatasını yutar (bildirimde zaten yazıyor)', () => {
    expect(isle(Object.create(ApiHata.prototype))).not.toThrow();
  });
  it('beklenmeyen hatayı yükseltir', () => {
    expect(isle(new TypeError('bozuk'))).toThrow('bozuk');
  });
});
