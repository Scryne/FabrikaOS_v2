/**
 * Belge detayı (Drawer) — KPI şeridi (güncel sürüm / sürüm sayısı / kategori) + künye +
 * sürüm listesi (güncel işaretli, indir) + yeni sürüm yükleme. Yükleme ``dys:yaz``;
 * indirme ``dys:oku`` (herkes okuyabilir).
 */

import { sayiMetni } from '@/i18n/sayi';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DownloadOutlined, EditOutlined, UploadOutlined } from '@ant-design/icons';
import { App, Button, Descriptions, Drawer, Input, Space, Tag, Upload } from 'antd';
import { RENKLER } from '@/tema/tema';
import { baslat } from '@/components/baslat';
import { DetayBekliyor } from '@/components/DetayBekliyor';
import { SadeListe } from '@/components/SadeListe';
import type { UploadFile } from 'antd';

import { DetayIstatSira } from '@/components/DetayOgeleri';
import { useAuthStore } from '@/store/authStore';

import { BelgeFormu } from './BelgeFormu';
import { type BelgeSurumu, surumuIndir, useBelge, useSurumler, useSurumYukle } from './hooks';

export function BelgeDetay({ id, kapat }: { id: number | null; kapat: () => void }) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const kayitSorgu = useBelge(id ?? 0);
  const belge = kayitSorgu.data;
  const { data: surumler } = useSurumler(id ?? 0);
  const yukle = useSurumYukle();
  const yazabilir = useAuthStore((s) => s.izinVar('dys:yaz'));
  const [duzenle, setDuzenle] = useState(false);
  const [dosya, setDosya] = useState<File | null>(null);
  const [aciklama, setAciklama] = useState('');
  const [dosyaListe, setDosyaListe] = useState<UploadFile[]>([]);

  const yukleGonder = async () => {
    if (!belge || !dosya) return;
    await yukle.mutateAsync({ belgeId: belge.id, dosya, aciklama });
    setDosya(null);
    setAciklama('');
    setDosyaListe([]);
  };

  const indir = async (s: BelgeSurumu) => {
    if (!belge) return;
    try {
      await surumuIndir(belge.id, s.surum_no, s.dosya_adi);
    } catch {
      message.error(t('ortak.hata_baslik'));
    }
  };

  return (
    <Drawer
      open={id != null}
      onClose={kapat}
      size={620}
      destroyOnHidden
      title={
        belge && (
          <Space wrap>
            {belge.ad}
            {!belge.aktif && <Tag variant="filled">{t('dys.yururlukte_degil')}</Tag>}
          </Space>
        )
      }
      extra={
        belge &&
        yazabilir && (
          <Button icon={<EditOutlined />} onClick={() => setDuzenle(true)}>
            {t('ortak.duzenle')}
          </Button>
        )
      }
    >
      <DetayBekliyor sorgu={kayitSorgu} />
      {belge && (
        <>
          <BelgeFormu acik={duzenle} kapat={() => setDuzenle(false)} duzenlenen={belge} />
          <DetayIstatSira
            ogeler={[
              {
                anahtar: 'guncel',
                deger: <span className="sayisal">v{belge.guncel_surum}</span>,
                etiket: t('dys.guncel_surum'),
                ton: RENKLER.vurgu,
              },
              { anahtar: 'sayi', deger: surumler?.length ?? 0, etiket: t('dys.surumler') },
              { anahtar: 'kategori', deger: belge.kategori || '—', etiket: t('dys.kategori') },
            ]}
          />

          <div className="detay-bolum-baslik">{t('ortak.kunye')}</div>
          <Descriptions column={1} size="small" styles={{ label: { width: 130 } }}>
            <Descriptions.Item label={t('dys.kod')}>
              <span className="sayisal">{belge.kod}</span>
            </Descriptions.Item>
            {belge.aciklama && (
              <Descriptions.Item label={t('dys.aciklama')}>{belge.aciklama}</Descriptions.Item>
            )}
          </Descriptions>

          {yazabilir && (
            <Space orientation="vertical" style={{ marginTop: 16, width: '100%' }}>
              <Upload
                fileList={dosyaListe}
                beforeUpload={(f) => {
                  setDosya(f);
                  setDosyaListe([{ uid: '-1', name: f.name } as UploadFile]);
                  return false;
                }}
                onRemove={() => {
                  setDosya(null);
                  setDosyaListe([]);
                }}
                maxCount={1}
              >
                <Button icon={<UploadOutlined />}>{t('dys.dosya_sec')}</Button>
              </Upload>
              <Input
                aria-label={t('dys.surum_aciklama')}
                placeholder={t('dys.surum_aciklama')}
                value={aciklama}
                onChange={(e) => setAciklama(e.target.value)}
              />
              <Button
                type="primary"
                disabled={!dosya}
                loading={yukle.isPending}
                onClick={() => baslat(yukleGonder())}
              >
                {t('dys.surum_yukle')}
              </Button>
            </Space>
          )}

          <div className="detay-bolum-baslik">{t('dys.surumler')}</div>
          <SadeListe
            size="small"
            dataSource={surumler ?? []}
            locale={{ emptyText: t('dys.surum_bos') }}
            renderItem={(s) => (
              <SadeListe.Oge
                actions={[
                  <Button
                    key="indir"
                    type="link"
                    icon={<DownloadOutlined />}
                    onClick={() => void indir(s)}
                  >
                    {t('dys.indir')}
                  </Button>,
                ]}
              >
                <SadeListe.Meta
                  title={
                    <Space size={8}>
                      <span className="sayisal">
                        v{s.surum_no} · {s.dosya_adi}
                      </span>
                      {s.surum_no === belge.guncel_surum && (
                        <Tag color="success" variant="filled">
                          {t('dys.guncel')}
                        </Tag>
                      )}
                    </Space>
                  }
                  description={`${sayiMetni(s.boyut / 1024, 1)} KB${s.aciklama ? ` · ${s.aciklama}` : ''}`}
                />
              </SadeListe.Oge>
            )}
          />
        </>
      )}
    </Drawer>
  );
}
