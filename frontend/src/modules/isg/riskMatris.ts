/**
 * Risk matrisi **aynası** — backend ``isg/risk_matrisi.py`` ile birebir. Yalnız form
 * önizlemesi içindir (skor/seviye nihai olarak sunucuda hesaplanır ve kaydedilir).
 */

export function riskSkoru(olasilik: number, siddet: number): number {
  return olasilik * siddet;
}

export function riskSeviyesi(skor: number): string {
  if (skor <= 4) return 'dusuk';
  if (skor <= 9) return 'orta';
  if (skor <= 15) return 'yuksek';
  return 'cok_yuksek';
}

const SEVIYE_RENGI: Record<string, string> = {
  dusuk: 'var(--lamba-durdu)',
  orta: 'var(--grafik-2)',
  yuksek: 'var(--lamba-bakimda)',
  cok_yuksek: 'var(--lamba-ariza)',
};

/** Risk matrisi hücresinin rengi (olasılık × şiddet). */
export function riskRengi(olasilik: number, siddet: number): string {
  return SEVIYE_RENGI[riskSeviyesi(riskSkoru(olasilik, siddet))] ?? 'var(--lamba-durdu)';
}
