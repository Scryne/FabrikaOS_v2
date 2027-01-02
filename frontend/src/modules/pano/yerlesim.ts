/**
 * Pano ızgarası: panelleri 12 sütunluk satırlara sırayla doldurur, artan sütunları satırdakilere
 * dağıtır. Böylece role göre hangi paneller gelirse gelsin satır sonunda boşluk kalmaz.
 */

export const SUTUN = 12;

export function satirlaraYay(istenen: readonly number[]): number[] {
  const sonuc: number[] = [];
  let satir: number[] = [];
  const kapat = () => {
    let artan = SUTUN - satir.reduce((a, b) => a + b, 0);
    for (let i = 0; artan > 0; i = (i + 1) % satir.length, artan--) satir[i]! += 1;
    sonuc.push(...satir);
    satir = [];
  };
  for (const en of istenen) {
    if (satir.reduce((a, b) => a + b, 0) + en > SUTUN) kapat();
    satir.push(en);
  }
  if (satir.length > 0) kapat();
  return sonuc;
}
