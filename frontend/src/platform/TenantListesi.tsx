/**
 * Tenant listesi — platform ana ekranı: durum/plan/koltuk kullanımı sütunları +
 * slug/ad araması. Satır tıklaması detaya götürür.
 */

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { SearchOutlined } from '@ant-design/icons';
import { Input, Table, Tag } from 'antd';
import type { ColumnsType } from 'antd/es/table';

import { BosDurum } from '@/components/BosDurum';
import { OkunduysaBos } from '@/components/OkunduysaBos';
import { PanelKart } from '@/components/PanelKart';
import { satirAc } from '@/components/satirAc';
import { useTenantlar } from './hooks';
import type { TenantOzet } from './hooks';
import { PlatformBaslik } from './PlatformBaslik';

export function TenantListesi() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [sayfa, setSayfa] = useState(1);
  const [arama, setArama] = useState('');
  const { data, isLoading } = useTenantlar(sayfa, 20, arama);

  const kolonlar: ColumnsType<TenantOzet> = [
    {
      title: t('platform.slug'),
      dataIndex: 'slug',
      render: (v: string) => <span className="sayisal">{v}</span>,
    },
    { title: t('platform.ad'), dataIndex: 'ad' },
    {
      title: t('platform.plan'),
      dataIndex: 'plan_kodu',
      render: (v: string | null) => (v ? <Tag variant="filled">{v}</Tag> : '—'),
    },
    {
      title: t('platform.durum'),
      dataIndex: 'aktif',
      render: (aktif: boolean) =>
        aktif ? (
          <Tag color="success">{t('platform.aktif')}</Tag>
        ) : (
          <Tag color="warning">{t('platform.askida')}</Tag>
        ),
    },
    {
      title: t('platform.koltuk'),
      key: 'koltuk',
      render: (_, k) => (
        <span className="sayisal">
          {k.koltuk_kullanilan ?? '—'} / {k.koltuk_limiti ?? t('platform.koltuk_sinirsiz')}
        </span>
      ),
    },
    {
      title: t('platform.olusturma'),
      dataIndex: 'olusturma_tarihi',
      render: (v: string) => new Date(v).toLocaleDateString(i18n.language),
    },
  ];

  return (
    <div>
      <PlatformBaslik
        baslik={t('platform.tenantlar')}
        alt={data && t('platform.firma_sayisi', { count: data.meta.toplam })}
        sag={
          <Input
            aria-label={t('platform.ara')}
            allowClear
            prefix={<SearchOutlined style={{ color: 'var(--metin-soluk)' }} />}
            placeholder={t('platform.ara')}
            style={{ width: 300, maxWidth: '100%' }}
            onChange={(e) => {
              setArama(e.target.value);
              setSayfa(1);
            }}
          />
        }
      />
      <PanelKart>
        {' '}
        <Table<TenantOzet>
          scroll={{ x: 'max-content' }}
          rowKey="id"
          size="middle"
          loading={isLoading}
          columns={kolonlar}
          dataSource={data?.veri ?? []}
          locale={{
            emptyText: (
              <OkunduysaBos veri={data}>
                <BosDurum baslik={t('platform.firma_bos')} />
              </OkunduysaBos>
            ),
          }}
          onRow={(k) => satirAc(() => navigate(`/platform/tenantlar/${k.id}`))}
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
