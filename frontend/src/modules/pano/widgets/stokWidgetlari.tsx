/** Stok bölümünün pano panelleri: kritik malzemeler ve satınalma talepleri. */

import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { sayiMetni } from '@/i18n/sayi';
import { useKritikStok, useSatinalmaOzet, useStokOzet } from '@/modules/stok/hooks';

import { IstatSira, WidgetKabuk } from './ortak';

export function StokPaneli() {
  const { t } = useTranslation();
  const { data, isPending } = useStokOzet();
  const { data: kritik } = useKritikStok();
  const liste = (kritik ?? []).slice(0, 4);

  return (
    <WidgetKabuk
      ikonAnahtar="malzemeler"
      baslikAnahtari="pano.widget_stok"
      ozet={
        data &&
        (data.kritik_alti > 0
          ? t('pano.stok_ozet', { count: data.kritik_alti })
          : t('pano.kritik_yok'))
      }
      yol="/malzemeler"
      yukleniyor={isPending}
      bos={data ? data.toplam_malzeme === 0 : false}
      bosMetin={t('pano.stok_bos')}
    >
      {data && (
        <div className="panel-dikey">
          {liste.length > 0 && (
            <ul className="stok-seviye">
              {liste.map((m) => {
                const ust = Math.max(
                  Number(m.max_stok ?? 0),
                  Number(m.min_stok) * 1.5,
                  Number(m.kritik_stok) * 2,
                  Number(m.mevcut_miktar),
                  1,
                );
                return (
                  <li key={m.id}>
                    <div>
                      <Link to={`/malzemeler/${m.id}`} title={m.ad}>
                        {m.ad}
                      </Link>
                      <span className={m.kritik ? 'sorun' : undefined}>
                        {sayiMetni(m.mevcut_miktar)}{' '}
                        <small>
                          / {sayiMetni(m.kritik_stok)} {m.birim}
                        </small>
                      </span>
                    </div>
                    <div className={m.kritik ? 'seviye kritik' : 'seviye'} aria-hidden="true">
                      <i style={{ width: `${(Number(m.mevcut_miktar) / ust) * 100}%` }} />
                      <u style={{ left: `${(Number(m.kritik_stok) / ust) * 100}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <IstatSira
            ogeler={[
              {
                anahtar: 'kritik',
                deger: data.kritik_alti,
                etiket: t('pano.st_kritik_alti'),
                sorun: data.kritik_alti > 0,
              },
              { anahtar: 'aktif', deger: data.aktif_malzeme, etiket: t('pano.st_aktif_malzeme') },
              { anahtar: 'hareket', deger: data.bugun_hareket, etiket: t('pano.st_bugun_hareket') },
            ]}
          />
        </div>
      )}
    </WidgetKabuk>
  );
}

export function SatinalmaPaneli() {
  const { t } = useTranslation();
  const { data, isPending } = useSatinalmaOzet();
  return (
    <WidgetKabuk
      ikonAnahtar="satinalma"
      baslikAnahtari="pano.widget_satinalma"
      ozet={
        data &&
        (data.onay_bekleyen > 0
          ? t('pano.satinalma_bekleyen_baslik', { count: data.onay_bekleyen })
          : t('pano.satinalma_ozet', { count: data.toplam }))
      }
      yol="/satinalma-talepleri"
      yukleniyor={isPending}
      bos={data ? data.toplam === 0 : false}
      bosMetin={t('pano.satinalma_bos')}
    >
      {data && (
        <dl className="asamalar">
          {(
            [
              ['taslak', data.taslak],
              ['onay_bekleyen', data.onay_bekleyen],
              ['onaylandi', data.onaylandi],
              ['reddedildi', data.reddedildi],
            ] as const
          ).map(([ad, adet]) => (
            <div key={ad} className={ad === 'onay_bekleyen' && adet > 0 ? 'etkin' : undefined}>
              <dd>{adet}</dd>
              <dt>{t(`pano.st_${ad}`)}</dt>
            </div>
          ))}
        </dl>
      )}
    </WidgetKabuk>
  );
}
