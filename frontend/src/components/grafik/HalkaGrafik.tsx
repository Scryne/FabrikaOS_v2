/** Halka grafik ve açıklaması: dilimin adı, adedi ve payı yazıyla da okunur. */

import { useMemo } from 'react';

import { sayiMetni, yuzdeMetni } from '@/i18n/sayi';

import { EGrafik } from './EGrafik';
import { donutSecenek, type DonutSegment } from './grafikSecenek';

export function HalkaGrafik({
  segmentler,
  etiket,
  yukseklik = 220,
}: {
  segmentler: DonutSegment[];
  /** Ekran okuyucu için grafiğin ne gösterdiği. */
  etiket: string;
  yukseklik?: number;
}) {
  const secenek = useMemo(() => donutSecenek(segmentler), [segmentler]);
  const toplam = segmentler.reduce((t, s) => t + s.deger, 0);
  return (
    <div className="halka">
      <div className="halka-cizim" style={{ width: yukseklik }}>
        <EGrafik secenek={secenek} yukseklik={yukseklik} etiket={etiket} />
        <strong aria-hidden="true">{sayiMetni(toplam)}</strong>
      </div>
      <ul>
        {segmentler.map((s) => (
          <li key={s.ad}>
            <i style={{ background: s.renk }} aria-hidden="true" />
            <span>{s.ad}</span>
            <b>{sayiMetni(s.deger)}</b>
            <small>{yuzdeMetni(toplam > 0 ? (s.deger / toplam) * 100 : 0)}</small>
          </li>
        ))}
      </ul>
    </div>
  );
}
