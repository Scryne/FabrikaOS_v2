/**
 * Grafik seçeneklerindeki CSS renklerini tuvalin anladığı değere çevirir. ECharts tuvale çizer,
 * `var(--x)` ve `color-mix()` okuyamaz; üreticiler ise renkleri temadan bağımsız yazar.
 */

const DEGISKEN = /^var\((--[\w-]+)\)$/;
const SAYDAM = /^color-mix\(in srgb, (.+) ([\d.]+)%, transparent\)$/;

/** Saydam ton: tema değişince kendisi de değişir. */
export const saydam = (renk: string, alfa: number) =>
  `color-mix(in srgb, ${renk} ${Math.round(alfa * 100)}%, transparent)`;

function metinCoz(metin: string, stil: CSSStyleDeclaration): string {
  const d = DEGISKEN.exec(metin);
  if (d) return stil.getPropertyValue(d[1]!).trim() || '#808080';
  const s = SAYDAM.exec(metin);
  if (!s) return metin;
  const n = parseInt(metinCoz(s[1]!, stil).slice(1), 16);
  return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${Number(s[2]) / 100})`;
}

/** Seçenek ağacını gezer; fonksiyonlar ve sayılar olduğu gibi kalır. */
export function renkleriCoz<T>(deger: T, stil: CSSStyleDeclaration): T {
  if (typeof deger === 'string') return metinCoz(deger, stil) as T;
  if (Array.isArray(deger)) return deger.map((d: unknown) => renkleriCoz(d, stil)) as T;
  if (deger && typeof deger === 'object' && Object.getPrototypeOf(deger) === Object.prototype)
    return Object.fromEntries(
      Object.entries(deger).map(([k, d]) => [k, renkleriCoz(d as unknown, stil)]),
    ) as T;
  return deger;
}
