/**
 * Dış self-servis portal `/dis`: üst şerit (marka, kullanıcı, çıkış), başlıkta müşteri firmanın adı,
 * altında Taleplerim ve Yeni talep. Durum adları müşteri dilindedir (`dis.durum_*`); talep
 * detayında durumun adımları gösterilir. Menü, komut paleti ve bildirim bilerek yoktur.
 */

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LogoutOutlined, PlusOutlined } from '@ant-design/icons';
import { Button, Card, Drawer, Form, Grid, Input, Select, Steps, Tag, Tabs } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useNavigate } from 'react-router-dom';

import { baslat } from '@/components/baslat';
import { satirAc } from '@/components/satirAc';
import { useSekmeBasligi } from '@/components/sekmeBasligi';
import { cikisYap } from '@/api/kimlik';
import { DilDugmesi } from '@/components/DilDugmesi';
import { DurumPim } from '@/components/DurumPim';
import { TemaDugmesi } from '@/components/TemaDugmesi';
import { LogoIsareti } from '@/components/Marka';
import { SunucuTablo } from '@/components/SunucuTablo';
import { useSayfaParam } from '@/modules/ortak/useSayfaParam';
import { useAuthStore } from '@/store/authStore';
import { RENKLER } from '@/tema/tema';

import { type DisTalep, useDisDurum, useDisTalepler, useDisTalepOlustur } from './hooks';

const DURUM_RENGI: Record<string, string> = {
  acik: RENKLER.uyari,
  inceleniyor: RENKLER.vurgu,
  cozuldu: RENKLER.basari,
  kapandi: RENKLER.metinSoluk,
  iptal: RENKLER.hata,
};

// Durum zaman çizelgesi sırası (iptal ayrı ele alınır — akış dışı terminal).
const DURUM_SIRASI = ['acik', 'inceleniyor', 'cozuldu', 'kapandi'] as const;

const TURLER = ['teklif', 'destek', 'sikayet', 'bilgi', 'diger'] as const;
const ONCELIKLER = ['dusuk', 'orta', 'yuksek'] as const;

function DurumEtiketi({ durum }: { durum: string }) {
  const { t } = useTranslation();
  return (
    <DurumPim
      renk={DURUM_RENGI[durum] ?? RENKLER.metinSoluk}
      etiket={t(`dis.durum_${durum}`, durum)}
    />
  );
}

/** Talep detayı: açıklama + müşteri-dili durum zaman çizelgesi. */
function TalepDetayCekmece({ talep, kapat }: { talep: DisTalep | null; kapat: () => void }) {
  const { t, i18n } = useTranslation();
  const indeks = talep ? DURUM_SIRASI.indexOf(talep.durum as (typeof DURUM_SIRASI)[number]) : -1;

  return (
    <Drawer
      open={talep !== null}
      onClose={kapat}
      title={talep ? `${talep.kod} · ${talep.baslik}` : ''}
      size={440}
    >
      {talep && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div>
            <DurumEtiketi durum={talep.durum} />
            <Tag variant="filled">{t(`dis.tur_${talep.tur}`, talep.tur)}</Tag>
            <span style={{ color: 'var(--metin-soluk)', fontSize: 13.5, marginLeft: 8 }}>
              {new Date(talep.olusturma_tarihi).toLocaleString(i18n.language)}
            </span>
          </div>
          {talep.aciklama && <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{talep.aciklama}</p>}
          {talep.durum === 'iptal' ? (
            <Tag variant="filled" style={{ color: RENKLER.hata, alignSelf: 'flex-start' }}>
              {t('dis.durum_iptal')}
            </Tag>
          ) : (
            <Steps
              orientation="vertical"
              size="small"
              current={indeks}
              items={DURUM_SIRASI.map((d) => ({ title: t(`dis.durum_${d}`) }))}
            />
          )}
        </div>
      )}
    </Drawer>
  );
}

function Taleplerim() {
  const { t, i18n } = useTranslation();
  const [param, paramDegistir] = useSayfaParam();
  const { data, isPending, isError } = useDisTalepler(param);
  const [secili, setSecili] = useState<DisTalep | null>(null);

  // Telefonda (md altı) tablo yatay kaydırıyordu: başlık talep numarasının altına iner,
  // tür ve tarih çekmecede görünür; numara + başlık + durum ekrana sığar.
  const dar = !Grid.useBreakpoint().md;
  const kolonlar: ColumnsType<DisTalep> = [
    {
      title: dar ? t('dis.baslik') : t('dis.kod'),
      dataIndex: 'kod',
      key: 'kod',
      render: (v: string, k) =>
        dar ? (
          <span>
            <span className="varlik-ad" style={{ display: 'block', whiteSpace: 'normal' }}>
              {k.baslik}
            </span>
            <span className="varlik-alt sayisal">{v}</span>
          </span>
        ) : (
          <span className="sayisal">{v}</span>
        ),
    },
    ...(dar ? [] : [{ title: t('dis.baslik'), dataIndex: 'baslik', key: 'baslik' }]),
    ...(dar
      ? []
      : [
          {
            title: t('dis.tur'),
            dataIndex: 'tur',
            key: 'tur',
            render: (v: string) => <Tag variant="filled">{t(`dis.tur_${v}`, v)}</Tag>,
          },
        ]),
    {
      title: t('dis.durum'),
      dataIndex: 'durum',
      key: 'durum',
      render: (durum: string) => <DurumEtiketi durum={durum} />,
    },
    ...(dar
      ? []
      : [
          {
            title: t('dis.tarih'),
            dataIndex: 'olusturma_tarihi',
            key: 'olusturma_tarihi',
            render: (v: string) => (
              <span className="sayisal">{new Date(v).toLocaleDateString(i18n.language)}</span>
            ),
          },
        ]),
  ];

  return (
    <>
      <SunucuTablo<DisTalep>
        kolonlar={kolonlar}
        veri={data?.veri ?? []}
        meta={data?.meta}
        yukleniyor={isPending}
        param={param}
        paramDegistir={paramDegistir}
        rowKey="id"
        onRow={(kayit) => satirAc(() => setSecili(kayit))}
        bosMetin={isError ? t('ortak.hata_baslik') : t('dis.talep_bos')}
      />
      <TalepDetayCekmece talep={secili} kapat={() => setSecili(null)} />
    </>
  );
}

function YeniTalep({ tamamlandi }: { tamamlandi: () => void }) {
  const { t } = useTranslation();
  const [form] = Form.useForm();
  const olustur = useDisTalepOlustur();

  const gonder = async () => {
    const v = (await form.validateFields()) as {
      baslik: string;
      aciklama?: string;
      tur: string;
      oncelik: string;
    };
    await olustur.mutateAsync({ ...v, aciklama: v.aciklama ?? '' });
    form.resetFields();
    tamamlandi();
  };

  return (
    <Form
      form={form}
      layout="vertical"
      requiredMark="optional"
      style={{ maxWidth: 560 }}
      initialValues={{ tur: 'destek', oncelik: 'orta' }}
    >
      <Form.Item name="baslik" label={t('dis.baslik')} rules={[{ required: true }]}>
        <Input maxLength={200} placeholder={t('dis.baslik_ornek')} />
      </Form.Item>
      <Form.Item name="aciklama" label={t('dis.aciklama')}>
        <Input.TextArea rows={5} maxLength={2000} showCount />
      </Form.Item>
      <Form.Item name="tur" label={t('dis.tur')}>
        <Select options={TURLER.map((v) => ({ value: v, label: t(`dis.tur_${v}`) }))} />
      </Form.Item>
      <Form.Item name="oncelik" label={t('dis.oncelik')}>
        <Select options={ONCELIKLER.map((v) => ({ value: v, label: t(`dis.oncelik_${v}`) }))} />
      </Form.Item>
      <Button
        type="primary"
        icon={<PlusOutlined />}
        loading={olustur.isPending}
        onClick={() => baslat(gonder())}
      >
        {t('dis.gonder')}
      </Button>
    </Form>
  );
}

export function DisPortalSayfasi() {
  const { t } = useTranslation();
  useSekmeBasligi(t('dis.portal_baslik'));
  const navigate = useNavigate();
  const kullanici = useAuthStore((s) => s.kullanici);
  const { data: durum } = useDisDurum();
  const [aktifSekme, setAktifSekme] = useState('taleplerim');

  return (
    <div className="dis-sayfa">
      <header className="dis-ust">
        <LogoIsareti boyut={28} />
        <span className="dis-ust-ad">{t('dis.portal_baslik')}</span>
        <div className="dis-ust-sag">
          <span className="dis-ust-ikincil">{kullanici?.ad_soyad || kullanici?.eposta}</span>
          <DilDugmesi className="bar-dugme metinli" />
          <TemaDugmesi />
          <Button
            icon={<LogoutOutlined />}
            onClick={() => {
              void cikisYap().then(() => navigate('/giris', { replace: true }));
            }}
          >
            {t('ortak.cikis')}
          </Button>
        </div>
      </header>

      <main className="dis-icerik">
        <div className="sayfa-baslik">
          <div className="sayfa-baslik-metin">
            <h1>{durum?.firma_ad ?? t('dis.portal_baslik')}</h1>
            <div className="sayfa-alt">
              {durum
                ? durum.acik > 0
                  ? t('dis.acik_talep', { adet: durum.acik })
                  : t('dis.acik_talep_yok')
                : ' '}
            </div>
          </div>
        </div>
        <Card styles={{ body: { padding: 18 } }}>
          <Tabs
            activeKey={aktifSekme}
            onChange={setAktifSekme}
            items={[
              { key: 'taleplerim', label: t('dis.taleplerim'), children: <Taleplerim /> },
              {
                key: 'yeni',
                label: t('dis.yeni_talep'),
                children: <YeniTalep tamamlandi={() => setAktifSekme('taleplerim')} />,
              },
            ]}
          />
        </Card>
      </main>
    </div>
  );
}
