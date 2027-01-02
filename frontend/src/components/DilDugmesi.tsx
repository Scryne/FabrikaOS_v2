/** Oturumsuz sayfalarda (tanıtım, giriş) dil değiştirir: düğme öteki dilin adını yazar. */

import { useTranslation } from 'react-i18next';

import { DILLER, dilDegistir } from '@/i18n';

export function DilDugmesi({ className }: { className?: string }) {
  const { i18n } = useTranslation();
  const oteki = Object.keys(DILLER).find((d) => d !== i18n.language) ?? 'tr';
  return (
    <button type="button" className={className} lang={oteki} onClick={() => dilDegistir(oteki)}>
      {DILLER[oteki]}
    </button>
  );
}
