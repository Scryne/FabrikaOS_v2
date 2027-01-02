/** Üretim bölümünün pano panelleri: Üretim ve OEE, plan, duruş nedenleri, saha, bakım, enerji. */

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Tooltip } from 'antd';
import dayjs from 'dayjs';

import { DurumRozet } from '@/components/DurumRozet';
import { sayiMetni, yuzdeMetni } from '@/i18n/sayi';
import { useBakimOzet } from '@/modules/bakim/hooks';
import { useDurusPareto } from '@/modules/durus/hooks';
import { useEnerjiOzet } from '@/modules/enerji/hooks';
import { useIkizDurum } from '@/modules/ikiz/hooks';
import { useCizelge } from '@/modules/planlama/hooks';
import { isDurumu, sureMetni, yerlestir } from '@/modules/planlama/zamanCizelgesi';
import { useSahaOzet } from '@/modules/saha/hooks';
import { useOeeOzet, useUretimOzet } from '@/modules/uretim/hooks';

import { IstatSira, KucukGovde, WidgetKabuk } from './ortak';

/** Dünya ölçeğinde kabul gören OEE hedefi; çubuk grafiğindeki kesikli çizgi. */
export const OEE_HEDEFI = 0.85;
const EN_COK_MAKINE = 12;

/** Çubuk altı ad: sığsın diye sondaki sıra numarası ikinci satıra iner ("KAYNAK" / "1"). */
function MakineAdi({ kod, durum }: { kod: string; durum?: string }) {
  const [, ad, no] = /^(.+)-(\d+)$/.exec(kod) ?? [null, kod, ''];
  return (
    <small aria-hidden="true">
      <span>{ad}</span>
      <span>
        {durum && durum !== 'calisiyor' && <u className={durum} />}
        {no}
      </span>
    </small>
  );
}

export function UretimPaneli() {
  const { t } = useTranslation();
  const { data, isPending } = useUretimOzet();
  const { data: satirlar } = useOeeOzet();
  const { data: ikiz } = useIkizDurum();
  const [secim, setSecim] = useState<number | null>(null);

  const makineler = (satirlar ?? []).slice(0, EN_COK_MAKINE);
  const durumlar = new Map(
    [...(ikiz?.dugumler ?? []), ...(ikiz?.yerlesmemis ?? [])].map((m) => [m.makine_id, m.durum]),
  );
  const secili = makineler.find((m) => m.makine_id === secim) ?? makineler[0];

  return (
    <WidgetKabuk
      ikonAnahtar="makineler"
      baslikAnahtari="pano.widget_uretim"
      ozet={data && t('pano.uretim_ozet', { count: data.uretimli_makine })}
      yol="/makineler"
      yukleniyor={isPending}
      bos={data ? data.toplam_makine === 0 : false}
      bosMetin={t('pano.uretim_bos')}
    >
      {data && (
        <div className="uretim-govde">
          <div className="uretim-ust">
            <p className="panel-sayi">
              <strong>{yuzdeMetni(data.ortalama_oee * 100)}</strong>
              <span>{t('pano.ortalama_oee')}</span>
            </p>
            <div className="durum-sayilari">
              {data.durum_dagilimi
                .filter((d) => d.adet > 0)
                .map((d) => (
                  <span key={d.durum}>
                    <DurumRozet durum={d.durum} /> <b>{d.adet}</b>
                  </span>
                ))}
            </div>
          </div>
          {secili && (
            <>
              <div className="oee-cubuklar" role="group" aria-label={t('pano.makine_oee')}>
                <span
                  className="oee-hedef"
                  style={{ '--hedef': OEE_HEDEFI } as React.CSSProperties}
                  aria-hidden="true"
                >
                  <em>{t('pano.hedef', { deger: yuzdeMetni(OEE_HEDEFI * 100) })}</em>
                </span>
                {makineler.map((m) => {
                  const durum = durumlar.get(m.makine_id);
                  return (
                    <Tooltip
                      key={m.makine_id}
                      title={`${m.makine_kod}: OEE ${yuzdeMetni(m.oee * 100)}${durum ? `, ${t(`uretim.durum_${durum}`, { defaultValue: durum })}` : ''}`}
                    >
                      <button
                        type="button"
                        aria-pressed={m === secili}
                        aria-label={`${m.makine_kod}, OEE ${yuzdeMetni(m.oee * 100)}`}
                        onClick={() => setSecim(m.makine_id)}
                      >
                        <span className="oee-sutun">
                          <i style={{ height: `${Math.min(100, m.oee * 100)}%` }}>
                            {m === secili && <b>{yuzdeMetni(m.oee * 100)}</b>}
                          </i>
                        </span>
                        <MakineAdi kod={m.makine_kod} durum={durum} />
                      </button>
                    </Tooltip>
                  );
                })}
              </div>
              <div className="oee-kirilim">
                <div>
                  <Link to={`/makineler/${secili.makine_id}`}>{secili.makine_kod}</Link>
                  {durumlar.has(secili.makine_id) && (
                    <DurumRozet durum={durumlar.get(secili.makine_id)!} />
                  )}
                </div>
                {(['kullanilabilirlik', 'performans', 'kalite'] as const).map((k) => (
                  <div key={k} className="oran">
                    <span>{t(`pano.${k}`)}</span>
                    <b>{yuzdeMetni(secili[k] * 100)}</b>
                    <i style={{ '--oran': `${secili[k] * 100}%` } as React.CSSProperties} />
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </WidgetKabuk>
  );
}

const PLAN_SAATI = 36;
const PLAN_SATIRI = 5;

export function PlanPaneli() {
  const { t } = useTranslation();
  const [bas] = useState(() => dayjs().startOf('hour'));
  const { data, isPending } = useCizelge({
    baslangic: bas.startOf('day').format('YYYY-MM-DD'),
    gun: 3,
  });
  const bit = bas.add(PLAN_SAATI, 'hour');
  const satirlar = (data?.makineler ?? [])
    .map((m) => ({
      ...m,
      cubuklar: m.isler.flatMap((is) =>
        is.parcalar.flatMap((p, i) => {
          const y = yerlestir(
            Date.parse(p.baslangic),
            Date.parse(p.bitis),
            bas.valueOf(),
            bit.valueOf(),
            0.8,
          );
          return y ? [{ ...y, is, anahtar: `${is.is_emri_id}-${i}` }] : [];
        }),
      ),
      geciken: m.isler.some((is) => is.gecikme_dk > 0),
    }))
    .filter((m) => m.cubuklar.length > 0)
    .sort(
      (a, b) =>
        Number(b.geciken) - Number(a.geciken) ||
        b.cubuklar.length - a.cubuklar.length ||
        a.kod.localeCompare(b.kod, 'tr'),
    )
    .slice(0, PLAN_SATIRI);

  return (
    <WidgetKabuk
      ikonAnahtar="uretim-plani"
      baslikAnahtari="menu.uretim_plani"
      ozet={
        data &&
        (data.ozet.geciken > 0
          ? t('pano.plan_geciken', { toplam: data.ozet.is_sayisi, geciken: data.ozet.geciken })
          : t('pano.plan_zamaninda', { toplam: data.ozet.is_sayisi }))
      }
      yol="/uretim-plani"
      yukleniyor={isPending}
      bos={data ? satirlar.length === 0 : false}
      bosMetin={t('pano.plan_bos')}
    >
      {data && (
        <div className="mini-plan">
          <div className="mini-plan-saat" aria-hidden="true">
            {[0, 6, 12, 18, 24, 30].map((s) => (
              <span key={s}>{bas.add(s, 'hour').format('HH:mm')}</span>
            ))}
          </div>
          {satirlar.map((m) => (
            <div key={m.makine_id} className="mini-plan-satir">
              <span>{m.kod}</span>
              <div>
                {m.cubuklar.map((c) => (
                  <Tooltip
                    key={c.anahtar}
                    title={`${c.is.kod} · ${c.is.baslik}${c.is.gecikme_dk > 0 ? ` · ${t('pano.gec', { sure: sureMetni(c.is.gecikme_dk) })}` : ''}`}
                  >
                    <Link
                      to={`/is-emirleri?kayit=${c.is.is_emri_id}`}
                      className={isDurumu(c.is) === 'zamaninda' ? undefined : 'geciken'}
                      style={{ left: `${c.sol}%`, width: `calc(${c.genislik}% - 3px)` }}
                      aria-label={`${m.kod}: ${c.is.kod}, ${c.is.baslik}`}
                    >
                      {c.genislik > 14 && <span>{c.is.baslik}</span>}
                    </Link>
                  </Tooltip>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </WidgetKabuk>
  );
}

export function DurusPaneli() {
  const { t } = useTranslation();
  const { data, isPending } = useDurusPareto(30);
  const satirlar = (data ?? []).slice(0, 6);
  const enBuyuk = satirlar[0]?.toplam_dk || 1;
  return (
    <WidgetKabuk
      ikonAnahtar="vardiya-durus"
      baslikAnahtari="pano.widget_durus"
      ozet={t('pano.durus_ozet', {
        sure: sureMetni((data ?? []).reduce((a, s) => a + s.toplam_dk, 0)),
      })}
      yol="/durus-kayitlari"
      yukleniyor={isPending}
      bos={data ? data.length === 0 : false}
      bosMetin={t('pano.durus_bos')}
    >
      {data && (
        <ul className="yatay-cubuklar">
          {satirlar.map((s) => (
            <li key={s.neden}>
              <span title={s.neden}>{s.neden}</span>
              <div>
                <i style={{ width: `${(s.toplam_dk / enBuyuk) * 100}%` }} />
              </div>
              <b>{sureMetni(s.toplam_dk)}</b>
            </li>
          ))}
        </ul>
      )}
    </WidgetKabuk>
  );
}

/** Bakım şeridinde tek tek çizilen en çok plan; fazlası yalnız sayıyla verilir. */
const EN_COK_PLAN = 40;

export function BakimPaneli() {
  const { t } = useTranslation();
  const { data, isPending } = useBakimOzet();
  return (
    <WidgetKabuk
      ikonAnahtar="bakim"
      baslikAnahtari="pano.widget_bakim"
      ozet={data && t('pano.bakim_ozet', { count: data.aktif_plan })}
      yol="/bakim-planlari"
      yukleniyor={isPending}
      bos={data ? data.toplam_plan === 0 : false}
      bosMetin={t('pano.bakim_bos')}
    >
      {data && (
        <div className="panel-dikey">
          <div className="bakim-serit" aria-hidden="true">
            {Array.from({ length: Math.min(data.aktif_plan, EN_COK_PLAN) }, (_, i) => (
              <i
                key={i}
                className={
                  i < data.gecikmis
                    ? 'sorun'
                    : i < data.gecikmis + data.bu_hafta_vadesi
                      ? 'yakin'
                      : undefined
                }
              />
            ))}
          </div>
          <IstatSira
            ogeler={[
              {
                anahtar: 'gecikmis',
                deger: data.gecikmis,
                etiket: t('pano.st_gecikmis'),
                sorun: data.gecikmis > 0,
              },
              {
                anahtar: 'hafta',
                deger: data.bu_hafta_vadesi,
                etiket: t('pano.st_hafta_vadesi'),
              },
              { anahtar: 'aktif', deger: data.aktif_plan, etiket: t('pano.st_aktif_plan') },
            ]}
          />
        </div>
      )}
    </WidgetKabuk>
  );
}

export function SahaPaneli() {
  const { t } = useTranslation();
  const { data, isPending } = useSahaOzet();
  return (
    <WidgetKabuk
      ikonAnahtar="saha-cihazlar"
      baslikAnahtari="pano.widget_saha"
      yol="/saha/cihazlar"
      yukleniyor={isPending}
      bos={data ? data.toplam_cihaz === 0 : false}
      bosMetin={t('pano.saha_bos')}
    >
      {data && (
        <KucukGovde
          deger={`${data.cevrimici}/${data.toplam_cihaz}`}
          etiket={t('pano.st_cevrimici')}
          satirlar={[
            {
              anahtar: 'oran',
              etiket: t('pano.cevrimici_orani'),
              deger: yuzdeMetni((data.cevrimici / data.toplam_cihaz) * 100),
            },
            {
              anahtar: 'olcum',
              etiket: t('pano.st_bugun_olcum'),
              deger: sayiMetni(data.bugun_olcum),
            },
          ]}
        />
      )}
    </WidgetKabuk>
  );
}

export function EnerjiPaneli() {
  const { t } = useTranslation();
  const { data, isPending } = useEnerjiOzet();
  return (
    <WidgetKabuk
      ikonAnahtar="enerji"
      baslikAnahtari="pano.widget_enerji"
      yol="/enerji-tuketimleri"
      yukleniyor={isPending}
      bos={data ? data.toplam_kayit === 0 : false}
      bosMetin={t('pano.enerji_bos')}
    >
      {data && (
        <KucukGovde
          deger={data.izlenen_makine}
          etiket={t('pano.st_izlenen_makine')}
          satirlar={[
            {
              anahtar: 'bugun',
              etiket: t('pano.st_bugun_kayit'),
              deger: sayiMetni(data.bugun_kayit),
            },
            { anahtar: 'tur', etiket: t('pano.st_tur'), deger: data.tur_sayisi },
          ]}
        />
      )}
    </WidgetKabuk>
  );
}
