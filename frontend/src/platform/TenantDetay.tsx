/**
 * Tenant detayı — künye + plan değiştirme + koltuk kullanımı + entitlement matrisi
 * (modül/özellik switch'leri: değişiklik ANINDA etkili) + KVKK ihraçları + tehlikeli
 * bölge (askıya alma / silme: slug-yazarak-onay modalı).
 */

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { DownloadOutlined, ExportOutlined } from '@ant-design/icons';
import { App as AntdApp, Button, Card, Col, Progress, Row, Select, Switch, Tag } from 'antd';

import { DetayBekliyor } from '@/components/DetayBekliyor';
import { DurumPim } from '@/components/DurumPim';
import { RENKLER } from '@/tema/tema';

import type { GuvenlikAyarlari } from './guvenlikAyarBicim';
import { GuvenlikAyarPaneli } from './GuvenlikAyarPaneli';
import { platformIstekIndir, PLATFORM_PREFIX } from './api';
import {
  useIhracBaslat,
  useIhraclar,
  useModulHakkiAyarla,
  useOzellikBayragiAyarla,
  usePlanlar,
  useTenantAktiflik,
  useTenantDetay,
  useTenantGuncelle,
  useTenantSil,
} from './hooks';
import type { IhracCevap, ModulDurum, OzellikDurum } from './hooks';
import { PlatformBaslik } from './PlatformBaslik';
import { TehlikeOnayModal } from './TehlikeOnayModal';

const IHRAC_DURUM_RENGI: Record<string, string> = {
  kuyrukta: 'default',
  hazirlaniyor: 'processing',
  hazir: 'success',
  basarisiz: 'error',
};

function dosyaKaydet(blob: Blob, ad: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = ad;
  a.click();
  URL.revokeObjectURL(url);
}

export function TenantDetay() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { message } = AntdApp.useApp();
  const { id: idParam } = useParams();
  const id = idParam ? Number(idParam) : null;

  const sorgu = useTenantDetay(id);
  const { data } = sorgu;
  const planlar = usePlanlar();
  const ihraclar = useIhraclar(id);

  const guncelle = useTenantGuncelle(id ?? 0);
  const aktiflik = useTenantAktiflik(id ?? 0);
  const sil = useTenantSil(id ?? 0);
  const modulAyarla = useModulHakkiAyarla(id ?? 0);
  const bayrakAyarla = useOzellikBayragiAyarla(id ?? 0);
  const ihracBaslat = useIhracBaslat(id ?? 0);

  const [silModal, setSilModal] = useState(false);
  const [askiModal, setAskiModal] = useState(false);

  if (data == null) return <DetayBekliyor sorgu={sorgu} />;

  const koltukOran =
    data.koltuk_limiti != null && data.koltuk_limiti > 0 && data.koltuk_kullanilan != null
      ? data.koltuk_kullanilan / data.koltuk_limiti
      : null;

  async function hataYut(islem: Promise<unknown>, basarim?: string) {
    try {
      await islem;
      if (basarim) message.success(basarim);
    } catch (h) {
      message.error(h instanceof Error ? h.message : t('platform.islem_hatasi'));
    }
  }

  async function ihracIndir(kayit: IhracCevap) {
    const { blob, dosyaAdi } = await platformIstekIndir(
      `${PLATFORM_PREFIX}/ihraclar/${kayit.id}/indir`,
    );
    dosyaKaydet(blob, dosyaAdi ?? `tenant-${kayit.slug}-ihrac-${kayit.id}.zip`);
  }

  return (
    <div className="platform-detay">
      <PlatformBaslik
        baslik={data.ad}
        alt={
          <>
            {t('platform.slug')}: <span className="sayisal">{data.slug}</span>
          </>
        }
        sag={
          <DurumPim
            renk={data.aktif ? RENKLER.basari : RENKLER.uyari}
            etiket={data.aktif ? t('platform.aktif') : t('platform.askida')}
          />
        }
      />

      <Row gutter={[16, 16]}>
        <Col xs={24} md={12}>
          <Card title={t('platform.plan')}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <Select
                aria-label={t('platform.plan')}
                style={{ minWidth: 180 }}
                value={data.plan_kodu}
                loading={guncelle.isPending}
                options={(planlar.data ?? []).map((p) => ({
                  value: p.kod,
                  label: p.ad,
                }))}
                onChange={(plan_kodu) =>
                  void hataYut(guncelle.mutateAsync({ plan_kodu }), t('platform.plan_degisti'))
                }
              />
              <span style={{ color: 'var(--metin-soluk)', fontSize: 14 }}>
                {t('platform.durum')}:{' '}
                {data.abonelik_durum
                  ? t(`platform.ab_${data.abonelik_durum}`, data.abonelik_durum)
                  : '—'}
              </span>
            </div>
          </Card>
        </Col>
        <Col xs={24} md={12}>
          <Card title={t('platform.koltuk')}>
            <div className="sayisal" style={{ fontSize: 18 }}>
              {data.koltuk_kullanilan ?? '—'} /{' '}
              {data.koltuk_limiti ?? t('platform.koltuk_sinirsiz')}
            </div>
            {koltukOran != null && (
              <Progress
                percent={Math.min(100, Math.round(koltukOran * 100))}
                showInfo={false}
                size="small"
              />
            )}
          </Card>
        </Col>
      </Row>

      <Card title={t('platform.modul_matrisi')}>
        <ul className="platform-haklar">
          {data.moduller.map((m: ModulDurum) => (
            <li key={m.kod}>
              <div>
                {m.ad}
                {m.kaynak === 'hak' && (
                  <Button
                    type="link"
                    size="small"
                    onClick={() =>
                      void hataYut(modulAyarla.mutateAsync({ modulKodu: m.kod, acik: null }))
                    }
                  >
                    {t('platform.plana_don')}
                  </Button>
                )}
              </div>
              <Switch
                aria-label={m.ad}
                checked={m.acik}
                loading={modulAyarla.isPending && modulAyarla.variables?.modulKodu === m.kod}
                onChange={(acik) =>
                  void hataYut(modulAyarla.mutateAsync({ modulKodu: m.kod, acik }))
                }
              />
            </li>
          ))}
        </ul>
      </Card>

      <Card title={t('platform.ozellik_bayraklari')}>
        <ul className="platform-haklar">
          {data.ozellikler.map((o: OzellikDurum) => (
            <li key={o.kod}>
              <div>
                {o.ad} {o.deneysel && <Tag color="warning">{t('abonelik.deneysel')}</Tag>}
                {o.kaynak === 'bayrak' && (
                  <Button
                    type="link"
                    size="small"
                    onClick={() =>
                      void hataYut(bayrakAyarla.mutateAsync({ kod: o.kod, acik: null }))
                    }
                  >
                    {t('platform.plana_don')}
                  </Button>
                )}
              </div>
              <Switch
                aria-label={o.ad}
                checked={o.acik}
                loading={bayrakAyarla.isPending && bayrakAyarla.variables?.kod === o.kod}
                onChange={(acik) => void hataYut(bayrakAyarla.mutateAsync({ kod: o.kod, acik }))}
              />
            </li>
          ))}
        </ul>
      </Card>

      <Card
        title={t('platform.ihrac')}
        extra={
          <Button
            size="small"
            icon={<ExportOutlined />}
            loading={ihracBaslat.isPending}
            onClick={() => void hataYut(ihracBaslat.mutateAsync(), t('platform.ihrac_baslatildi'))}
          >
            {t('platform.ihrac_baslat')}
          </Button>
        }
      >
        <p style={{ color: 'var(--metin-soluk)', fontSize: 14, marginTop: 0 }}>
          {t('platform.ihrac_aciklama')}
        </p>
        <ul className="platform-ihrac">
          {(ihraclar.data?.veri ?? []).map((k) => (
            <li key={k.id}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <span className="sayisal" style={{ fontSize: 14 }}>
                  #{k.id}
                </span>
                <Tag color={IHRAC_DURUM_RENGI[k.durum]}>
                  {t(`platform.durum_${k.durum}`, { defaultValue: k.durum })}
                </Tag>
                <span style={{ color: 'var(--metin-soluk)', fontSize: 13.5 }}>
                  {new Date(k.olusturma_tarihi).toLocaleString(i18n.language)}
                  {k.tablo_sayisi != null && ` · ${k.tablo_sayisi} ${t('platform.tablolar')}`}
                </span>
              </span>
              {k.durum === 'hazir' && (
                <Button
                  size="small"
                  icon={<DownloadOutlined />}
                  onClick={() => void hataYut(ihracIndir(k))}
                >
                  {t('platform.indir')}
                </Button>
              )}
            </li>
          ))}
        </ul>
      </Card>

      {/* S23: parola politikası · zorunlu 2FA · IP izin listesi · kurumsal SSO (OIDC). */}
      <GuvenlikAyarPaneli
        tenantId={data.id}
        ayarlar={data.guvenlik_ayarlari as GuvenlikAyarlari | null | undefined}
      />

      <Card title={<span style={{ color: 'var(--hata)' }}>{t('platform.tehlikeli_bolge')}</span>}>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          {data.aktif ? (
            <Button danger onClick={() => setAskiModal(true)}>
              {t('platform.askiya_al')}
            </Button>
          ) : (
            <Button
              type="primary"
              loading={aktiflik.isPending}
              onClick={() => void hataYut(aktiflik.mutateAsync(true), t('platform.islem_basarili'))}
            >
              {t('platform.aktiflestir')}
            </Button>
          )}
          <Button danger type="primary" onClick={() => setSilModal(true)}>
            {t('platform.sil')}
          </Button>
        </div>
      </Card>

      <TehlikeOnayModal
        acik={askiModal}
        baslik={t('platform.askiya_al')}
        aciklama={t('platform.askiya_uyari')}
        slug={data.slug}
        yukleniyor={aktiflik.isPending}
        onayla={() =>
          void hataYut(
            aktiflik.mutateAsync(false).then(() => setAskiModal(false)),
            t('platform.islem_basarili'),
          )
        }
        kapat={() => setAskiModal(false)}
      />
      <TehlikeOnayModal
        acik={silModal}
        baslik={t('platform.sil')}
        aciklama={t('platform.sil_uyari')}
        slug={data.slug}
        yukleniyor={sil.isPending}
        onayla={() =>
          void hataYut(
            sil.mutateAsync(data.slug).then(() => navigate('/platform', { replace: true })),
            t('platform.islem_basarili'),
          )
        }
        kapat={() => setSilModal(false)}
      />
    </div>
  );
}
