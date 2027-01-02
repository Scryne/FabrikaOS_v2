/**
 * Düğmeden başlatılan eşzamansız iş. Form doğrulaması hatayı alanların altında, sunucu hatası
 * bildirimde zaten gösterir; ikisi de konsola "yakalanmamış hata" olarak düşmemeli. Bunların
 * dışındaki hata yükselmeye devam eder ki izleme aracı görsün.
 */

import { ApiHata } from '@/api/client';

function gosterilmisMi(hata: unknown): boolean {
  return (
    hata instanceof ApiHata || (typeof hata === 'object' && hata !== null && 'errorFields' in hata)
  );
}

export function baslat(is: Promise<unknown>): void {
  is.catch((hata: unknown) => {
    if (!gosterilmisMi(hata)) throw hata;
  });
}
