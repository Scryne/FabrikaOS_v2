/**
 * Arayüz renkleri ve Ant Design temaları (açık, koyu).
 *
 * Renk kuralı: kobalt yalnız etkin, seçili ve önemli olanı gösterir; kırmızı yalnız sorunu
 * (arıza, gecikme, kritik stok), yeşil ve sarı yalnız küçük durum işaretlerini. Gerekçe: DESIGN.md.
 */

import { theme, type ThemeConfig } from 'antd';

import { PALET, type RenkAdi, type TemaAdi } from './palet';

const degisken = <A extends RenkAdi>(ad: A) => `var(--${ad})`;

/** Bileşenlerin kullandığı renkler: temayla birlikte değişen CSS değişkenleri. */
export const RENKLER = {
  zemin: degisken('zemin'),
  yuzey: degisken('yuzey'),
  yuzey2: degisken('yuzey-2'),
  yuzeyUst: degisken('yuzey-ust'),
  kenarlik: degisken('kenarlik'),
  kenarlikParlak: degisken('kenarlik-parlak'),
  ince: degisken('ince'),
  metin: degisken('metin'),
  metinSoluk: degisken('metin-soluk'),
  vurgu: degisken('vurgu'),
  vurguKoyu: degisken('vurgu-koyu'),
  bilgi: degisken('bilgi'),
  basari: degisken('basari'),
  uyari: degisken('uyari'),
  hata: degisken('hata'),
  mor: degisken('mor'),
} as const;

/** Durum noktalarının dolgu renkleri; metin rengi değildir. */
export const LAMBA = {
  calisiyor: degisken('lamba-calisiyor'),
  bakimda: degisken('lamba-bakimda'),
  ariza: degisken('lamba-ariza'),
  durdu: degisken('lamba-durdu'),
} as const;

const DOLGU: Record<string, string> = {
  [RENKLER.basari]: LAMBA.calisiyor,
  [RENKLER.uyari]: LAMBA.bakimda,
  [RENKLER.hata]: LAMBA.ariza,
};

/** Durum rengini dolgu tonuna çevirir: metinde okunaklı ton, nokta ve çubukta canlı ton. */
export function dolguRengi(renk: string): string {
  return DOLGU[renk] ?? renk;
}

/** Kategorik seri paleti: kobalt ve tonu, griler, sonra iki yardımcı renk. */
export const GRAFIK_PALETI = [
  degisken('grafik-1'),
  degisken('grafik-2'),
  degisken('grafik-3'),
  degisken('grafik-4'),
  degisken('grafik-5'),
  degisken('grafik-6'),
];

export const FONT_GOVDE = "'Geist Variable', 'Segoe UI', system-ui, -apple-system, sans-serif";

function temaKur(ad: TemaAdi, platform = false): ThemeConfig {
  const r = PALET[ad];
  // Platform düzleminde vurgu kobalt değil mürekkeptir (koyu temada beyaz).
  const p = platform
    ? {
        ...r,
        vurgu: r.metin,
        'vurgu-koyu': r['metin-soluk'],
        'vurgu-ustu': r.zemin,
        secim: r.hover,
      }
    : r;
  const koyu = ad === 'dark';
  const golge = koyu
    ? '0 0 0 1px #2c2f33, 0 18px 44px -12px rgba(0, 0, 0, 0.7)'
    : '0 0 0 1px rgba(20, 22, 26, 0.06), 0 18px 44px -14px rgba(20, 22, 26, 0.24)';
  const sabit = {
    colorPrimary: p.vurgu,
    colorPrimaryHover: p['vurgu-koyu'],
    colorPrimaryActive: p['vurgu-koyu'],
    colorPrimaryBg: p.secim,
    colorPrimaryBgHover: p.secim,
    colorPrimaryText: p.vurgu,
    colorPrimaryTextHover: p['vurgu-koyu'],
    colorPrimaryTextActive: p['vurgu-koyu'],
    colorLink: p.vurgu,
    colorLinkHover: p['vurgu-koyu'],
    colorLinkActive: p['vurgu-koyu'],
    colorSuccess: p.basari,
    colorWarning: p.uyari,
    colorError: p.hata,
    colorErrorText: p.hata,
    colorInfo: p.bilgi,
    colorErrorBg: p['hata-zemin'],
    colorErrorBorder: koyu ? '#54302d' : '#efc9c6',
    colorWarningBg: koyu ? '#272116' : '#fbf4e6',
    colorWarningBorder: koyu ? '#4b3e23' : '#ecd9b0',
    colorSuccessBg: koyu ? '#18241d' : '#edf6f0',
    colorSuccessBorder: koyu ? '#2b4636' : '#c3dfce',
    colorInfoBg: p['yuzey-2'],
    colorInfoBorder: p.kenarlik,
    colorBgLayout: p.zemin,
    colorBgContainer: p.yuzey,
    colorBgElevated: koyu ? '#1c1e20' : p.yuzey,
    colorBgSpotlight: p['ipucu-zemin'],
    colorBorder: koyu ? '#3a3d42' : '#d3d6dc',
    colorBorderSecondary: p.kenarlik,
    colorSplit: p.kenarlik,
    colorFillSecondary: p.hover,
    colorFillTertiary: p['yuzey-2'],
    colorFillQuaternary: p['yuzey-ust'],
    colorText: p.metin,
    colorTextSecondary: p['metin-soluk'],
    colorTextTertiary: p['metin-soluk'],
    colorTextQuaternary: p['metin-soluk'],
    colorTextPlaceholder: koyu ? '#8d9097' : '#6f7278',
  };
  return {
    cssVar: { key: `fos-${platform ? 'platform-' : ''}${ad}` },
    algorithm: [
      koyu ? theme.darkAlgorithm : theme.defaultAlgorithm,
      // Algoritma koyu temada vurguyu söndürüyor; onaylanan tonlar en son yazılır.
      (_tohum, harita) => ({ ...harita!, ...sabit }),
    ],
    token: {
      ...sabit,
      fontFamily: FONT_GOVDE,
      fontFamilyCode: FONT_GOVDE,
      fontSize: 14.5,
      fontWeightStrong: 600,
      borderRadius: 9,
      borderRadiusLG: 14,
      borderRadiusSM: 7,
      controlHeight: 38,
      controlHeightSM: 30,
      motionDurationMid: '0.16s',
      wireframe: false,
      boxShadow: golge,
      boxShadowSecondary: golge,
    },
    components: {
      Card: { paddingLG: 20, headerFontSize: 16, headerHeight: 56 },
      Button: {
        primaryShadow: 'none',
        defaultShadow: 'none',
        dangerShadow: 'none',
        fontWeight: 500,
        primaryColor: p['vurgu-ustu'],
        dangerColor: koyu ? '#1d0c0b' : '#ffffff',
        defaultHoverBg: p['yuzey-2'],
        defaultHoverColor: p.metin,
        defaultHoverBorderColor: p['kenarlik-parlak'],
        defaultActiveBg: p.hover,
        defaultActiveColor: p.metin,
        defaultActiveBorderColor: p['kenarlik-parlak'],
        textHoverBg: p['yuzey-2'],
      },
      Table: {
        headerBg: p.yuzey,
        headerColor: p['metin-soluk'],
        headerSplitColor: 'transparent',
        headerSortActiveBg: p.yuzey,
        headerSortHoverBg: p['yuzey-2'],
        bodySortBg: p.yuzey,
        borderColor: p.kenarlik,
        rowHoverBg: p['yuzey-2'],
        rowSelectedBg: p.secim,
        rowSelectedHoverBg: p.secim,
        cellPaddingBlock: 12,
      },
      Select: { optionSelectedBg: p.secim, optionActiveBg: p['yuzey-2'] },
      Segmented: {
        trackBg: p['yuzey-2'],
        trackPadding: 3,
        itemSelectedBg: koyu ? '#303236' : p.yuzey,
        itemColor: p['metin-soluk'],
        itemSelectedColor: p.metin,
        itemHoverBg: p.hover,
      },
      Tabs: {
        itemColor: p['metin-soluk'],
        itemSelectedColor: p.metin,
        itemHoverColor: p.metin,
        inkBarColor: p.vurgu,
        horizontalMargin: '0 0 20px 0',
      },
      Modal: { titleFontSize: 19 },
      Tooltip: { colorTextLightSolid: p['ipucu-metin'] },
      Checkbox: { colorWhite: p['vurgu-ustu'] },
      Badge: { colorBorderBg: p.yuzey },
      Descriptions: { titleMarginBottom: 12 },
      Statistic: { titleFontSize: 14, contentFontSize: 26 },
    },
  };
}

export const TEMALAR: Record<TemaAdi, ThemeConfig> = {
  light: temaKur('light'),
  dark: temaKur('dark'),
};

export const PLATFORM_TEMALARI: Record<TemaAdi, ThemeConfig> = {
  light: temaKur('light', true),
  dark: temaKur('dark', true),
};
