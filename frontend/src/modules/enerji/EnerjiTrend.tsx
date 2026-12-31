/** Enerji tüketim trendi (ECharts çizgi). Tür + aralık (saat/gün) filtreleri; CAGG'den okur. */

import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, Segmented, Select, Space } from 'antd';
import dayjs from 'dayjs';

import { EGrafik } from '@/components/grafik/EGrafik';
import { cizgiSecenek } from '@/components/grafik/grafikSecenek';

import { useEnerjiTrend } from './hooks';

const TURLER = ['elektrik', 'dogalgaz', 'su', 'hava', 'buhar'];

export function EnerjiTrend() {
  const { t } = useTranslation();
  const [tur, setTur] = useState('elektrik');
  const [aralik, setAralik] = useState('saat');
  const { data: noktalar } = useEnerjiTrend({ enerji_turu: tur, aralik });
  // Farklı birimler (kWh, m³) aynı çizgide toplanmaz; seçili birimin serisi çizilir.
  const birimler = useMemo(() => [...new Set((noktalar ?? []).map((n) => n.birim))], [noktalar]);
  const [seciliBirim, setSeciliBirim] = useState<string>();
  const birim = birimler.find((b) => b === seciliBirim) ?? birimler[0];
  const data = useMemo(() => noktalar?.filter((n) => n.birim === birim), [noktalar, birim]);

  const secenek = useMemo(
    () =>
      cizgiSecenek(
        (data ?? []).map((n) => ({
          // Eksen etiketi kısa: saatlikte gün.ay saat:dk, günlükte yalnız gün.ay.yıl (saniyesiz,
          // eksenin başında kırpılmayan uzunlukta).
          zaman: dayjs(n.zaman).format(aralik === 'saat' ? 'DD.MM HH:mm' : 'DD.MM.YYYY'),
          deger: n.toplam,
        })),
      ),
    [data, aralik],
  );

  return (
    <Card
      title={birim ? `${t('menu.enerji_trend')} (${birim})` : t('menu.enerji_trend')}
      extra={
        <Space>
          {birimler.length > 1 && (
            <Segmented
              value={birim}
              onChange={(v) => setSeciliBirim(String(v))}
              options={birimler}
              aria-label={t('enerji.birim')}
            />
          )}
          <Select
            aria-label={t('enerji.enerji_turu')}
            value={tur}
            onChange={setTur}
            options={TURLER.map((x) => ({ value: x, label: t(`enerji.tur_${x}`) }))}
            style={{ width: 150 }}
          />
          <Segmented
            aria-label={t('ortak.aralik')}
            value={aralik}
            onChange={(v) => setAralik(String(v))}
            options={[
              { value: 'saat', label: t('enerji.aralik_saat') },
              { value: 'gun', label: t('enerji.aralik_gun') },
            ]}
          />
        </Space>
      }
    >
      <EGrafik secenek={secenek} yukseklik={280} />
    </Card>
  );
}
