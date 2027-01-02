/** Finans, ticari, belge ve zekâ pano panelleri. */

import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { ArrowRightOutlined } from '@ant-design/icons';

import { sayiMetni } from '@/i18n/sayi';
import { useDysOzet } from '@/modules/dys/hooks';
import { paraBicim, useFinansOzet, useYaslandirma } from '@/modules/finans/hooks';
import { useTicariOzet } from '@/modules/ticari/hooks';
import { useAuthStore } from '@/store/authStore';

import { KucukGovde, WidgetKabuk } from './ortak';

export function FinansPaneli() {
  const { t } = useTranslation();
  const { data: ozet } = useFinansOzet();
  const { data, isPending } = useYaslandirma('TRY');
  const enBuyuk = Math.max(data?.alacak.toplam ?? 0, data?.borc.toplam ?? 0, 1);
  const gecen = ozet?.vadesi_gecen_alacak ?? 0;
  return (
    <WidgetKabuk
      ikonAnahtar="finans-ozet"
      baslikAnahtari="menu.bolum_finans"
      ozet={
        gecen > 0 ? t('pano.finans_gecen', { tutar: paraBicim(gecen) }) : t('pano.finans_gecen_yok')
      }
      yol="/finans"
      yukleniyor={isPending}
      bos={data ? data.alacak.toplam === 0 && data.borc.toplam === 0 : false}
      bosMetin={t('pano.finans_bos')}
    >
      {data && (
        <div className="panel-dikey">
          {(['alacak', 'borc'] as const).map((yon) => {
            const y = data[yon];
            return (
              <div key={yon} className="vade">
                <p>
                  <span>{t(`pano.${yon}`)}</span>
                  <strong>{paraBicim(y.toplam)}</strong>
                </p>
                <div aria-hidden="true">
                  <i style={{ width: `${(y.vadesi_gelmemis / enBuyuk) * 100}%` }} />
                  <i
                    className="gecen"
                    style={{ width: `${((y.toplam - y.vadesi_gelmemis) / enBuyuk) * 100}%` }}
                  />
                </div>
              </div>
            );
          })}
          <div className="vade-lejant">
            <span>
              <i />
              {t('pano.vadesi_gelmemis')}
            </span>
            <span>
              <i className="gecen" />
              {t('pano.vadesi_gecmis')}
            </span>
          </div>
        </div>
      )}
    </WidgetKabuk>
  );
}

export function TicariPaneli() {
  const { t } = useTranslation();
  const { data, isPending } = useTicariOzet();
  const s = data?.sayaclar;
  const yakin = data?.yaklasan_sozlesmeler[0];
  return (
    <WidgetKabuk
      ikonAnahtar="ticari-pano"
      baslikAnahtari="pano.widget_ticari"
      yol="/ticari"
      yukleniyor={isPending}
      bos={s ? s.firma_sayisi === 0 && s.aktif_sozlesme === 0 : false}
      bosMetin={t('pano.ticari_bos')}
    >
      {s && (
        <KucukGovde
          deger={s.acik_talep}
          etiket={t('pano.st_acik_talep')}
          satirlar={[
            { anahtar: 'firma', etiket: t('pano.st_aktif_firma'), deger: s.aktif_firma },
            { anahtar: 'sozlesme', etiket: t('pano.st_aktif_sozlesme'), deger: s.aktif_sozlesme },
            {
              anahtar: 'yaklasan',
              etiket: yakin ? yakin.kod : t('pano.st_yaklasan_sozlesme'),
              deger: yakin ? t('pano.kalan_gun', { gun: yakin.kalan_gun }) : s.yaklasan_sozlesme,
              sorun: yakin != null && yakin.kalan_gun <= 7,
            },
          ]}
        />
      )}
    </WidgetKabuk>
  );
}

function boyutBicim(bayt: number): string {
  const birimler = ['B', 'KB', 'MB', 'GB'];
  const i = bayt > 0 ? Math.min(3, Math.floor(Math.log2(bayt) / 10)) : 0;
  return `${sayiMetni(bayt / 1024 ** i, i < 2 ? 0 : 1)} ${birimler[i]}`;
}

export function DokumanPaneli() {
  const { t } = useTranslation();
  const { data, isPending } = useDysOzet();
  return (
    <WidgetKabuk
      ikonAnahtar="belgeler"
      baslikAnahtari="pano.widget_dokuman"
      yol="/belgeler"
      yukleniyor={isPending}
      bos={data ? data.toplam_belge === 0 : false}
      bosMetin={t('pano.dokuman_bos')}
    >
      {data && (
        <KucukGovde
          deger={data.toplam_belge}
          etiket={t('pano.st_toplam_belge')}
          satirlar={[
            { anahtar: 'surum', etiket: t('pano.st_bu_ay_surum'), deger: data.bu_ay_surum },
            {
              anahtar: 'boyut',
              etiket: t('pano.st_boyut'),
              deger: boyutBicim(data.toplam_boyut),
            },
          ]}
        />
      )}
    </WidgetKabuk>
  );
}

export function ZekaPaneli() {
  const { t } = useTranslation();
  const izinler = useAuthStore((s) => s.izinler);
  const sayfalar = (
    [
      ['analitik:oku', '/analitik', 'menu.analitik', 'pano.zeka_analitik'],
      ['ai:oku', '/tahminler', 'menu.tahminler', 'pano.zeka_tahmin'],
      ['rapor:oku', '/raporlar', 'menu.raporlar', 'pano.zeka_rapor'],
    ] as const
  ).filter(([izin]) => izinler.has(izin));
  return (
    <WidgetKabuk
      ikonAnahtar="analitik"
      baslikAnahtari="pano.widget_zeka"
      yol={sayfalar[0]?.[1]}
      bos={sayfalar.length === 0}
      bosMetin={t('pano.zeka_bos')}
    >
      <ul className="panel-baglantilar">
        {sayfalar.map(([, yol, ad, aciklama]) => (
          <li key={yol}>
            <Link to={yol} title={t(aciklama)}>
              {t(ad)}
              <ArrowRightOutlined />
            </Link>
          </li>
        ))}
      </ul>
    </WidgetKabuk>
  );
}
