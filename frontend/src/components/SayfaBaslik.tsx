/**
 * Ekran başlığı: bölüm adı (yalnız üst gezinmenin gizlendiği dar ekranda görünür), başlık,
 * isteğe bağlı açıklama ve sağda eylemler. Bölüm adı rotadan çözülür (tema/modulKimlik).
 */

import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useInRouterContext, useLocation } from 'react-router-dom';

import { yolKimlik } from '@/tema/modulKimlik';

type Ozellikler = { baslik: ReactNode; alt?: ReactNode; sag?: ReactNode };

function BaslikGovde({ baslik, alt, sag, bolum }: Ozellikler & { bolum: string }) {
  const { t } = useTranslation();
  return (
    <div className="sayfa-baslik">
      <div className="sayfa-baslik-metin">
        <div className="sayfa-kirinti">{t(bolum)}</div>
        <h1>{baslik}</h1>
        {alt && <div className="sayfa-alt">{alt}</div>}
      </div>
      {sag && <div className="sayfa-baslik-sag">{sag}</div>}
    </div>
  );
}

function RotaliBaslik(props: Ozellikler) {
  const konum = useLocation();
  return <BaslikGovde {...props} bolum={yolKimlik(konum.pathname).bolum} />;
}

export function SayfaBaslik(props: Ozellikler) {
  // Router dışı çizim (ör. bileşen birim testi): bölüm varsayılana düşer.
  const routerIcinde = useInRouterContext();
  if (!routerIcinde) return <BaslikGovde {...props} bolum={yolKimlik('/').bolum} />;
  return <RotaliBaslik {...props} />;
}
