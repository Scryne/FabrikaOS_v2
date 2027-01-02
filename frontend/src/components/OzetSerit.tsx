/**
 * Özet şeridi: ekranın 3-6 ana ölçütü tek parça bir levhada yan yana. Veri ``use<Modul>Ozet()``
 * kancasından gelir; yüklenirken aynı yerleşimin iskeleti görünür.
 */

import type { ReactNode } from 'react';
import { Skeleton } from 'antd';

import { Olcut } from '@/components/KpiKart';

export type OzetMetrik = {
  /** React key (ör. 'oee'). */
  anahtar: string;
  baslik: string;
  deger: string;
  birim?: string;
  ikon?: ReactNode;
  seri?: number[];
  deltaMetin?: string;
  yon?: 'yukari' | 'asagi';
  olumlu?: boolean;
  altMetin?: string;
};

export function OzetSerit({
  metrikler,
  renk,
  yukleniyor,
  veriYok = false,
}: {
  metrikler: OzetMetrik[];
  /** Trend çizgilerinin rengi. */
  renk?: string;
  yukleniyor?: boolean;
  /** Özet okunamadı: değerler 0 değil "—" görünür, türetilen etiketler çizilmez. */
  veriYok?: boolean;
}) {
  if (yukleniyor) {
    return (
      <div className="ozet-serit">
        {[0, 1, 2, 3].map((i) => (
          <div className="olcut" key={i}>
            <Skeleton active paragraph={{ rows: 1 }} title={{ width: '55%' }} />
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className="ozet-serit">
      {metrikler.map(({ anahtar, ...m }) => (
        <Olcut
          key={anahtar}
          renk={renk}
          {...(veriYok ? { baslik: m.baslik, ikon: m.ikon, deger: '—' } : m)}
        />
      ))}
    </div>
  );
}
