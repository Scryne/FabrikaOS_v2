/** Türkçe sayı okunuşuna göre iyelik eki: 9 → "9'u", 1 → "1'i", 12 → "12'si". Başka dilde sayı yalın. */

import i18n from 'i18next';

const BIRLER = ["'ı", "'i", "'si", "'ü", "'ü", "'i", "'sı", "'si", "'i", "'u"];
const ONLAR = ['', "'u", "'si", "'u", "'ı", "'si", "'ı", "'i", "'i", "'ı"];

export function iyelikli(n: number): string {
  if (i18n.language === 'en') return String(n);
  const metin = n.toLocaleString('tr-TR');
  const bir = n % 10;
  const on = Math.floor(n / 10) % 10;
  if (bir !== 0 || n === 0) return metin + BIRLER[bir]!;
  if (on !== 0) return metin + ONLAR[on]!;
  return metin + (n % 1000 !== 0 ? "'ü" : n % 1_000_000 !== 0 ? "'i" : "'u");
}
