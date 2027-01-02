/**
 * Saha cihazları çalışma alanı — KPI şeridi (kayıtlı cihaz + çevrimiçi + bugün ölçüm + protokol
 * türü; `/saha/ozet`) + zengin tablo (varlık hücre + protokol pimi + **çevrimiçi/çevrimdışı
 * pimi** son görülme <5dk) + canlı ``son_gorulme``. ``saha:yaz`` cihaz ekler.
 */

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ApiOutlined, ClockCircleOutlined, PlusOutlined, WifiOutlined } from '@ant-design/icons';
import { Button, Card } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';

import { zamanMetni } from '@/i18n/tarih';
import { kolonlardanSutunlar } from '@/components/disaAktar';
import { DurumPim } from '@/components/DurumPim';
import { OzetSerit, type OzetMetrik } from '@/components/OzetSerit';
import { SayfaBaslik } from '@/components/SayfaBaslik';
import { SayfaKapsayici } from '@/components/SayfaKapsayici';
import { SunucuTablo } from '@/components/SunucuTablo';
import { useSayfaParam } from '@/modules/ortak/useSayfaParam';
import { useAuthStore } from '@/store/authStore';
import { RENKLER } from '@/tema/tema';

import { CihazFormu } from './CihazFormu';
import { type Cihaz, useCihazlar, useSahaOzet } from './hooks';

/** Son görülme <5 dk → çevrimiçi. */
function cevrimici(sonGorulme: string | null): boolean {
  return sonGorulme != null && dayjs().diff(dayjs(sonGorulme), 'minute') < 5;
}

export function CihazListesi() {
  const { t } = useTranslation();
  const yazabilir = useAuthStore((s) => s.izinVar('saha:yaz'));
  const [formAcik, setFormAcik] = useState(false);
  const [param, paramDegistir] = useSayfaParam();
  const { data, isPending, isError } = useCihazlar(param);
  const { data: ozet, isPending: ozetYukleniyor } = useSahaOzet();

  const metrikler: OzetMetrik[] = ozet
    ? [
        {
          anahtar: 'cihaz',
          baslik: t('saha.kpi_cihaz'),
          deger: String(ozet.toplam_cihaz),
          ikon: <WifiOutlined />,
        },
        {
          anahtar: 'online',
          baslik: t('saha.kpi_cevrimici'),
          deger: String(ozet.cevrimici),
          ikon: <ApiOutlined />,
        },
        {
          anahtar: 'olcum',
          baslik: t('saha.kpi_olcum'),
          deger: String(ozet.bugun_olcum),
          ikon: <ClockCircleOutlined />,
        },
        {
          anahtar: 'protokol',
          baslik: t('saha.kpi_protokol'),
          deger: String(ozet.protokol_dagilimi.length),
          ikon: <ApiOutlined />,
        },
      ]
    : [];

  const kolonlar: ColumnsType<Cihaz> = [
    {
      title: t('saha.ad'),
      key: 'ad',
      sorter: true,
      render: (_v: unknown, c: Cihaz) => (
        <span className="varlik-hucre">
          <span>
            <span className="varlik-ad" style={{ display: 'block' }}>
              {c.ad}
            </span>
            <span className="varlik-alt sayisal">{c.kod}</span>
          </span>
        </span>
      ),
    },
    {
      title: t('saha.protokol'),
      dataIndex: 'protokol',
      key: 'protokol',
      sorter: true,
      render: (p: string) => (
        <DurumPim renk={RENKLER.metinSoluk} etiket={t(`saha.protokol_${p}`, p)} solgun />
      ),
    },
    {
      title: t('saha.durum'),
      key: 'cevrimici',
      render: (_v: unknown, c: Cihaz) => {
        const online = cevrimici(c.son_gorulme ?? null);
        return (
          <DurumPim
            renk={online ? RENKLER.basari : RENKLER.metinSoluk}
            etiket={online ? t('saha.cevrimici') : t('saha.cevrimdisi')}
            solgun={!online}
          />
        );
      },
    },
    {
      title: t('saha.son_gorulme'),
      dataIndex: 'son_gorulme',
      key: 'son_gorulme',
      sorter: true,
      align: 'right',
      render: (v: string | null) =>
        v ? (
          <span className="sayisal">{zamanMetni(v)}</span>
        ) : (
          <span style={{ color: 'var(--metin-soluk)' }}>—</span>
        ),
    },
  ];

  return (
    <SayfaKapsayici>
      <SayfaBaslik
        baslik={t('menu.saha')}
        alt={t('saha.alt')}
        sag={
          yazabilir && (
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setFormAcik(true)}>
              {t('saha.cihaz_ekle')}
            </Button>
          )
        }
      />
      <OzetSerit metrikler={metrikler} yukleniyor={ozetYukleniyor} veriYok={!ozet} />
      <div style={{ height: 20 }} />
      <Card styles={{ body: { padding: 18 } }}>
        <SunucuTablo<Cihaz>
          disaAktar={{
            yol: '/saha/cihazlar',
            dosya: 'saha-cihazlari',
            sutunlar: kolonlardanSutunlar(kolonlar),
          }}
          kolonlar={kolonlar}
          veri={data?.veri ?? []}
          meta={data?.meta}
          yukleniyor={isPending}
          param={param}
          paramDegistir={paramDegistir}
          rowKey="id"
          aramaYer={t('saha.ara')}
          bosMetin={isError ? t('ortak.hata_baslik') : t('saha.bos')}
        />
      </Card>
      <CihazFormu acik={formAcik} kapat={() => setFormAcik(false)} />
    </SayfaKapsayici>
  );
}
