/**
 * 5×5 risk matrisi: olasılık (yatay) × şiddet (dikey); hücrede kayıt sayısı, zeminde risk seviyesi.
 * ``onHucre`` verilirse hücreler düğmedir (liste süzgeci), verilmezse yalnız okunur.
 */

import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';

const EKSEN = [1, 2, 3, 4, 5];
const SIDDETLER = [5, 4, 3, 2, 1];

export function RiskMatrisi({
  sayac,
  renk,
  onHucre,
  secili,
  yassi = false,
}: {
  /** (olasılık, şiddet) → hücredeki kayıt sayısı. */
  sayac: (olasilik: number, siddet: number) => number;
  /** (olasılık, şiddet) → risk seviyesi rengi. */
  renk: (olasilik: number, siddet: number) => string;
  /** Hücre tıklanınca (opsiyonel — verilmezse hücreler pasif). */
  onHucre?: (olasilik: number, siddet: number) => void;
  secili?: { olasilik: number; siddet: number } | null;
  /** Pano panelinde: kare yerine alçak hücreler. */
  yassi?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <div className={yassi ? 'risk-matrisi yassi' : 'risk-matrisi'}>
      <span className="risk-dikey" aria-hidden="true">
        {t('isg.siddet')}
      </span>
      <div className="risk-izgara">
        {SIDDETLER.flatMap((siddet) =>
          EKSEN.map((olasilik) => {
            const n = sayac(olasilik, siddet);
            const ortak = {
              className: [
                'risk-hucre',
                n > 0 && 'dolu',
                secili?.olasilik === olasilik && secili?.siddet === siddet && 'secili',
              ]
                .filter(Boolean)
                .join(' '),
              style: { '--risk-renk': renk(olasilik, siddet) } as CSSProperties,
              'aria-label': `${t('isg.olasilik')} ${olasilik}, ${t('isg.siddet')} ${siddet}: ${n}`,
            };
            const anahtar = `${olasilik}-${siddet}`;
            return onHucre ? (
              <button
                key={anahtar}
                type="button"
                {...ortak}
                onClick={() => onHucre(olasilik, siddet)}
              >
                {n || ''}
              </button>
            ) : (
              <span key={anahtar} role="img" {...ortak}>
                {n || ''}
              </span>
            );
          }),
        )}
      </div>
      <span className="risk-yatay" aria-hidden="true">
        {t('isg.olasilik')}
      </span>
    </div>
  );
}
