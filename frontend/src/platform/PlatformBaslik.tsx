/** Platform sayfa başlığı: kiracı arayüzüyle aynı ölçüler, bölüm adı yok. */

import type { ReactNode } from 'react';

export function PlatformBaslik({
  baslik,
  alt,
  sag,
}: {
  baslik: ReactNode;
  alt?: ReactNode;
  sag?: ReactNode;
}) {
  return (
    <div className="sayfa-baslik">
      <div className="sayfa-baslik-metin">
        <h1>{baslik}</h1>
        {alt && <div className="sayfa-alt">{alt}</div>}
      </div>
      {sag && <div className="sayfa-baslik-sag">{sag}</div>}
    </div>
  );
}
