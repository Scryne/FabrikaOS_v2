/** Oturumsuz kimlik ekranlarının ortak düzeni (giriş, parola sıfırlama, davet kabulü). */

import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { DilDugmesi } from '@/components/DilDugmesi';
import { Marka } from '@/components/Marka';
import { TemaDugmesi } from '@/components/TemaDugmesi';
import { UrunKaresi } from '@/components/UrunKaresi';

import { SunucuDurumu } from './SunucuDurumu';
import './giris.css';

export function GirisDuzeni({
  baslik,
  alt,
  children,
}: {
  baslik: string;
  alt?: string;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const marka = (
    <Link to="/" aria-label={t('ortak.uygulama_adi')}>
      <Marka />
    </Link>
  );
  return (
    <div className="giris-sayfa">
      <main className="giris-form-alan">
        <div className="giris-ust">
          {marka}
          <div>
            <DilDugmesi className="bar-dugme metinli" />
            <TemaDugmesi />
          </div>
        </div>
        <div className="giris-form icerik-acilis">
          <h1 className="giris-form-baslik">{baslik}</h1>
          {alt && <p className="giris-form-alt">{alt}</p>}
          {children}
        </div>
        <SunucuDurumu />
      </main>
      <aside className="giris-tanitim">
        <p>{t('kimlik.giris_aciklama')}</p>
        <div aria-hidden="true">
          <UrunKaresi ad="pano" alt="" />
        </div>
      </aside>
    </div>
  );
}
