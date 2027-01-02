/**
 * Tesis yerleşim planı: 16:9 alanda makineler yüzde konumlarıyla durur. İkiz sayfası (seçim,
 * düzenleme) ve kiosk aynı çizimi kullanır. Dar ekranda plan küçülmez, yana kaydırılır.
 */

import type { CSSProperties, ReactNode, Ref } from 'react';
import { useTranslation } from 'react-i18next';

import { yuzdeMetni } from '@/i18n/sayi';

import './plan.css';

export type PlanMakinesi = {
  id: number;
  kod: string;
  ad: string;
  durum: string;
  oee?: number | null;
  x: number;
  y: number;
};

export function MakineKutusu({ makine: m }: { makine: PlanMakinesi }) {
  const { t } = useTranslation();
  return (
    <>
      <span className="plan-kod">
        <i className={`plan-durum ${m.durum}`} aria-hidden="true" />
        <b>{m.kod}</b>
      </span>
      <span className="plan-alt">
        {m.durum === 'calisiyor' && m.oee != null
          ? `OEE ${yuzdeMetni(m.oee * 100)}`
          : t(`uretim.durum_${m.durum}`, { defaultValue: m.durum })}
      </span>
      {m.oee != null && (
        <span className="plan-oee" style={{ '--oran': `${m.oee * 100}%` } as CSSProperties} />
      )}
    </>
  );
}

export function YerlesimPlani({
  makineler,
  etiket,
  secili,
  onSec,
  ciz,
  alanRef,
  className,
}: {
  makineler: PlanMakinesi[];
  etiket: string;
  secili?: number | null;
  /** Verilirse kutular düğmedir. */
  onSec?: (id: number) => void;
  /** Kutunun kendisini çağıran çizer (düzenleme kipi). */
  ciz?: (m: PlanMakinesi) => ReactNode;
  alanRef?: Ref<HTMLDivElement>;
  className?: string;
}) {
  return (
    <div className={className ? `plan ${className}` : 'plan'}>
      <div className="plan-alan" ref={alanRef} role="group" aria-label={etiket}>
        {makineler.map((m) => {
          const sinif = ['plan-makine', m.durum, m.id === secili && 'secili']
            .filter(Boolean)
            .join(' ');
          return (
            <div key={m.id} className="plan-yer" style={{ left: `${m.x}%`, top: `${m.y}%` }}>
              {ciz ? (
                ciz(m)
              ) : onSec ? (
                <button
                  type="button"
                  className={sinif}
                  title={m.ad}
                  aria-pressed={m.id === secili}
                  onClick={() => onSec(m.id)}
                >
                  <MakineKutusu makine={m} />
                </button>
              ) : (
                <div className={sinif}>
                  <MakineKutusu makine={m} />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
