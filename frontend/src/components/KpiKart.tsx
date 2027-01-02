/**
 * Tek ölçüt: etiket, büyük sayı, isteğe bağlı değişim ve trend. ``Olcut`` gövdeyi taşır;
 * ``KpiKart`` onu kendi kartında, ``OzetSerit`` bitişik bir şeritte gösterir.
 */

import type { ReactNode } from 'react';
import { ArrowDownOutlined, ArrowUpOutlined } from '@ant-design/icons';
import { Card } from 'antd';

import { RENKLER } from '@/tema/tema';
import { MiniTrend } from '@/components/MiniTrend';

export type OlcutVerisi = {
  baslik: string;
  deger: string;
  birim?: string;
  ikon?: ReactNode;
  /** Trend çizgisinin rengi; verilmezse vurgu. */
  renk?: string;
  /** Verilirse değişim satırı (ok + renkli metin) gösterilir; yoksa yalnız alt metin. */
  deltaMetin?: string;
  yon?: 'yukari' | 'asagi';
  olumlu?: boolean;
  altMetin?: ReactNode;
  /** Verilirse ölçütün altında küçük trend çizilir. */
  seri?: number[];
};

export function Olcut({
  baslik,
  deger,
  birim,
  ikon,
  renk,
  deltaMetin,
  yon,
  olumlu,
  altMetin,
  seri,
}: OlcutVerisi) {
  return (
    <div className="olcut">
      <span className="olcut-baslik">
        {ikon && (
          <span className="olcut-ikon" aria-hidden="true">
            {ikon}
          </span>
        )}
        {baslik}
      </span>
      <span className="olcut-sayi">
        <span className="kpi-deger">{deger}</span>
        {birim && <span className="olcut-birim">{birim}</span>}
      </span>
      {(deltaMetin || altMetin) && (
        <span className="olcut-alt">
          {deltaMetin && (
            <span className={olumlu ? 'olcut-delta iyi' : 'olcut-delta kotu'}>
              {yon === 'asagi' ? <ArrowDownOutlined /> : <ArrowUpOutlined />}
              {deltaMetin}
            </span>
          )}
          {altMetin}
        </span>
      )}
      {seri && seri.length >= 2 && (
        <MiniTrend seri={seri} renk={renk ?? RENKLER.vurgu} genislik="100%" yukseklik={30} />
      )}
    </div>
  );
}

export function KpiKart(olcut: OlcutVerisi) {
  return (
    <Card size="small" className="kpi-kart" styles={{ body: { padding: 0 } }}>
      <Olcut {...olcut} />
    </Card>
  );
}
