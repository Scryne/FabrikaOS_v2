/** Ürünün kendi ekran görüntüsü; dile ve temaya uyan dosyayı seçer (`public/tanitim`). */

import { useTranslation } from 'react-i18next';

import { useTemaDeposu } from '@/tema/temaDeposu';

export function UrunKaresi({
  ad,
  alt,
  genislik = 1440,
  yukseklik = 900,
  oncelikli = false,
}: {
  ad: string;
  alt: string;
  genislik?: number;
  yukseklik?: number;
  /** İlk ekranda görünen kare: bekletmeden yüklenir. */
  oncelikli?: boolean;
}) {
  const { i18n } = useTranslation();
  const tema = useTemaDeposu((s) => s.tema);
  const dil = i18n.language === 'en' ? 'en' : 'tr';
  return (
    <img
      key={ad}
      className="urun-karesi"
      src={`/tanitim/${ad}-${dil}-${tema}.webp`}
      width={genislik}
      height={yukseklik}
      alt={alt}
      loading={oncelikli ? 'eager' : 'lazy'}
      fetchPriority={oncelikli ? 'high' : undefined}
    />
  );
}
