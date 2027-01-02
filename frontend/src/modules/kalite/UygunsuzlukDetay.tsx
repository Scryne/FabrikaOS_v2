/**
 * Uygunsuzluk (CAPA) detayı (Drawer) — künye + kök-neden + durum geçişi + düzeltici/önleyici
 * aksiyonlar. Geçiş butonları ``gecerliHedefler(durum)`` ∩ ``kalite:yaz`` ile filtrelenir;
 * ``kok_neden`` ve ``kapandi`` hedefleri not (kök-neden / doğrulama notu) ister. Nihai
 * doğrulama backend'de (geçersiz geçiş 409).
 */

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button, Descriptions, Drawer, Form, Input, Modal, Select, Space, Tag } from 'antd';

import { baslat } from '@/components/baslat';
import { useGeriAlinamaz } from '@/components/useGeriAlinamaz';
import { DetayBekliyor } from '@/components/DetayBekliyor';
import { SadeListe } from '@/components/SadeListe';
import { DetayIstatSira, DurumZamanCizelgesi } from '@/components/DetayOgeleri';
import { useAuthStore } from '@/store/authStore';
import { RENKLER } from '@/tema/tema';

import {
  type AksiyonOlustur,
  useAksiyonEkle,
  useAksiyonGuncelle,
  useCapaDurum,
  useUygunsuzluk,
} from './hooks';
import { gecerliHedefler } from './durum';
import { UygunsuzlukDurumEtiketi } from './rozetler';

const CIZELGE = ['acik', 'kok_neden', 'aksiyon_plani', 'uygulama', 'dogrulama', 'kapandi'];
const ONEM_RENK: Record<string, string> = {
  dusuk: RENKLER.metinSoluk,
  orta: RENKLER.vurgu,
  yuksek: RENKLER.uyari,
  kritik: RENKLER.hata,
};

const AKSIYON_TURLERI = ['duzeltici', 'onleyici'];
// Not isteyen hedef geçişler: hangi alana yazılacağı.
const NOT_ALANI: Record<string, 'kok_neden' | 'dogrulama_notu'> = {
  kok_neden: 'kok_neden',
  kapandi: 'dogrulama_notu',
};

export function UygunsuzlukDetay({ id, kapat }: { id: number | null; kapat: () => void }) {
  const { t } = useTranslation();
  const sor = useGeriAlinamaz();
  const kayitSorgu = useUygunsuzluk(id ?? 0);
  const u = kayitSorgu.data;
  const yazabilir = useAuthStore((s) => s.izinVar('kalite:yaz'));
  const durumMut = useCapaDurum();
  const aksiyonEkle = useAksiyonEkle();
  const aksiyonGuncelle = useAksiyonGuncelle();

  const [gecisHedef, setGecisHedef] = useState<string | null>(null);
  const [gecisNot, setGecisNot] = useState('');
  const [aksiyonAcik, setAksiyonAcik] = useState(false);
  const [form] = Form.useForm<AksiyonOlustur>();

  const hedefler = u ? gecerliHedefler(u.durum) : [];

  const gecisBaslat = async (hedef: string) => {
    if (!u) return;
    if (hedef in NOT_ALANI) {
      setGecisHedef(hedef);
      setGecisNot('');
      return;
    }
    if (hedef === 'iptal') {
      sor({
        baslik: t('kalite.iptal_soru', { kod: u.kod }),
        eylem: t('kalite.gecis_iptal'),
        yap: () => durumMut.mutateAsync({ id: u.id, hedef }),
      });
      return;
    }
    await durumMut.mutateAsync({ id: u.id, hedef });
  };

  const gecisGonder = async () => {
    if (!u || !gecisHedef) return;
    const ek =
      NOT_ALANI[gecisHedef] === 'kok_neden'
        ? { kok_neden: gecisNot }
        : { dogrulama_notu: gecisNot };
    await durumMut.mutateAsync({ id: u.id, hedef: gecisHedef, ...ek });
    setGecisHedef(null);
    setGecisNot('');
  };

  const aksiyonGonder = async () => {
    if (!u) return;
    const v = await form.validateFields();
    await aksiyonEkle.mutateAsync({ id: u.id, govde: v });
    form.resetFields();
    setAksiyonAcik(false);
  };

  return (
    <Drawer
      open={id != null}
      onClose={kapat}
      size={640}
      title={u?.kod}
      extra={u && <UygunsuzlukDurumEtiketi durum={u.durum} />}
    >
      <DetayBekliyor sorgu={kayitSorgu} />
      {u && (
        <>
          <h2 className="detay-baslik">{u.baslik}</h2>

          <DetayIstatSira
            ogeler={[
              {
                anahtar: 'onem',
                deger: t(`kalite.onem_${u.onem}`),
                etiket: t('kalite.onem'),
                ton: ONEM_RENK[u.onem],
              },
              {
                anahtar: 'aksiyon',
                deger: (u.aksiyonlar ?? []).length,
                etiket: t('kalite.ist_aksiyon'),
              },
              {
                anahtar: 'tamam',
                deger: (u.aksiyonlar ?? []).filter((a) => a.durum === 'tamamlandi').length,
                etiket: t('kalite.ist_tamam'),
                ton: RENKLER.basari,
              },
            ]}
          />

          {(u.aciklama ||
            u.kok_neden ||
            u.dogrulama_notu ||
            u.tedarikci_firma_id ||
            u.kaynak_spc_karakteristik_id) && (
            <>
              <div className="detay-bolum-baslik">{t('ortak.kunye')}</div>
              <Descriptions column={1} size="small" styles={{ label: { width: 130 } }}>
                {u.tedarikci_firma_id && (
                  <Descriptions.Item label={t('kalite.tedarikci')}>
                    <Link to={`/firmalar?firma=${u.tedarikci_firma_id}`}>
                      {t('kalite.tedarikci_kaydi')}
                    </Link>
                  </Descriptions.Item>
                )}
                {u.kaynak_spc_karakteristik_id && (
                  <Descriptions.Item label={t('kalite.kaynak')}>
                    <Link to={`/karakteristikler/${u.kaynak_spc_karakteristik_id}/spc`}>
                      {t('kalite.spc_karti')}
                    </Link>
                  </Descriptions.Item>
                )}
                {u.aciklama && (
                  <Descriptions.Item label={t('kalite.aciklama')}>{u.aciklama}</Descriptions.Item>
                )}
                {u.kok_neden && (
                  <Descriptions.Item label={t('kalite.kok_neden')}>{u.kok_neden}</Descriptions.Item>
                )}
                {u.dogrulama_notu && (
                  <Descriptions.Item label={t('kalite.dogrulama_notu')}>
                    {u.dogrulama_notu}
                  </Descriptions.Item>
                )}
              </Descriptions>
            </>
          )}

          <div className="detay-bolum-baslik">{t('ortak.durum_akisi')}</div>
          <DurumZamanCizelgesi
            adimlar={CIZELGE.map((d) => ({ anahtar: d, baslik: t(`kalite.durum_${d}`) }))}
            mevcut={u.durum}
            olumsuz={{ anahtar: 'iptal', baslik: t('kalite.durum_iptal') }}
          />

          {yazabilir && hedefler.length > 0 && (
            <Space style={{ marginTop: 16 }} wrap>
              {hedefler.map((h) => (
                <Button
                  key={h}
                  type={h === 'kapandi' ? 'primary' : 'default'}
                  danger={h === 'iptal'}
                  loading={durumMut.isPending}
                  onClick={() => baslat(gecisBaslat(h))}
                >
                  {t(`kalite.gecis_${h}`)}
                </Button>
              ))}
            </Space>
          )}

          <div
            style={{
              marginTop: 24,
              marginBottom: 12,
              display: 'flex',
              alignItems: 'center',
              gap: 12,
            }}
          >
            <strong style={{ marginRight: 'auto' }}>{t('kalite.aksiyonlar')}</strong>
            {yazabilir && (
              <Button size="small" onClick={() => setAksiyonAcik(true)}>
                {t('kalite.aksiyon_ekle')}
              </Button>
            )}
          </div>
          <SadeListe
            size="small"
            locale={{ emptyText: t('kalite.aksiyon_yok') }}
            dataSource={u.aksiyonlar}
            renderItem={(a) => (
              <SadeListe.Oge
                actions={
                  yazabilir && a.durum === 'planlandi'
                    ? [
                        <Button
                          key="tamamla"
                          size="small"
                          type="link"
                          loading={aksiyonGuncelle.isPending}
                          onClick={() =>
                            aksiyonGuncelle.mutate({
                              id: u.id,
                              aksiyonId: a.id,
                              durum: 'tamamlandi',
                            })
                          }
                        >
                          {t('kalite.tamamla')}
                        </Button>,
                      ]
                    : undefined
                }
              >
                <SadeListe.Meta
                  title={
                    <Space>
                      <Tag variant="filled">{t(`kalite.aksiyon_${a.tur}`)}</Tag>
                      <Tag
                        color={a.durum === 'tamamlandi' ? 'success' : 'default'}
                        variant="filled"
                      >
                        {t(`kalite.aksiyon_durum_${a.durum}`)}
                      </Tag>
                    </Space>
                  }
                  description={a.aciklama}
                />
              </SadeListe.Oge>
            )}
          />

          <Modal
            open={gecisHedef != null}
            onCancel={() => setGecisHedef(null)}
            onOk={() => baslat(gecisGonder())}
            title={gecisHedef ? t(`kalite.gecis_${gecisHedef}`) : ''}
            okText={t('ortak.kaydet')}
            cancelText={t('ortak.iptal')}
            confirmLoading={durumMut.isPending}
          >
            <Input.TextArea
              rows={3}
              value={gecisNot}
              onChange={(e) => setGecisNot(e.target.value)}
              placeholder={
                gecisHedef && NOT_ALANI[gecisHedef] === 'kok_neden'
                  ? t('kalite.kok_neden_ipucu')
                  : t('kalite.dogrulama_notu')
              }
            />
          </Modal>

          <Modal
            open={aksiyonAcik}
            onCancel={() => setAksiyonAcik(false)}
            onOk={() => baslat(aksiyonGonder())}
            title={t('kalite.aksiyon_ekle')}
            okText={t('ortak.kaydet')}
            cancelText={t('ortak.iptal')}
            confirmLoading={aksiyonEkle.isPending}
            destroyOnHidden
          >
            <Form form={form} layout="vertical" requiredMark="optional">
              <Form.Item
                name="tur"
                label={t('kalite.aksiyon_tur')}
                rules={[{ required: true }]}
                initialValue="duzeltici"
              >
                <Select
                  options={AKSIYON_TURLERI.map((x) => ({
                    value: x,
                    label: t(`kalite.aksiyon_${x}`),
                  }))}
                />
              </Form.Item>
              <Form.Item name="aciklama" label={t('kalite.aciklama')} rules={[{ required: true }]}>
                <Input.TextArea rows={3} maxLength={1000} />
              </Form.Item>
            </Form>
          </Modal>
        </>
      )}
    </Drawer>
  );
}
