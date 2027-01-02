/**
 * Pano panellerinin ortak parçaları. Her panel ``WidgetKabuk`` ile sarılır: ikon çipi, başlık,
 * tek cümlelik özet, sağda modül sayfasına giden ok; yüklenirken iskelet, veri yoksa açıklama.
 */

import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { ArrowRightOutlined } from '@ant-design/icons';
import { Skeleton } from 'antd';

import { MENU_IKONLARI } from '@/tema/modulKimlik';

export function WidgetKabuk({
  ikonAnahtar,
  baslikAnahtari,
  ozet,
  yol,
  yukleniyor,
  bos,
  bosMetin,
  sag,
  children,
}: {
  /** İkon anahtarı (tema/modulKimlik MENU_IKONLARI). */
  ikonAnahtar: string;
  baslikAnahtari: string;
  /** Başlığın altındaki tek cümle; gövde okunamadıysa yazılmaz (0 sanılmasın). */
  ozet?: ReactNode;
  /** Sağdaki okun gittiği sayfa. */
  yol?: string;
  yukleniyor?: boolean;
  bos?: boolean;
  bosMetin?: string;
  /** Ok yerine gösterilecek ek. */
  sag?: ReactNode;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const baslik = t(baslikAnahtari);
  return (
    <section className="panel" aria-label={baslik}>
      <header>
        <span className="panel-cip" aria-hidden="true">
          {MENU_IKONLARI[ikonAnahtar]}
        </span>
        <div>
          <h2>{baslik}</h2>
          {ozet && children && !yukleniyor && !bos && <p>{ozet}</p>}
        </div>
        {sag ??
          (yol && (
            <Link className="panel-git" to={yol} aria-label={`${baslik}: ${t('pano.panele_git')}`}>
              <ArrowRightOutlined />
            </Link>
          ))}
      </header>
      {yukleniyor ? (
        <Skeleton active paragraph={{ rows: 3 }} title={{ width: '42%' }} />
      ) : bos ? (
        <p className="panel-bos">{bosMetin}</p>
      ) : (
        children || <p className="panel-bos">{t('ortak.veri_okunamadi')}</p>
      )}
    </section>
  );
}

export type Istat = { anahtar: string; deger: ReactNode; etiket: string; sorun?: boolean };

/** Panelin altındaki yan yana sayılar. */
export function IstatSira({ ogeler }: { ogeler: Istat[] }) {
  return (
    <dl className="panel-istat">
      {ogeler.map((o) => (
        <div key={o.anahtar} className={o.sorun ? 'sorun' : undefined}>
          <dd>{o.deger}</dd>
          <dt>{o.etiket}</dt>
        </div>
      ))}
    </dl>
  );
}

/** Küçük panel gövdesi: tek büyük sayı, altında ikincil bilgiler. */
export function KucukGovde({
  deger,
  etiket,
  satirlar,
}: {
  deger: ReactNode;
  etiket: string;
  satirlar: Istat[];
}) {
  return (
    <div className="kucuk-govde">
      <p>
        <strong>{deger}</strong>
        <span>{etiket}</span>
      </p>
      <dl>
        {satirlar.map((s) => (
          <div key={s.anahtar} className={s.sorun ? 'sorun' : undefined}>
            <dt>{s.etiket}</dt>
            <dd>{s.deger}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
