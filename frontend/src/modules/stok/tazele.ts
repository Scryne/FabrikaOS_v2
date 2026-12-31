/** Stok miktarı değişince okunması gereken bütün sorgular (hareket, transfer, sayım, teslim, sarf). */

import type { QueryClient } from '@tanstack/react-query';

const ANAHTARLAR = [
  'malzemeler',
  'malzeme', // detay ekranındaki "Mevcut"
  'malzeme-secenekleri',
  'stok-hareketleri',
  'stok-bakiyeleri',
  'stok-kritik',
  'stok-ozet',
];

export function stokTazele(qc: QueryClient): void {
  for (const k of ANAHTARLAR) void qc.invalidateQueries({ queryKey: [k] });
}
