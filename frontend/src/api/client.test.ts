import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Kullanici } from '@/store/authStore';
import { useAuthStore } from '@/store/authStore';

import { ApiHata, istek, istekHepsi, istekSayfali, istekTekil } from './client';
import { refreshOku, refreshSakla } from './jeton';
import { tenantSakla } from './tenant';

const KULLANICI: Kullanici = {
  id: 1,
  eposta: 'admin@alfa.test',
  ad_soyad: 'Yönetici',
  roller: ['admin'],
  izinler: ['uretim:oku'],
  iki_asama_aktif: false,
};

function jsonCevap(durum: number, govde: unknown): Response {
  return new Response(JSON.stringify(govde), {
    status: durum,
    headers: { 'content-type': 'application/json' },
  });
}

function basariliZarf(data: unknown): unknown {
  return { success: true, message: 'tamam', data };
}

function jetonZarf(access: string, refresh: string): unknown {
  return basariliZarf({ access_token: access, refresh_token: refresh, token_tipi: 'bearer' });
}

describe('api client interceptor', () => {
  beforeEach(() => {
    localStorage.clear();
    useAuthStore.getState().temizle();
    tenantSakla('alfa');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('her isteğe X-Tenant ve Bearer enjekte eder', async () => {
    useAuthStore.getState().ayarlaOturum('access1', KULLANICI);
    const fetchMock = vi.fn().mockResolvedValue(jsonCevap(200, basariliZarf({ deger: 1 })));
    vi.stubGlobal('fetch', fetchMock);

    await istek('GET', '/api/v1/deneme');

    const [, secenek] = fetchMock.mock.calls[0]!;
    const headers = (secenek as RequestInit).headers as Record<string, string>;
    expect(headers['X-Tenant']).toBe('alfa');
    expect(headers['Authorization']).toBe('Bearer access1');
  });

  it('başarılı zarfın data alanını döndürür', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonCevap(200, basariliZarf({ deger: 42 })));
    vi.stubGlobal('fetch', fetchMock);

    const data = await istek<{ deger: number }>('GET', '/api/v1/deneme');
    expect(data).toEqual({ deger: 42 });
  });

  it('istekSayfali data listesini ve meta’yı birlikte döndürür', async () => {
    const govde = {
      success: true,
      message: 'tamam',
      data: [{ id: 1 }, { id: 2 }],
      meta: { sayfa: 2, adet: 20, toplam: 137 },
    };
    const fetchMock = vi.fn().mockResolvedValue(jsonCevap(200, govde));
    vi.stubGlobal('fetch', fetchMock);

    const { veri, meta } = await istekSayfali<{ id: number }>('/api/v1/makineler?sayfa=2&adet=20');
    expect(veri).toHaveLength(2);
    expect(meta).toEqual({ sayfa: 2, adet: 20, toplam: 137 });
  });

  it('401’de refresh ile yeni access alır ve orijinali tekrar dener', async () => {
    useAuthStore.getState().ayarlaOturum('access1', KULLANICI);
    refreshSakla('refresh1');
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonCevap(401, { success: false, message: 'süresi doldu' }))
      .mockResolvedValueOnce(jsonCevap(200, jetonZarf('access2', 'refresh2')))
      .mockResolvedValueOnce(jsonCevap(200, basariliZarf({ deger: 7 })));
    vi.stubGlobal('fetch', fetchMock);

    const data = await istek<{ deger: number }>('GET', '/api/v1/korumali');

    expect(data).toEqual({ deger: 7 });
    expect(useAuthStore.getState().access).toBe('access2');
    expect(refreshOku()).toBe('refresh2');
    expect(fetchMock).toHaveBeenCalledTimes(3);
    // Tekrar denenen istek YENİ bearer'ı taşımalı.
    const [, ucuncuSecenek] = fetchMock.mock.calls[2]!;
    const headers = (ucuncuSecenek as RequestInit).headers as Record<string, string>;
    expect(headers['Authorization']).toBe('Bearer access2');
  });

  it('refresh de başarısızsa oturumu düşürür ve hata fırlatır', async () => {
    useAuthStore.getState().ayarlaOturum('access1', KULLANICI);
    refreshSakla('refresh1');
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonCevap(401, { success: false, message: 'süresi doldu' }))
      .mockResolvedValueOnce(jsonCevap(401, { success: false, message: 'refresh geçersiz' }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(istek('GET', '/api/v1/korumali')).rejects.toBeInstanceOf(ApiHata);
    expect(useAuthStore.getState().girisYapildi).toBe(false);
    expect(refreshOku()).toBeNull();
  });

  it('refresh token yokken 401 → oturum düşer', async () => {
    useAuthStore.getState().ayarlaOturum('access1', KULLANICI);
    const fetchMock = vi.fn().mockResolvedValue(jsonCevap(401, { success: false, message: 'yok' }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(istek('GET', '/api/v1/korumali')).rejects.toBeInstanceOf(ApiHata);
    expect(useAuthStore.getState().girisYapildi).toBe(false);
    // Refresh denemesi yapılmamalı (yalnız 1 istek).
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('yenileme ucu 5xx dönerse oturum düşmez, hata yükselir', async () => {
    useAuthStore.getState().ayarlaOturum('eski', KULLANICI);
    refreshSakla('r1');
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(jsonCevap(401, { success: false, message: 'süresi doldu' }))
        .mockResolvedValueOnce(new Response('bad gateway', { status: 502 })),
    );
    await expect(istek('GET', '/api/v1/deneme')).rejects.toMatchObject({ durum: 502 });
    expect(refreshOku()).toBe('r1');
    expect(useAuthStore.getState().girisYapildi).toBe(true);
  });

  it('sunucuya ulaşılamazsa durum 0 ile anlaşılır mesaj verir', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    const hata = await istek('GET', '/api/v1/deneme').catch((e: unknown) => e as ApiHata);
    expect(hata).toBeInstanceOf(ApiHata);
    expect((hata as ApiHata).durum).toBe(0);
    expect((hata as ApiHata).message).not.toContain('Failed to fetch');
  });
});

describe('istekTekil', () => {
  it('yanıtı kaybolan kayıt aynı anahtarla, başarıdan sonraki yeni anahtarla gider', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockImplementation(() => Promise.resolve(jsonCevap(201, basariliZarf({ id: 1 }))));
    vi.stubGlobal('fetch', fetchMock);
    const gonder = () => istekTekil('/api/v1/stok-hareketleri', { miktar: 5 });
    await gonder().catch(() => {});
    await gonder();
    await gonder();
    const [a, b, c] = fetchMock.mock.calls.map(
      ([, s]) => ((s as RequestInit).headers as Record<string, string>)['Idempotency-Key'],
    );
    expect(a).toBeTruthy();
    expect(b).toBe(a);
    expect(c).not.toBe(a);
    vi.unstubAllGlobals();
  });
});

describe('istekHepsi', () => {
  it('100 kaydı aşan listenin bütün sayfalarını sırayla birleştirir', async () => {
    const fetchMock = vi.fn((url: string) => {
      const sayfa = Number(new URL(url).searchParams.get('sayfa'));
      const veri = Array.from({ length: sayfa === 6 ? 7 : 100 }, (_, i) => (sayfa - 1) * 100 + i);
      return Promise.resolve(
        jsonCevap(200, { success: true, data: veri, meta: { sayfa, adet: 100, toplam: 507 } }),
      );
    });
    vi.stubGlobal('fetch', fetchMock);
    const hepsi = await istekHepsi<number>('/api/v1/makineler?siralama=kod');
    expect(hepsi).toEqual(Array.from({ length: 507 }, (_, i) => i));
    expect(fetchMock).toHaveBeenCalledTimes(6);
    vi.unstubAllGlobals();
  });
});
