/**
 * Sayfa kapsayıcısı: ekranların en dış sarmalayıcısı. Varsayılan olarak kabuğun verdiği
 * genişliği doldurur; okunur satır isteyen ekran ``enGenis`` verir.
 */

import type { ReactNode } from 'react';

export function SayfaKapsayici({ children, enGenis }: { children: ReactNode; enGenis?: number }) {
  return (
    <div className="sayfa" style={enGenis ? { maxWidth: enGenis } : undefined}>
      {children}
    </div>
  );
}
