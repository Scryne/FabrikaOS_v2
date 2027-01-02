import { describe, expect, it, vi } from 'vitest';

import { ApiHata } from './hata';
import { yenileyiciKur } from './yenileme';

const red = () => new ApiHata(401, 'Refresh token iptal edilmiş', 'KIMLIK');

describe('yenileyiciKur', () => {
  it('bayat token reddedilince öbür sekmenin yazdığı token ile yeniden dener', async () => {
    let depo = 'eski';
    const yenile = vi.fn(async (r: string) => {
      if (r === 'eski') {
        setTimeout(() => (depo = 'yeni'), 80); // yazım bu sekmeye gecikmeli ulaşır
        throw red();
      }
      return 'access-2';
    });
    await expect(yenileyiciKur('t1', () => depo, yenile)()).resolves.toBe('access-2');
    expect(yenile.mock.calls.map((c) => c[0])).toEqual(['eski', 'yeni']);
  });

  it('token gerçekten geçersizse oturum bitmiş sayılır', async () => {
    const yenile = vi.fn().mockRejectedValue(red());
    await expect(yenileyiciKur('t2', () => 'eski', yenile)()).resolves.toBeNull();
    expect(yenile).toHaveBeenCalledTimes(1);
  });

  it('başka sekmede çıkış yapıldıysa beklemeden biter', async () => {
    let depo: string | null = 'eski';
    const yenile = vi.fn(async () => {
      depo = null;
      throw red();
    });
    await expect(yenileyiciKur('t3', () => depo, yenile)()).resolves.toBeNull();
  });

  it('sunucuya ulaşılamazsa hata yükselir, oturum düşmez', async () => {
    const yenile = vi.fn().mockRejectedValue(new ApiHata(0, 'ulaşılamadı'));
    await expect(yenileyiciKur('t4', () => 'r', yenile)()).rejects.toBeInstanceOf(ApiHata);
  });
});
