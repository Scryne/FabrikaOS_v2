import { afterEach, describe, expect, it, vi } from 'vitest';

type Dinleyici = (e: { matches: boolean }) => void;

describe('tema deposu', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
    localStorage.clear();
  });

  it('yazdırırken açık temaya geçer, bitince tercihe döner', async () => {
    const dinleyiciler: Record<string, Dinleyici> = {};
    vi.stubGlobal('matchMedia', (sorgu: string) => ({
      matches: false,
      addEventListener: (_ad: string, f: Dinleyici) => (dinleyiciler[sorgu] = f),
      removeEventListener: () => {},
    }));
    localStorage.setItem('fabrikaos.tema', 'dark');
    vi.resetModules();
    const { useTemaDeposu } = await import('./temaDeposu');
    expect(useTemaDeposu.getState().tema).toBe('dark');

    dinleyiciler['print']?.({ matches: true });
    expect(useTemaDeposu.getState().tema).toBe('light');
    expect(localStorage.getItem('fabrikaos.tema')).toBe('dark');

    dinleyiciler['print']?.({ matches: false });
    expect(useTemaDeposu.getState().tema).toBe('dark');
  });
});
