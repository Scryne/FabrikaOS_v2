/**
 * Dijital ikiz: tesis planı + coğrafi harita üzerinde canlı makine durumu.
 *
 * Görünüm: makineye tıkla → yan panelde detay (durum, pencere OEE'si, üretim, bölge).
 * "Harita" sekmesi koordinatı olan makineleri OSM üzerinde gösterir. Düzenleme (`uretim:yaz`):
 * makineler sürüklenir ya da ok tuşlarıyla taşınır, paletten eklenir, × ya da Delete ile
 * kaldırılır; Kaydet → `PUT /ikiz/yerlesim` (replace-all). WS olayları `['ikiz']` sorgusunu
 * geçersizleştirir; konum hesabı saf `sunum.ts`'tedir.
 */

import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import type { KeyboardEvent, PointerEvent as ReactPointerEvent } from 'react';
import {
  ApartmentOutlined,
  CloseOutlined,
  DesktopOutlined,
  EditOutlined,
  GlobalOutlined,
} from '@ant-design/icons';
import {
  Button,
  Card,
  Col,
  Descriptions,
  Row,
  Segmented,
  Space,
  Spin,
  Tag,
  Typography,
} from 'antd';

import { IkizHarita } from './IkizHarita';

import { OkunduysaBos } from '@/components/OkunduysaBos';
import { BosDurum } from '@/components/BosDurum';
import { SayfaBaslik } from '@/components/SayfaBaslik';
import { DurumRozet } from '@/components/DurumRozet';
import { MAKINE_DURUMLARI } from '@/components/makineDurum';
import { MakineKutusu, type PlanMakinesi, YerlesimPlani } from '@/components/plan/YerlesimPlani';
import { sayiMetni } from '@/i18n/sayi';
import { zamanMetni } from '@/i18n/tarih';
import { useAuthStore } from '@/store/authStore';

import { useIkizDurum, useYerlesimKaydet } from './hooks';
import { bosKonum, konumdanYuzde, oeeEtiket, taslakDugumler, yuzdeKirp } from './sunum';
import type { IkizDugumGiris } from './sunum';

/** Ok tuşlarıyla taşıma (yüzde adımı). */
const TUS_ADIMI: Record<string, readonly [number, number]> = {
  ArrowRight: [1, 0],
  ArrowLeft: [-1, 0],
  ArrowDown: [0, 1.5],
  ArrowUp: [0, -1.5],
};

export function IkizSayfasi() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const izinVar = useAuthStore((s) => s.izinVar);
  const yazabilir = izinVar('uretim:yaz');

  const { data, isPending } = useIkizDurum();
  const kaydet = useYerlesimKaydet();

  const [duzenleme, setDuzenleme] = useState(false);
  const [taslak, setTaslak] = useState<IkizDugumGiris[]>([]);
  const [suruklenen, setSuruklenen] = useState<number | null>(null);
  const [secili, setSecili] = useState<number | null>(null);
  const [gorunum, setGorunum] = useState<'sema' | 'harita'>('sema');
  const alanRef = useRef<HTMLDivElement>(null);
  const tutma = useRef({ x: 0, y: 0 });

  // Makine kimlik haritası (kod/ad/durum): düğümler + yerleşmemişler tek sözlükte.
  const makineler = useMemo(() => {
    const harita = new Map<
      number,
      { kod: string; ad: string; durum: string; oee?: number | null }
    >();
    for (const d of data?.dugumler ?? [])
      harita.set(d.makine_id, { kod: d.makine_kod, ad: d.makine_ad, durum: d.durum, oee: d.oee });
    for (const m of data?.yerlesmemis ?? [])
      harita.set(m.makine_id, { kod: m.makine_kod, ad: m.makine_ad, durum: m.durum });
    return harita;
  }, [data]);

  // Çizilecek düğümler: düzenlemede taslak, görünümde sunucu verisi.
  const cizilecek: IkizDugumGiris[] = duzenleme ? taslak : taslakDugumler(data?.dugumler ?? []);
  const paletteki = [...makineler.keys()].filter(
    (id) => !cizilecek.some((d) => d.makine_id === id),
  );

  const planMakineleri: PlanMakinesi[] = cizilecek.flatMap((d) => {
    const m = makineler.get(d.makine_id);
    return m
      ? [
          {
            id: d.makine_id,
            kod: m.kod,
            ad: m.ad,
            durum: m.durum,
            oee: m.oee ?? null,
            x: d.x,
            y: d.y,
          },
        ]
      : [];
  });

  const duzenlemeBaslat = () => {
    setTaslak(taslakDugumler(data?.dugumler ?? []));
    setSecili(null);
    setDuzenleme(true);
  };
  const vazgec = () => {
    setDuzenleme(false);
    setSuruklenen(null);
  };
  const kaydetVeCik = () => {
    kaydet.mutate(taslak, { onSuccess: () => setDuzenleme(false) });
  };
  const dugumEkle = (makineId: number) => {
    setTaslak((eski) => [...eski, { makine_id: makineId, bolge: '', ...bosKonum(eski) }]);
  };
  const dugumKaldir = (makineId: number) => {
    setTaslak((eski) => eski.filter((d) => d.makine_id !== makineId));
    if (secili === makineId) setSecili(null);
  };

  // Makine tutulduğu noktadan taşınır, imlecin altına sıçramaz. İşaretçi kutuya bağlanır:
  // plan dışına çıkılsa da bırakma olayı gelir.
  const tut = (e: ReactPointerEvent<HTMLElement>, id: number) => {
    const d = taslak.find((x) => x.makine_id === id);
    const kutu = alanRef.current?.getBoundingClientRect();
    if (!d || !kutu || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    tutma.current = {
      x: e.clientX - kutu.left - (d.x / 100) * kutu.width,
      y: e.clientY - kutu.top - (d.y / 100) * kutu.height,
    };
    setSuruklenen(id);
  };
  const tasi = (e: ReactPointerEvent<HTMLElement>, id: number) => {
    const kutu = alanRef.current?.getBoundingClientRect();
    if (suruklenen !== id || !kutu) return;
    const konum = konumdanYuzde(e.clientX - tutma.current.x, e.clientY - tutma.current.y, kutu);
    setTaslak((eski) => eski.map((d) => (d.makine_id === id ? { ...d, ...konum } : d)));
  };
  const birak = () => setSuruklenen(null);
  const tusla = (e: KeyboardEvent, id: number) => {
    if (e.key === 'Delete') {
      e.preventDefault();
      dugumKaldir(id);
      return;
    }
    const adim = TUS_ADIMI[e.key];
    if (!adim) return;
    e.preventDefault();
    setTaslak((eski) =>
      eski.map((d) =>
        d.makine_id === id ? { ...d, x: yuzdeKirp(d.x + adim[0]), y: yuzdeKirp(d.y + adim[1]) } : d,
      ),
    );
  };
  const tasinirKutu = (m: PlanMakinesi) => (
    <>
      <button
        type="button"
        className={`plan-makine tasinir ${m.durum}${suruklenen === m.id ? ' secili' : ''}`}
        aria-label={t('ikiz.tasi_etiketi', { kod: m.kod })}
        onPointerDown={(e) => tut(e, m.id)}
        onPointerMove={(e) => tasi(e, m.id)}
        onPointerUp={birak}
        onPointerCancel={birak}
        onKeyDown={(e) => tusla(e, m.id)}
      >
        <MakineKutusu makine={m} />
      </button>
      <button
        type="button"
        className="plan-kaldir"
        aria-label={`${t('ortak.sil')}: ${m.kod}`}
        onClick={() => dugumKaldir(m.id)}
      >
        <CloseOutlined />
      </button>
    </>
  );

  const seciliDugum = (data?.dugumler ?? []).find((d) => d.makine_id === secili);

  return (
    <div className="sayfa">
      <SayfaBaslik
        baslik={t('menu.ikiz')}
        alt={t('ikiz.alt')}
        sag={
          duzenleme ? (
            <Space>
              <Button onClick={vazgec}>{t('ortak.iptal')}</Button>
              <Button type="primary" loading={kaydet.isPending} onClick={kaydetVeCik}>
                {t('ortak.kaydet')}
              </Button>
            </Space>
          ) : (
            <Space>
              <Segmented<'sema' | 'harita'>
                aria-label={t('ortak.gorunum')}
                value={gorunum}
                onChange={setGorunum}
                options={[
                  { value: 'sema', icon: <ApartmentOutlined />, label: t('ikiz.sekme_sema') },
                  { value: 'harita', icon: <GlobalOutlined />, label: t('ikiz.sekme_harita') },
                ]}
              />
              <Button icon={<DesktopOutlined />} onClick={() => navigate('/kiosk')}>
                {t('ikiz.kiosk_modu')}
              </Button>
              {yazabilir && gorunum === 'sema' && (
                <Button icon={<EditOutlined />} onClick={duzenlemeBaslat} disabled={!data}>
                  {t('ikiz.duzenle')}
                </Button>
              )}
            </Space>
          )
        }
      />

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={17}>
          <Card
            size="small"
            styles={{ body: { padding: 8 } }}
            title={
              <Space size={14} wrap>
                {MAKINE_DURUMLARI.map((durum) => (
                  <DurumRozet key={durum} durum={durum} />
                ))}
              </Space>
            }
          >
            {isPending ? (
              <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}>
                <Spin />
              </div>
            ) : !duzenleme && gorunum === 'harita' ? (
              <IkizHarita
                makineler={[...(data?.dugumler ?? []), ...(data?.yerlesmemis ?? [])]}
                sec={setSecili}
              />
            ) : !duzenleme && cizilecek.length === 0 ? (
              <OkunduysaBos veri={data}>
                <BosDurum
                  ikon={<ApartmentOutlined />}
                  baslik={t('ikiz.bos')}
                  aciklama={yazabilir ? t('ikiz.bos_ipucu') : undefined}
                  aksiyon={
                    yazabilir ? (
                      <Button type="primary" icon={<EditOutlined />} onClick={duzenlemeBaslat}>
                        {t('ikiz.duzenle')}
                      </Button>
                    ) : undefined
                  }
                />
              </OkunduysaBos>
            ) : (
              <YerlesimPlani
                makineler={planMakineleri}
                etiket={t('ikiz.sema_etiketi')}
                alanRef={alanRef}
                secili={secili}
                onSec={setSecili}
                ciz={duzenleme ? tasinirKutu : undefined}
              />
            )}
          </Card>
        </Col>

        <Col xs={24} lg={7} role="complementary" aria-label={t('ikiz.detay_bolumu')}>
          {duzenleme ? (
            <Card size="small" title={t('ikiz.yerlesmemis')}>
              {paletteki.length === 0 ? (
                <Typography.Text type="secondary">{t('ikiz.yerlesmemis_bos')}</Typography.Text>
              ) : (
                <Space size={[6, 6]} wrap>
                  {paletteki.map((id) => {
                    const bilgi = makineler.get(id);
                    if (!bilgi) return null;
                    return (
                      <Tag
                        key={id}
                        style={{ cursor: 'pointer', userSelect: 'none' }}
                        role="button"
                        tabIndex={0}
                        onClick={() => dugumEkle(id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            dugumEkle(id);
                          }
                        }}
                      >
                        + {bilgi.kod}
                      </Tag>
                    );
                  })}
                </Space>
              )}
              <Typography.Paragraph
                type="secondary"
                style={{ fontSize: 13.5, marginTop: 12, marginBottom: 0 }}
              >
                {t('ikiz.duzenleme_ipucu')}
              </Typography.Paragraph>
            </Card>
          ) : seciliDugum ? (
            <Card
              size="small"
              title={
                <Space>
                  <span className="sayisal">{seciliDugum.makine_kod}</span>
                  <DurumRozet durum={seciliDugum.durum} />
                </Space>
              }
              extra={
                <Button
                  type="text"
                  size="small"
                  icon={<CloseOutlined />}
                  aria-label={t('ortak.kapat')}
                  onClick={() => setSecili(null)}
                />
              }
            >
              <Descriptions column={1} size="small" colon={false}>
                <Descriptions.Item label={t('uretim.ad')}>
                  {seciliDugum.makine_ad}
                </Descriptions.Item>
                <Descriptions.Item label={t('uretim.durum')}>
                  {t(`uretim.durum_${seciliDugum.durum}`, { defaultValue: seciliDugum.durum })}
                </Descriptions.Item>
                <Descriptions.Item label={t('ikiz.pencere_oee')}>
                  <span className="sayisal">{oeeEtiket(seciliDugum.oee)}</span>
                </Descriptions.Item>
                <Descriptions.Item label={t('ikiz.pencere_uretim')}>
                  <span className="sayisal">{sayiMetni(seciliDugum.toplam_adet)}</span>
                </Descriptions.Item>
                <Descriptions.Item label={t('ikiz.son_veri')}>
                  {zamanMetni(seciliDugum.son_veri_zamani)}
                </Descriptions.Item>
                {seciliDugum.bolge && (
                  <Descriptions.Item label={t('ikiz.bolge')}>{seciliDugum.bolge}</Descriptions.Item>
                )}
              </Descriptions>
              <Link to={`/makineler/${seciliDugum.makine_id}`}>{t('ikiz.makine_sayfasi')}</Link>
            </Card>
          ) : (
            <Card size="small">
              <BosDurum ikon={<ApartmentOutlined />} baslik={t('ikiz.detay_ipucu')} />
            </Card>
          )}
        </Col>
      </Row>
    </div>
  );
}
