/** Kalite, iş sağlığı ve insan kaynakları pano panelleri. */

import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { RiskMatrisi } from '@/components/RiskMatrisi';
import { yuzdeMetni } from '@/i18n/sayi';
import { useIkOzet } from '@/modules/ik/hooks';
import { useIsgOzet } from '@/modules/isg/hooks';
import { riskRengi } from '@/modules/isg/riskMatris';
import { useKaliteOzet } from '@/modules/kalite/hooks';

import { IstatSira, KucukGovde, WidgetKabuk } from './ortak';

/** Nokta başına bir kontrol; çok kontrolde noktalar orantılı çizilir. */
const EN_COK_NOKTA = 42;

export function KalitePaneli() {
  const { t } = useTranslation();
  const { data, isPending } = useKaliteOzet();
  const toplam = data?.toplam_kontrol ?? 0;
  const nokta = Math.min(toplam, EN_COK_NOKTA);
  const gecen = toplam > 0 ? Math.round(((data?.gecti_kontrol ?? 0) / toplam) * nokta) : 0;
  return (
    <WidgetKabuk
      ikonAnahtar="kalite"
      baslikAnahtari="pano.widget_kalite"
      ozet={t('pano.kalite_ozet', { toplam, gecen: data?.gecti_kontrol ?? 0 })}
      yol="/kalite-kontrolleri"
      yukleniyor={isPending}
      bos={data ? data.toplam_kontrol === 0 && data.toplam_uygunsuzluk === 0 : false}
      bosMetin={t('pano.kalite_bos')}
    >
      {data && (
        <div className="panel-dikey">
          <p className="panel-sayi">
            <strong>{toplam > 0 ? yuzdeMetni(data.gecti_orani * 100) : '—'}</strong>
            <span>{t('pano.gecme_orani')}</span>
          </p>
          <div className="kontrol-noktalari" aria-hidden="true">
            {Array.from({ length: nokta }, (_, i) => (
              <i key={i} className={i < gecen ? undefined : 'sorun'} />
            ))}
          </div>
          <IstatSira
            ogeler={[
              {
                anahtar: 'acik',
                deger: data.acik_uygunsuzluk,
                etiket: t('pano.st_acik_uygunsuzluk'),
                sorun: data.acik_uygunsuzluk > 0,
              },
              {
                anahtar: 'dogrulama',
                deger: data.dogrulamada,
                etiket: t('pano.st_dogrulamada'),
              },
              {
                anahtar: 'kapanan',
                deger: data.bu_ay_kapanan,
                etiket: t('pano.st_bu_ay_kapanan'),
              },
            ]}
          />
        </div>
      )}
    </WidgetKabuk>
  );
}

export function IsgPaneli() {
  const { t } = useTranslation();
  const { data, isPending } = useIsgOzet();
  const sayac = useMemo(
    () => new Map((data?.risk_matrisi ?? []).map((h) => [`${h.olasilik}-${h.siddet}`, h.adet])),
    [data],
  );
  return (
    <WidgetKabuk
      ikonAnahtar="is-kazalari"
      baslikAnahtari="pano.widget_isg"
      ozet={data && t('pano.isg_ozet', { count: data.gunluk_kazasiz })}
      yol="/risk-degerlendirmeleri"
      yukleniyor={isPending}
    >
      {data && (
        <div className="panel-dikey">
          <RiskMatrisi sayac={(o, s) => sayac.get(`${o}-${s}`) ?? 0} renk={riskRengi} yassi />
          <IstatSira
            ogeler={[
              {
                anahtar: 'yuksek',
                deger: data.yuksek_risk,
                etiket: t('pano.st_yuksek_risk'),
                sorun: data.yuksek_risk > 0,
              },
              { anahtar: 'acik', deger: data.acik_risk, etiket: t('pano.st_acik_risk') },
              { anahtar: 'ramak', deger: data.ramak_kala, etiket: t('pano.st_ramak_kala') },
            ]}
          />
        </div>
      )}
    </WidgetKabuk>
  );
}

export function IkPaneli() {
  const { t } = useTranslation();
  const { data, isPending } = useIkOzet();
  return (
    <WidgetKabuk
      ikonAnahtar="personeller"
      baslikAnahtari="pano.widget_ik"
      yol="/personeller"
      yukleniyor={isPending}
      bos={data ? data.toplam_personel === 0 : false}
      bosMetin={t('pano.ik_bos')}
    >
      {data && (
        <KucukGovde
          deger={data.aktif_personel}
          etiket={t('pano.st_aktif_personel')}
          satirlar={[
            { anahtar: 'izinli', etiket: t('pano.st_bugun_izinli'), deger: data.bugun_izinli },
            {
              anahtar: 'sertifika',
              etiket: t('pano.st_yaklasan_sertifika'),
              deger: data.yaklasan_sertifika,
            },
            { anahtar: 'zimmet', etiket: t('pano.st_acik_zimmet'), deger: data.acik_zimmet },
          ]}
        />
      )}
    </WidgetKabuk>
  );
}
