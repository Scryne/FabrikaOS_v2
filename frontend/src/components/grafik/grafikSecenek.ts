/**
 * ECharts seçenek üreticileri (saf fonksiyonlar) — renkleri temadan alır.
 *
 * Bileşenlerden ayrı tutulur ki birim testlenebilsinler ve render'dan bağımsız olsunlar.
 * Renkler ``tema.ts`` tek doğruluk kaynağından gelir.
 */

import type { EChartsOption } from 'echarts';

import { sayiMetni, sayiSabit, yuzdeMetni } from '@/i18n/sayi';
import { FONT_GOVDE, GRAFIK_PALETI, LAMBA, RENKLER } from '@/tema/tema';

import { saydam } from './renkCoz';

/** Değer ekseni etiketleri etkin dilin biçimiyle (echarts varsayılanı "1,200" yazar). */
const eksenSayisi = (v: number) => sayiMetni(v);

const GOVDE = FONT_GOVDE;
const IZGARA_RENK = RENKLER.kenarlik;

/** Ortak ipucu (tooltip) tabanı. */
function ipucu(trigger: 'axis' | 'item'): NonNullable<EChartsOption['tooltip']> {
  return {
    trigger,
    backgroundColor: 'var(--ipucu-zemin)',
    borderWidth: 0,
    padding: [9, 12],
    extraCssText: 'border-radius:10px;box-shadow:0 12px 32px rgba(0,0,0,.28)',
    textStyle: { color: 'var(--ipucu-metin)', fontFamily: GOVDE, fontSize: 13 },
  };
}

/** Bir seri: etiket + değerler (+ opsiyonel renk / kesikli çizgi — tahmin ufku gibi). */
export type SeriVeri = {
  ad: string;
  veri: (number | null)[];
  renk?: string;
  /** Kesikli çizgi (ör. OEE tahmini "gelecek" kısmı). */
  kesikli?: boolean;
};

/** OEE rengi: hedefte (≥85) kobalt, hedefin altında (≥70) açık kobalt, düşükse (<70) kırmızı. */
export function oeeRenk(yuzde: number): string {
  if (yuzde >= 85) return GRAFIK_PALETI[0]!;
  if (yuzde >= 70) return GRAFIK_PALETI[1]!;
  return LAMBA.ariza;
}

/** Tek değerli filo OEE göstergesi (gauge). ``yuzde`` 0–100. */
export function gostergeSecenek(yuzde: number): EChartsOption {
  const renk = oeeRenk(yuzde);
  return {
    series: [
      {
        type: 'gauge',
        startAngle: 220,
        endAngle: -40,
        min: 0,
        max: 100,
        radius: '96%',
        center: ['50%', '56%'],
        progress: { show: true, width: 12, roundCap: true, itemStyle: { color: renk } },
        axisLine: { lineStyle: { width: 12, color: [[1, RENKLER.ince]] } },
        axisTick: { show: false },
        splitLine: { show: false },
        axisLabel: { show: false },
        pointer: { show: false },
        anchor: { show: false },
        title: { show: false },
        detail: {
          valueAnimation: true,
          offsetCenter: [0, '2%'],
          formatter: (v: number) => yuzdeMetni(v),
          color: RENKLER.metin,
          fontSize: 34,
          fontWeight: 600,
          fontFamily: GOVDE,
        },
        data: [{ value: yuzde }],
      },
    ],
  };
}

/** Sığan bütün adlar yazılır; dar ekranda yalnız üst üste binenler gizlenir (tam ad ipucunda). */
const KATEGORI_ETIKETI = {
  color: RENKLER.metinSoluk,
  fontFamily: GOVDE,
  fontSize: 13,
  interval: 0,
  hideOverlap: true,
  width: 120,
  overflow: 'break' as const,
};

/** Makine bazlı OEE sütun grafiği. Her sütun OEE eşiğine göre renklenir. */
export function cubukSecenek(veri: { ad: string; oee: number }[]): EChartsOption {
  return {
    grid: { left: 6, right: 14, top: 18, bottom: 4, containLabel: true },
    tooltip: {
      ...ipucu('axis'),
      valueFormatter: (v) => yuzdeMetni(Number(v)),
    },
    xAxis: {
      type: 'category',
      data: veri.map((v) => v.ad),
      axisLabel: KATEGORI_ETIKETI,
      axisLine: { lineStyle: { color: RENKLER.kenarlik } },
      axisTick: { show: false },
    },
    yAxis: {
      type: 'value',
      min: 0,
      max: 100,
      splitLine: { lineStyle: { color: IZGARA_RENK } },
      axisLabel: {
        color: RENKLER.metinSoluk,
        fontFamily: GOVDE,
        formatter: (v: number) => yuzdeMetni(v),
      },
    },
    series: [
      {
        type: 'bar',
        barWidth: '46%',
        data: veri.map((v) => ({ value: v.oee, itemStyle: { color: oeeRenk(v.oee) } })),
        itemStyle: { borderRadius: [6, 6, 2, 2] },
      },
    ],
  };
}

export type DonutSegment = { ad: string; deger: number; renk: string };

/** Kategorik dağılım halkası (ör. makine durum kırılımı). Merkez boş bırakılır. */
export function donutSecenek(segmentler: DonutSegment[]): EChartsOption {
  return {
    tooltip: {
      ...ipucu('item'),
      formatter: '{b}: {c}',
    },
    series: [
      {
        type: 'pie',
        radius: ['60%', '86%'],
        avoidLabelOverlap: false,
        label: { show: false },
        labelLine: { show: false },
        itemStyle: { borderColor: RENKLER.yuzey, borderWidth: 2 },
        data: segmentler.map((s) => ({
          name: s.ad,
          value: s.deger,
          itemStyle: { color: s.renk },
        })),
      },
    ],
  };
}

/** Zaman serisi çizgi grafiği (ör. enerji tüketim trendi). ``deger`` y ekseni değeri. */
export function cizgiSecenek(veri: { zaman: string; deger: number }[]): EChartsOption {
  return {
    grid: { left: 6, right: 14, top: 18, bottom: 4, containLabel: true },
    tooltip: ipucu('axis'),
    xAxis: {
      type: 'category',
      data: veri.map((v) => v.zaman),
      axisLabel: { color: RENKLER.metinSoluk, fontFamily: GOVDE, fontSize: 13 },
      axisLine: { lineStyle: { color: RENKLER.kenarlik } },
      axisTick: { show: false },
    },
    yAxis: {
      type: 'value',
      min: 0,
      splitLine: { lineStyle: { color: IZGARA_RENK } },
      axisLabel: { color: RENKLER.metinSoluk, fontFamily: GOVDE, formatter: eksenSayisi },
    },
    series: [
      {
        type: 'line',
        smooth: false,
        showSymbol: false,
        areaStyle: { opacity: 0.12, color: RENKLER.bilgi },
        lineStyle: { color: RENKLER.bilgi, width: 2 },
        itemStyle: { color: RENKLER.bilgi },
        data: veri.map((v) => v.deger),
      },
    ],
  };
}

/**
 * Degrade dolgulu alan/çizgi grafiği (bir veya çok seri). Trend panolarının imzası:
 * çizgi + üstten alta sönümlenen renkli dolgu. ``kesikli`` seriler tahmin ufkunu gösterir.
 */
export function alanSecenek(kategoriler: string[], seriler: SeriVeri[]): EChartsOption {
  const cokSeri = seriler.length > 1;
  return {
    grid: { left: 6, right: 14, top: cokSeri ? 30 : 18, bottom: 4, containLabel: true },
    tooltip: ipucu('axis'),
    legend: cokSeri
      ? { top: 0, right: 0, textStyle: { color: RENKLER.metinSoluk }, icon: 'roundRect' }
      : undefined,
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: kategoriler,
      axisLabel: { color: RENKLER.metinSoluk, fontFamily: GOVDE, fontSize: 13 },
      axisLine: { lineStyle: { color: RENKLER.kenarlik } },
      axisTick: { show: false },
    },
    yAxis: {
      type: 'value',
      min: 0,
      splitLine: { lineStyle: { color: IZGARA_RENK } },
      axisLabel: { color: RENKLER.metinSoluk, fontFamily: GOVDE, formatter: eksenSayisi },
    },
    series: seriler.map((s, i) => {
      const renk = s.renk ?? GRAFIK_PALETI[i % GRAFIK_PALETI.length]!;
      return {
        name: s.ad,
        type: 'line',
        smooth: false,
        showSymbol: false,
        connectNulls: false,
        lineStyle: { color: renk, width: 2, type: s.kesikli ? 'dashed' : 'solid' },
        itemStyle: { color: renk },
        areaStyle: s.kesikli
          ? undefined
          : {
              color: {
                type: 'linear',
                x: 0,
                y: 0,
                x2: 0,
                y2: 1,
                colorStops: [
                  { offset: 0, color: saydam(renk, 0.28) },
                  { offset: 1, color: saydam(renk, 0) },
                ],
              },
            },
        data: s.veri,
      };
    }),
  };
}

/** Yığın çubuk grafiği (ör. stok giriş/çıkış, makine bazlı üretim kırılımı). */
export function yiginCubukSecenek(kategoriler: string[], seriler: SeriVeri[]): EChartsOption {
  return {
    grid: { left: 6, right: 14, top: 30, bottom: 4, containLabel: true },
    tooltip: ipucu('axis'),
    legend: { top: 0, right: 0, textStyle: { color: RENKLER.metinSoluk }, icon: 'roundRect' },
    xAxis: {
      type: 'category',
      data: kategoriler,
      axisLabel: { color: RENKLER.metinSoluk, fontFamily: GOVDE, fontSize: 13 },
      axisLine: { lineStyle: { color: RENKLER.kenarlik } },
      axisTick: { show: false },
    },
    yAxis: {
      type: 'value',
      splitLine: { lineStyle: { color: IZGARA_RENK } },
      axisLabel: { color: RENKLER.metinSoluk, fontFamily: GOVDE, formatter: eksenSayisi },
    },
    series: seriler.map((s, i) => ({
      name: s.ad,
      type: 'bar',
      stack: 'toplam',
      barWidth: '52%',
      itemStyle: { color: s.renk ?? GRAFIK_PALETI[i % GRAFIK_PALETI.length]! },
      data: s.veri,
    })),
  };
}

/**
 * Isı haritası (ör. saat × gün üretim/enerji yoğunluğu). ``veri`` [xIndex, yIndex, değer]
 * üçlüleri; renk nötr yüzeyden ``accentRenk`` aksanına yükselir (sıralı skala).
 */
export function isiHaritaSecenek(
  xEtiketler: string[],
  yEtiketler: string[],
  veri: [number, number, number][],
  accentRenk: string = RENKLER.bilgi,
): EChartsOption {
  const enBuyuk = veri.reduce((m, v) => Math.max(m, v[2]), 0);
  return {
    grid: { left: 6, right: 10, top: 10, bottom: 40, containLabel: true },
    tooltip: ipucu('item'),
    xAxis: {
      type: 'category',
      data: xEtiketler,
      splitArea: { show: false },
      axisLabel: {
        color: RENKLER.metinSoluk,
        fontFamily: GOVDE,
        fontSize: 12,
      },
      axisLine: { lineStyle: { color: RENKLER.kenarlik } },
      axisTick: { show: false },
    },
    yAxis: {
      type: 'category',
      data: yEtiketler,
      splitArea: { show: false },
      axisLabel: { color: RENKLER.metinSoluk, fontFamily: GOVDE, fontSize: 13 },
      axisLine: { lineStyle: { color: RENKLER.kenarlik } },
      axisTick: { show: false },
    },
    visualMap: {
      min: 0,
      max: enBuyuk || 1,
      calculable: false,
      orient: 'horizontal',
      left: 'center',
      bottom: 0,
      itemWidth: 12,
      itemHeight: 120,
      textStyle: { color: RENKLER.metinSoluk, fontFamily: GOVDE, fontSize: 12 },
      inRange: { color: [saydam(accentRenk, 0.06), saydam(accentRenk, 0.5), accentRenk] },
    },
    series: [
      {
        type: 'heatmap',
        data: veri,
        itemStyle: { borderColor: RENKLER.zemin, borderWidth: 2, borderRadius: 3 },
        emphasis: { itemStyle: { borderColor: RENKLER.kenarlikParlak } },
      },
    ],
  };
}

/** Küçük sparkline (eksen/ızgara yok) — KpiKart ve tablo hücreleri için. */
export function sparklineSecenek(veri: number[], renk: string = RENKLER.bilgi): EChartsOption {
  return {
    grid: { left: 1, right: 1, top: 3, bottom: 1 },
    xAxis: { type: 'category', show: false, boundaryGap: false, data: veri.map((_, i) => i) },
    yAxis: { type: 'value', show: false, min: 'dataMin', max: 'dataMax' },
    series: [
      {
        type: 'line',
        smooth: false,
        showSymbol: false,
        silent: true,
        lineStyle: { color: renk, width: 1.6 },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: saydam(renk, 0.24) },
              { offset: 1, color: saydam(renk, 0) },
            ],
          },
        },
        data: veri,
      },
    ],
  };
}

/**
 * Pareto grafiği (kalite hata türü / duruş nedeni) — çubuklar azalan sıralı + ikincil
 * eksende kümülatif yüzde çizgisi. Girdi sıralanmamış olabilir; burada azalan sıralanır.
 */
export function paretoSecenek(veri: { ad: string; deger: number }[]): EChartsOption {
  const sirali = [...veri].sort((a, b) => b.deger - a.deger);
  const toplam = sirali.reduce((s, v) => s + v.deger, 0) || 1;
  let birikimli = 0;
  const kumulatif = sirali.map((v) => {
    birikimli += v.deger;
    return Math.round((birikimli / toplam) * 100);
  });
  return {
    grid: { left: 6, right: 6, top: 24, bottom: 4, containLabel: true },
    tooltip: ipucu('axis'),
    xAxis: {
      type: 'category',
      data: sirali.map((v) => v.ad),
      axisLabel: KATEGORI_ETIKETI,
      axisLine: { lineStyle: { color: RENKLER.kenarlik } },
      axisTick: { show: false },
    },
    yAxis: [
      {
        type: 'value',
        splitLine: { lineStyle: { color: IZGARA_RENK } },
        axisLabel: { color: RENKLER.metinSoluk, fontFamily: GOVDE, formatter: eksenSayisi },
      },
      {
        type: 'value',
        min: 0,
        max: 100,
        splitLine: { show: false },
        axisLabel: {
          color: RENKLER.metinSoluk,
          fontFamily: GOVDE,
          formatter: (v: number) => yuzdeMetni(v),
        },
      },
    ],
    series: [
      {
        type: 'bar',
        barWidth: '52%',
        itemStyle: { color: RENKLER.vurgu, borderRadius: [6, 6, 2, 2] },
        data: sirali.map((v) => v.deger),
      },
      {
        type: 'line',
        yAxisIndex: 1,
        smooth: false,
        symbol: 'circle',
        symbolSize: 6,
        lineStyle: { color: RENKLER.metinSoluk, width: 2 },
        itemStyle: { color: RENKLER.metinSoluk },
        data: kumulatif,
      },
    ],
  };
}

/**
 * SPC kontrol kartı (S26): noktalar + merkez çizgi + üst/alt kontrol limitleri (kesikli).
 * İhlal eden noktalar kırmızı ve büyük; ipucunda alt grup sırası ve değer görünür. Tolerans
 * çizgileri (ölçüm spesifikasyonu) yalnız X̄ kartında ve ayrı bir renkte: kontrol limiti ile
 * spesifikasyon limiti karıştırılmasın (kalite eğitiminin en sık hatası).
 */
export function kontrolKartiSecenek(girdi: {
  siralar: number[];
  degerler: number[];
  cl: number;
  ucl: number;
  lcl: number;
  ihlalIndeksleri: Set<number>;
  ondalik?: number;
  /** Çizim alanının yaklaşık yüksekliği (px); etiket aralığı buna göre hesaplanır. */
  yukseklik?: number;
  tolerans?: { alt: number | null; ust: number | null };
  etiketler: { cl: string; ucl: string; lcl: string; alt?: string; ust?: string };
}): EChartsOption {
  const { siralar, degerler, cl, ucl, lcl, ihlalIndeksleri, tolerans, etiketler } = girdi;
  const ondalik = girdi.ondalik ?? 3;
  const yatay = (y: number, ad: string, renk: string, kesikli: boolean) => ({
    yAxis: y,
    name: ad,
    lineStyle: { color: renk, type: kesikli ? ('dashed' as const) : ('solid' as const), width: 1 },
    label: {
      formatter: `${ad} ${sayiSabit(y, ondalik)}`,
      color: renk,
      fontFamily: GOVDE,
      fontSize: 13,
      position: 'end' as const,
      distance: 8,
      offset: [0, 0] as [number, number],
    },
  });
  const cizgiler = [
    yatay(cl, etiketler.cl, RENKLER.metinSoluk, false),
    yatay(ucl, etiketler.ucl, RENKLER.uyari, true),
    yatay(lcl, etiketler.lcl, RENKLER.uyari, true),
  ];
  if (tolerans?.alt != null)
    cizgiler.push(yatay(tolerans.alt, etiketler.alt ?? 'ASL', RENKLER.mor, true));
  if (tolerans?.ust != null)
    cizgiler.push(yatay(tolerans.ust, etiketler.ust ?? 'ÜSL', RENKLER.mor, true));
  const tumY = [
    ...degerler,
    ucl,
    lcl,
    ...(tolerans?.alt != null ? [tolerans.alt] : []),
    ...(tolerans?.ust != null ? [tolerans.ust] : []),
  ];
  const enKucuk = Math.min(...tumY);
  const enBuyuk = Math.max(...tumY);
  const pay = (enBuyuk - enKucuk) * 0.08 || 1;
  // Birbirine yakın sınırların etiketleri üst üste binmesin: sağ kenar boşluğunda yukarıdan aşağı
  // en az bir satır aralıkla dizilir, çizginin kendisi yerinde kalır.
  const pikselBasina = (girdi.yukseklik ?? 240) / (enBuyuk - enKucuk + 2 * pay);
  let onceki = -Infinity;
  for (const c of [...cizgiler].sort((a, b) => b.yAxis - a.yAxis)) {
    const y = (enBuyuk + pay - c.yAxis) * pikselBasina;
    const yer = Math.max(y, onceki + 17);
    c.label.offset = [0, Math.round(yer - y)];
    onceki = yer;
  }
  const etiketGenisligi = Math.max(...cizgiler.map((c) => c.label.formatter.length)) * 7 + 12;
  return {
    animation: false,
    grid: { left: 6, right: etiketGenisligi, top: 16, bottom: 4, containLabel: true },
    tooltip: {
      ...ipucu('axis'),
      valueFormatter: (v) => (typeof v === 'number' ? sayiSabit(v, ondalik) : String(v)),
    },
    xAxis: {
      type: 'category',
      data: siralar.map(String),
      axisLabel: {
        color: RENKLER.metinSoluk,
        fontFamily: GOVDE,
        fontSize: 12,
      },
      axisLine: { lineStyle: { color: RENKLER.kenarlik } },
      axisTick: { show: false },
    },
    yAxis: {
      type: 'value',
      min: Number((enKucuk - pay).toFixed(ondalik)),
      max: Number((enBuyuk + pay).toFixed(ondalik)),
      splitLine: { lineStyle: { color: IZGARA_RENK } },
      axisLabel: {
        color: RENKLER.metinSoluk,
        fontFamily: GOVDE,
        fontSize: 12,
        formatter: eksenSayisi,
      },
    },
    series: [
      {
        type: 'line',
        data: degerler.map((d, i) => ({
          value: d,
          symbolSize: ihlalIndeksleri.has(i) ? 10 : 5,
          itemStyle: { color: ihlalIndeksleri.has(i) ? RENKLER.hata : RENKLER.bilgi },
        })),
        lineStyle: { color: RENKLER.bilgi, width: 1.5 },
        symbol: 'circle',
        markLine: { symbol: 'none', silent: true, data: cizgiler },
      },
    ],
  };
}
