/**
 * Panel: başlıklı beyaz levha, sağında isteğe bağlı ek alan. Panolar, analiz ve detay
 * bölmeleri bununla kurulur.
 */

import type { ReactNode } from 'react';
import { Card } from 'antd';

export function PanelKart({
  baslik,
  ikon,
  sag,
  children,
  govdeDolgu = 20,
  sinif,
}: {
  baslik?: ReactNode;
  ikon?: ReactNode;
  /** Başlık sağındaki ek alan (AntD extra). */
  sag?: ReactNode;
  children: ReactNode;
  govdeDolgu?: number | string;
  sinif?: string;
}) {
  return (
    <Card
      className={sinif ? `panel-kart ${sinif}` : 'panel-kart'}
      title={
        baslik ? (
          <span className="panel-kart-baslik">
            {ikon}
            {baslik}
          </span>
        ) : undefined
      }
      extra={sag}
      styles={{ body: { padding: govdeDolgu } }}
    >
      {children}
    </Card>
  );
}
