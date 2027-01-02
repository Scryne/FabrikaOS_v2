/**
 * Abonelik listesi — tenant × plan × durum birleşik görünümü (salt-okunur;
 * plan değişikliği tenant detayından yapılır).
 */

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Table, Tag } from 'antd';
import type { ColumnsType } from 'antd/es/table';

import { BosDurum } from '@/components/BosDurum';
import { OkunduysaBos } from '@/components/OkunduysaBos';
import { PanelKart } from '@/components/PanelKart';
import { satirAc } from '@/components/satirAc';
import { usePlatformAbonelikler } from './hooks';
import type { AbonelikSatir } from './hooks';
import { PlatformBaslik } from './PlatformBaslik';

export function AbonelikListesi() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [sayfa, setSayfa] = useState(1);
  const { data, isLoading } = usePlatformAbonelikler(sayfa, 20);

  const kolonlar: ColumnsType<AbonelikSatir> = [
    {
      title: t('platform.slug'),
      dataIndex: 'tenant_slug',
      render: (v: string) => <span className="sayisal">{v}</span>,
    },
    { title: t('platform.ad'), dataIndex: 'tenant_ad' },
    {
      title: t('platform.plan'),
      dataIndex: 'plan_kodu',
      render: (v: string) => <Tag variant="filled">{v}</Tag>,
    },
    {
      title: t('platform.durum'),
      dataIndex: 'durum',
      render: (v: string) => t(`platform.ab_${v}`, v),
    },
    {
      title: t('platform.baslangic'),
      dataIndex: 'baslangic_tarihi',
      render: (v: string) => new Date(v).toLocaleDateString(i18n.language),
    },
    {
      title: t('platform.bitis'),
      dataIndex: 'bitis_tarihi',
      render: (v: string | null) => (v ? new Date(v).toLocaleDateString(i18n.language) : '—'),
    },
  ];

  return (
    <div>
      <PlatformBaslik baslik={t('platform.abonelikler')} />
      <PanelKart>
        {' '}
        <Table<AbonelikSatir>
          scroll={{ x: 'max-content' }}
          rowKey="id"
          size="middle"
          loading={isLoading}
          columns={kolonlar}
          dataSource={data?.veri ?? []}
          locale={{
            emptyText: (
              <OkunduysaBos veri={data}>
                <BosDurum baslik={t('platform.abonelik_bos')} />
              </OkunduysaBos>
            ),
          }}
          onRow={(k) => satirAc(() => navigate(`/platform/tenantlar/${k.tenant_id}`))}
          pagination={{
            current: data?.meta.sayfa ?? sayfa,
            pageSize: data?.meta.adet ?? 20,
            total: data?.meta.toplam ?? 0,
            showSizeChanger: false,
            onChange: setSayfa,
          }}
        />
      </PanelKart>{' '}
    </div>
  );
}
