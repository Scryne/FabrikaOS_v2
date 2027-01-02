import { describe, expect, it } from 'vitest';

import css from '@/index.css?raw';

import { PALET, type TemaAdi } from './palet';

const blok = (secici: string) => {
  const bas = css.indexOf(`${secici} {`);
  return css.slice(bas, css.indexOf('}', bas));
};

/** WCAG göreli parlaklık oranı. */
function oran(a: string, b: string): number {
  const l = (h: string) => {
    const n = parseInt(h.slice(1), 16);
    const [r, g, m] = [n >> 16, (n >> 8) & 255, n & 255].map((v) => {
      const s = v / 255;
      return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * m;
  };
  const [x, y] = [l(a), l(b)].sort((p, q) => q - p) as [number, number];
  return (x + 0.05) / (y + 0.05);
}

describe.each([
  ['light', ':root'],
  ['dark', "\n[data-theme='dark']"],
] as [TemaAdi, string][])('%s paleti', (ad, secici) => {
  it('index.css değişkenleriyle aynıdır', () => {
    const icerik = blok(secici);
    for (const [renk, deger] of Object.entries(PALET[ad]))
      expect(icerik, `--${renk}`).toContain(`--${renk}: ${deger};`);
  });

  it('metin renkleri her yüzeyde okunur (4,5:1)', () => {
    const p = PALET[ad];
    for (const yuzey of [p.zemin, p.yuzey, p['yuzey-2']])
      for (const renk of ['metin', 'metin-soluk', 'vurgu', 'basari', 'uyari', 'hata'] as const)
        expect(oran(p[renk], yuzey), `${renk} / ${yuzey}`).toBeGreaterThanOrEqual(4.5);
    expect(oran(p['vurgu-ustu'], p.vurgu)).toBeGreaterThanOrEqual(4.5);
    expect(oran(p.vurgu, p.secim)).toBeGreaterThanOrEqual(4.5);
  });
});
