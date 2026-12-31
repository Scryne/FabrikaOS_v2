import { useEffect, useRef } from 'react';

/**
 * Formu yalnız açıldığında ya da başka bir kayda geçince doldurur. `anahtar`: kapalıyken null,
 * açıkken kaydın kimliği (yeni kayıtta sabit bir ad).
 *
 * Kayıt nesnesine bağlı bir effect, kayıt arka planda tazelenince (canlı olay, başka sekme) yeniden
 * çalışır ve kullanıcının yazdığını siler: 7 yazılmış miktar varsayılan 1'e dönüp öyle kaydediliyordu.
 */
export function useAcilistaDoldur(anahtar: string | number | null, doldur: () => void): void {
  const son = useRef<string | number | null>(null);
  useEffect(() => {
    if (son.current === anahtar) return;
    son.current = anahtar;
    if (anahtar !== null) doldur();
  });
}
