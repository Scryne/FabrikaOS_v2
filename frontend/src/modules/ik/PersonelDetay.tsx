/**
 * Personel detay sayfası — özlük künyesi (KVKK: TC maskeli) + sekmeler: fazla mesai / zimmet /
 * sertifika (her biri alt-liste + "ekle"). Başlıkta "izin talebi oluştur" (personel önseçili).
 * Yazma aksiyonları ``ik:yaz``; fazla mesai onayı ``ik:onay``.
 */

import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeftOutlined,
  CalendarOutlined,
  ClockCircleOutlined,
  EditOutlined,
  InboxOutlined,
  PlusOutlined,
  SafetyCertificateOutlined,
} from '@ant-design/icons';
import { Button, Descriptions, Space, Table, Tabs, Tag } from 'antd';
import type { ColumnsType } from 'antd/es/table';

import { sayiMetni } from '@/i18n/sayi';
import { tarihMetni } from '@/i18n/tarih';
import { DetayBekliyor } from '@/components/DetayBekliyor';
import { OzetSerit, type OzetMetrik } from '@/components/OzetSerit';
import { PanelKart } from '@/components/PanelKart';
import { SayfaBaslik } from '@/components/SayfaBaslik';
import { SayfaKapsayici } from '@/components/SayfaKapsayici';
import { useAuthStore } from '@/store/authStore';

import { MesaiFormu, SertifikaFormu, ZimmetFormu } from './AltKayitFormlari';
import { useIzinBakiyesi } from './olgunlukHooks';
import { IzinBakiyesiSekmesi, KontrolListesiSekmesi, YoneticiSecici } from './PersonelOlgunluk';
import {
  type FazlaMesai,
  type Sertifika,
  type Zimmet,
  useMesaiOnayla,
  useMesailer,
  usePersonel,
  useSertifikalar,
  useZimmetIade,
  useZimmetler,
} from './hooks';
import { IzinFormu } from './IzinFormu';
import { PersonelFormu } from './PersonelFormu';
import { ZimmetDurumEtiketi } from './rozetler';

function MesaiSekmesi({ personelId }: { personelId: number }) {
  const { t } = useTranslation();
  const yazabilir = useAuthStore((s) => s.izinVar('ik:yaz'));
  const onaylayabilir = useAuthStore((s) => s.izinVar('ik:onay'));
  const { data } = useMesailer(personelId);
  const onayla = useMesaiOnayla();
  const [formAcik, setFormAcik] = useState(false);

  const kolonlar: ColumnsType<FazlaMesai> = [
    { title: t('ik.tarih'), dataIndex: 'tarih', key: 'tarih', render: tarihMetni },
    {
      title: t('ik.saat'),
      dataIndex: 'saat',
      key: 'saat',
      align: 'right',
      render: (v: number) => <span className="sayisal">{v}</span>,
    },
    { title: t('ik.aciklama'), dataIndex: 'aciklama', key: 'aciklama' },
    {
      title: t('ik.onayli'),
      dataIndex: 'onayli',
      key: 'onayli',
      render: (v: boolean, k) =>
        v ? (
          <Tag color="success" variant="filled">
            {t('ik.onayli_evet')}
          </Tag>
        ) : onaylayabilir ? (
          <Button
            size="small"
            loading={onayla.isPending}
            onClick={() => onayla.mutate({ id: k.id, personelId })}
          >
            {t('ik.onayla')}
          </Button>
        ) : (
          <Tag variant="filled">{t('ik.onayli_hayir')}</Tag>
        ),
    },
  ];

  return (
    <>
      {yazabilir && (
        <Button
          type="dashed"
          icon={<PlusOutlined />}
          style={{ marginBottom: 12 }}
          onClick={() => setFormAcik(true)}
        >
          {t('ik.mesai_yeni')}
        </Button>
      )}
      <Table<FazlaMesai>
        rowKey="id"
        size="small"
        pagination={false}
        scroll={{ x: 'max-content' }}
        dataSource={data ?? []}
        columns={kolonlar}
      />
      <MesaiFormu acik={formAcik} kapat={() => setFormAcik(false)} personelId={personelId} />
    </>
  );
}

function ZimmetSekmesi({ personelId }: { personelId: number }) {
  const { t } = useTranslation();
  const yazabilir = useAuthStore((s) => s.izinVar('ik:yaz'));
  const { data } = useZimmetler(personelId);
  const iade = useZimmetIade();
  const [formAcik, setFormAcik] = useState(false);

  const kolonlar: ColumnsType<Zimmet> = [
    {
      title: t('ik.demirbas'),
      dataIndex: 'demirbas',
      key: 'demirbas',
      render: (v: string, z) => (
        <Space size={6}>
          {v}
          {z.kategori === 'kkd' && (
            <Tag color="warning" variant="filled">
              {t('ik26.kategori_kkd_kisa')}
            </Tag>
          )}
        </Space>
      ),
    },
    { title: t('ik.seri_no'), dataIndex: 'seri_no', key: 'seri_no' },
    {
      title: t('ik.zimmet_tarihi'),
      dataIndex: 'zimmet_tarihi',
      key: 'zimmet_tarihi',
      render: tarihMetni,
    },
    {
      title: t('ik.durum'),
      dataIndex: 'durum',
      key: 'durum',
      render: (v: string, k) => (
        <Space>
          <ZimmetDurumEtiketi durum={v} />
          {yazabilir && v === 'zimmetli' && (
            <Button
              size="small"
              loading={iade.isPending}
              onClick={() => iade.mutate({ id: k.id, personelId })}
            >
              {t('ik.iade')}
            </Button>
          )}
        </Space>
      ),
    },
  ];

  return (
    <>
      {yazabilir && (
        <Button
          type="dashed"
          icon={<PlusOutlined />}
          style={{ marginBottom: 12 }}
          onClick={() => setFormAcik(true)}
        >
          {t('ik.zimmet_yeni')}
        </Button>
      )}
      <Table<Zimmet>
        rowKey="id"
        size="small"
        pagination={false}
        scroll={{ x: 'max-content' }}
        dataSource={data ?? []}
        columns={kolonlar}
      />
      <ZimmetFormu acik={formAcik} kapat={() => setFormAcik(false)} personelId={personelId} />
    </>
  );
}

function SertifikaSekmesi({ personelId }: { personelId: number }) {
  const { t } = useTranslation();
  const yazabilir = useAuthStore((s) => s.izinVar('ik:yaz'));
  const { data } = useSertifikalar(personelId);
  const [formAcik, setFormAcik] = useState(false);

  const kolonlar: ColumnsType<Sertifika> = [
    { title: t('ik.sertifika_ad'), dataIndex: 'ad', key: 'ad' },
    { title: t('ik.kurum'), dataIndex: 'kurum', key: 'kurum' },
    {
      title: t('ik.alinma_tarihi'),
      dataIndex: 'alinma_tarihi',
      key: 'alinma_tarihi',
      render: tarihMetni,
    },
    {
      title: t('ik.gecerlilik_tarihi'),
      dataIndex: 'gecerlilik_tarihi',
      key: 'gecerlilik_tarihi',
      render: tarihMetni,
    },
  ];

  return (
    <>
      {yazabilir && (
        <Button
          type="dashed"
          icon={<PlusOutlined />}
          style={{ marginBottom: 12 }}
          onClick={() => setFormAcik(true)}
        >
          {t('ik.sertifika_yeni')}
        </Button>
      )}
      <Table<Sertifika>
        rowKey="id"
        size="small"
        pagination={false}
        scroll={{ x: 'max-content' }}
        dataSource={data ?? []}
        columns={kolonlar}
      />
      <SertifikaFormu acik={formAcik} kapat={() => setFormAcik(false)} personelId={personelId} />
    </>
  );
}

export function PersonelDetay() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const params = useParams();
  const id = Number(params.id);
  const yazabilir = useAuthStore((s) => s.izinVar('ik:yaz'));
  const kayitSorgu = usePersonel(id);
  const { data: personel, isPending } = kayitSorgu;
  // Alt-listeler KPI şeridi için üstte de çekilir (sekmelerle aynı anahtar → React Query dedup).
  const mesailer = useMesailer(id);
  const zimmetler = useZimmetler(id);
  const sertifikalar = useSertifikalar(id);
  const bakiye = useIzinBakiyesi(id);
  const [duzenle, setDuzenle] = useState(false);
  const [izinAcik, setIzinAcik] = useState(false);

  const onayliMesai = (mesailer.data ?? []).filter((m) => m.onayli).reduce((a, m) => a + m.saat, 0);
  const acikZimmet = (zimmetler.data ?? []).filter((z) => z.durum === 'zimmetli').length;
  const sertifikaSayisi = (sertifikalar.data ?? []).length;

  const ozetMetrikler: OzetMetrik[] = [
    {
      anahtar: 'izin',
      // S26-B: kanuni hakedişten kalan gün (işe giriş tarihi yoksa hesaplanamaz).
      baslik: t('ik26.kalan_izin'),
      deger: personel?.ise_giris_tarihi ? String(bakiye.data?.bakiye ?? '…') : '—',
      birim: personel?.ise_giris_tarihi ? t('ik.birim_gun') : undefined,
      ikon: <CalendarOutlined />,
    },
    {
      anahtar: 'mesai',
      baslik: t('ik.kpi_mesai'),
      deger: sayiMetni(onayliMesai),
      birim: t('ik.birim_saat'),
      ikon: <ClockCircleOutlined />,
    },
    {
      anahtar: 'zimmet',
      baslik: t('ik.kpi_zimmet'),
      deger: String(acikZimmet),
      ikon: <InboxOutlined />,
    },
    {
      anahtar: 'sertifika',
      baslik: t('ik.sekme_sertifika'),
      deger: String(sertifikaSayisi),
      ikon: <SafetyCertificateOutlined />,
    },
  ];

  return (
    <SayfaKapsayici>
      <SayfaBaslik
        baslik={
          <Space size={12} align="center" wrap>
            <Button
              type="text"
              icon={<ArrowLeftOutlined />}
              onClick={() => navigate('/personeller')}
              aria-label={t('ortak.geri')}
            />
            <span>{personel ? `${personel.ad} ${personel.soyad}` : t('menu.personeller')}</span>
            {personel?.unvan && (
              <Tag variant="filled" style={{ fontWeight: 400 }}>
                {personel.unvan}
              </Tag>
            )}
            {personel && !personel.aktif && <Tag variant="filled">{t('ik.aktif_hayir')}</Tag>}
          </Space>
        }
        alt={personel?.sicil_no}
        sag={
          yazabilir &&
          personel && (
            <Space wrap>
              <Button icon={<EditOutlined />} onClick={() => setDuzenle(true)}>
                {t('ortak.duzenle')}
              </Button>
              <Button type="primary" icon={<PlusOutlined />} onClick={() => setIzinAcik(true)}>
                {t('ik.izin_yeni')}
              </Button>
            </Space>
          )
        }
      />

      <div style={{ marginBottom: 16 }}>
        <OzetSerit metrikler={ozetMetrikler} yukleniyor={isPending} veriYok={!personel} />
      </div>

      <PanelKart baslik={t('ik.kunye')}>
        {!personel ? (
          <DetayBekliyor sorgu={kayitSorgu} />
        ) : (
          <Descriptions column={{ xs: 1, sm: 2, md: 3 }} size="small">
            <Descriptions.Item label={t('ik.sicil_no')}>
              <span className="sayisal">{personel.sicil_no}</span>
            </Descriptions.Item>
            <Descriptions.Item label={t('ik.tc_kimlik_no')}>
              <span className="sayisal">{personel.tc_kimlik_no || '—'}</span>
            </Descriptions.Item>
            <Descriptions.Item label={t('ik.departman')}>
              {personel.departman || '—'}
            </Descriptions.Item>
            <Descriptions.Item label={t('ik.unvan')}>{personel.unvan || '—'}</Descriptions.Item>
            <Descriptions.Item label={t('ik26.yonetici')}>
              <YoneticiSecici personel={personel} />
            </Descriptions.Item>
            <Descriptions.Item label={t('ik.telefon')}>{personel.telefon || '—'}</Descriptions.Item>
            <Descriptions.Item label={t('ik.eposta')}>{personel.eposta || '—'}</Descriptions.Item>
            <Descriptions.Item label={t('ik.ise_giris_tarihi')}>
              {tarihMetni(personel.ise_giris_tarihi)}
            </Descriptions.Item>
            <Descriptions.Item label={t('ik.aktif')}>
              <Tag color={personel.aktif ? 'success' : 'default'} variant="filled">
                {personel.aktif ? t('ik.aktif_evet') : t('ik.aktif_hayir')}
              </Tag>
            </Descriptions.Item>
          </Descriptions>
        )}
      </PanelKart>

      {personel && (
        <div style={{ marginTop: 16 }}>
          <PanelKart govdeDolgu={16}>
            <Tabs
              items={[
                {
                  key: 'bakiye',
                  label: t('ik26.sekme_bakiye'),
                  children: <IzinBakiyesiSekmesi personel={personel} />,
                },
                {
                  key: 'mesai',
                  label: t('ik.sekme_mesai'),
                  children: <MesaiSekmesi personelId={id} />,
                },
                {
                  key: 'zimmet',
                  label: t('ik.sekme_zimmet'),
                  children: <ZimmetSekmesi personelId={id} />,
                },
                {
                  key: 'sertifika',
                  label: t('ik.sekme_sertifika'),
                  children: <SertifikaSekmesi personelId={id} />,
                },
                {
                  key: 'kontrol',
                  label: t('ik26.sekme_kontrol'),
                  children: <KontrolListesiSekmesi personelId={id} />,
                },
              ]}
            />
          </PanelKart>
        </div>
      )}
      {personel && (
        <PersonelFormu acik={duzenle} kapat={() => setDuzenle(false)} duzenlenen={personel} />
      )}
      <IzinFormu acik={izinAcik} kapat={() => setIzinAcik(false)} personelId={id} />
    </SayfaKapsayici>
  );
}
