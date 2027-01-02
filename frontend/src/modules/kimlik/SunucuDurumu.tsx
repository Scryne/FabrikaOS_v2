/** Giriş ekranındaki sunucu yazısı: `/saglik` gerçekten cevap verdiyse "çevrimiçi" der. */

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { sunucuAyaktaMi } from '@/api/client';

export function SunucuDurumu() {
  const { t } = useTranslation();
  const [ayakta, setAyakta] = useState<boolean | null>(null);
  useEffect(() => {
    let iptal = false;
    void sunucuAyaktaMi().then((a) => {
      if (!iptal) setAyakta(a);
    });
    return () => {
      iptal = true;
    };
  }, []);
  return (
    <div className="giris-durum" role="status">
      {ayakta !== null && (
        <>
          <span className={ayakta ? 'canli-nokta' : 'durum-nokta kapali'} aria-hidden="true" />
          {t(ayakta ? 'ortak.sistem_cevrimici' : 'ortak.sunucuya_ulasilamadi')}
        </>
      )}
    </div>
  );
}
