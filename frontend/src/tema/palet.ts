/**
 * İki temanın renkleri. `index.css` aynı değerleri değişken olarak taşır (palet.test.ts eşitliği
 * sınar); antd'nin renk algoritması onaltılık değer beklediği için burada da yazılıdır.
 * Gerekçe ve kullanım kuralı: DESIGN.md.
 */

export type TemaAdi = 'light' | 'dark';

const ACIK = {
  zemin: '#f6f6f7',
  yuzey: '#ffffff',
  'yuzey-2': '#f1f2f3',
  'yuzey-ust': '#f9f9fa',
  hover: '#e9eaec',
  kenarlik: '#e6e7ea',
  'kenarlik-parlak': '#c9ccd2',
  ince: '#dfe1e4',
  metin: '#17181a',
  'metin-soluk': '#63666c',
  secim: '#e8edfb',
  vurgu: '#2b5cd9',
  'vurgu-koyu': '#1f48b3',
  'vurgu-ustu': '#ffffff',
  bilgi: '#3d64a8',
  basari: '#2a7549',
  uyari: '#885808',
  hata: '#bd2c25',
  'hata-zemin': '#fcf0ef',
  mor: '#6650a8',
  'lamba-calisiyor': '#3f9a68',
  'lamba-bakimda': '#c98a1b',
  'lamba-ariza': '#d0342c',
  'lamba-durdu': '#a3a7ae',
  'grafik-1': '#2b5cd9',
  'grafik-2': '#8ea9ea',
  'grafik-3': '#5d636e',
  'grafik-4': '#b3b8c2',
  'grafik-5': '#6650a8',
  'grafik-6': '#3c8ea6',
  'gecikme-1': '#f0b6b2',
  'gecikme-2': '#e2817a',
  'gecikme-3': '#d0342c',
  'gecikme-4': '#8f1a14',
  'ipucu-zemin': '#17181a',
  'ipucu-metin': '#ffffff',
};

export type RenkAdi = keyof typeof ACIK;

const KOYU: Record<RenkAdi, string> = {
  zemin: '#0e0f10',
  yuzey: '#17181a',
  'yuzey-2': '#1f2123',
  'yuzey-ust': '#1b1c1e',
  hover: '#25272a',
  kenarlik: '#26282b',
  'kenarlik-parlak': '#3f4247',
  ince: '#303236',
  metin: '#ededee',
  'metin-soluk': '#9b9ea4',
  secim: '#232833',
  vurgu: '#86a9ff',
  'vurgu-koyu': '#a9c1ff',
  'vurgu-ustu': '#0c1214',
  bilgi: '#9ab6e6',
  basari: '#6cc493',
  uyari: '#e0ae58',
  hata: '#f07f78',
  'hata-zemin': '#2a1917',
  mor: '#b5a5ea',
  'lamba-calisiyor': '#55b07f',
  'lamba-bakimda': '#d9a03c',
  'lamba-ariza': '#e5534b',
  'lamba-durdu': '#6c7077',
  'grafik-1': '#86a9ff',
  'grafik-2': '#4a66ad',
  'grafik-3': '#a4a9b3',
  'grafik-4': '#565b65',
  'grafik-5': '#b5a5ea',
  'grafik-6': '#68b6cc',
  'gecikme-1': '#6b2f2b',
  'gecikme-2': '#a53f38',
  'gecikme-3': '#e5534b',
  'gecikme-4': '#ffaaa4',
  'ipucu-zemin': '#ededee',
  'ipucu-metin': '#17181a',
};

export const PALET: Record<TemaAdi, Record<RenkAdi, string>> = { light: ACIK, dark: KOYU };
