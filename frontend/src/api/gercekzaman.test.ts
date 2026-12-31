import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { gercekZamanBaglan } from './gercekzaman';

class SahteSoket {
  static ornekler: SahteSoket[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((e: { data: string }) => void) | null = null;
  onerror: (() => void) | null = null;
  onclose: ((e: { code: number }) => void) | null = null;
  kapandi = false;
  constructor(public url: string) {
    SahteSoket.ornekler.push(this);
  }
  close() {
    this.kapandi = true;
  }
}

describe('gercekZamanBaglan', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    SahteSoket.ornekler = [];
    vi.stubGlobal('WebSocket', SahteSoket);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  const ac = () => gercekZamanBaglan({ tokenAl: () => 'tkn', tenant: 'alfa', onOlay: () => {} });

  it('hemen kapatılan bağlantı (StrictMode bağla→temizle) soket açmaz', () => {
    ac().kapat();
    const ikinci = ac();
    vi.runOnlyPendingTimers();
    expect(SahteSoket.ornekler).toHaveLength(1); // yalnız ikinci bağlantının soketi
    expect(SahteSoket.ornekler[0]?.url).toContain('tenant=alfa');
    ikinci.kapat();
    expect(SahteSoket.ornekler[0]?.kapandi).toBe(true);
  });

  it('token süresi dolunca (4401) yenisini alıp onunla bağlanır, kaçan olayları haber verir', async () => {
    let token = 'eski';
    const onYenidenBaglandi = vi.fn();
    const b = gercekZamanBaglan({
      tokenAl: () => token,
      tenant: 'alfa',
      onOlay: () => {},
      onYenidenBaglandi,
      tokenYenile: () => {
        token = 'yeni';
        return Promise.resolve(token);
      },
    });
    vi.runOnlyPendingTimers();
    SahteSoket.ornekler[0]!.onclose?.({ code: 4401 });
    await vi.advanceTimersByTimeAsync(5000);
    expect(SahteSoket.ornekler).toHaveLength(2);
    expect(SahteSoket.ornekler[1]!.url).toContain('token=yeni');
    SahteSoket.ornekler[1]!.onopen?.();
    expect(onYenidenBaglandi).toHaveBeenCalledTimes(1);
    b.kapat();
  });

  it('oturum bittiyse yeniden bağlanmayı bırakır', async () => {
    const b = gercekZamanBaglan({
      tokenAl: () => 't',
      tenant: 'alfa',
      onOlay: () => {},
      tokenYenile: () => Promise.resolve(null),
    });
    vi.runOnlyPendingTimers();
    SahteSoket.ornekler[0]!.onclose?.({ code: 4401 });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(SahteSoket.ornekler).toHaveLength(1);
    b.kapat();
  });
});
