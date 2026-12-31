/** SSO'ya giderken bırakılan dönüş adresi (tek okunur; akış aynı sekmede sürer). */

const ANAHTAR = 'fabrikaos.sso.hedef';

export function ssoHedefiSakla(hedef: string | null | undefined): void {
  if (hedef) sessionStorage.setItem(ANAHTAR, hedef);
  else sessionStorage.removeItem(ANAHTAR);
}

export function ssoHedefiAl(): string | null {
  const hedef = sessionStorage.getItem(ANAHTAR);
  sessionStorage.removeItem(ANAHTAR);
  return hedef;
}
