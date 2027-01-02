/**
 * Kişiye göre pano: üstte başlık cümlesi ve ana sayılar, altında kullanıcının yetkili olduğu
 * modüllerin panelleri. Panel genişlikleri role göre yeniden dağıtılır (``satirlaraYay``).
 */

import { useTranslation } from 'react-i18next';
import { AppstoreOutlined } from '@ant-design/icons';

import { BosDurum } from '@/components/BosDurum';
import { SayfaKapsayici } from '@/components/SayfaKapsayici';

import { AnaSayilar, KararPaneli, PanoBasligi, usePanoVerisi } from './PanoUstu';
import type { PanoWidget } from './personalar';
import { satirlaraYay } from './yerlesim';

import './pano.css';

export function PanoKompozit({
  kullaniciAdi,
  personaAnahtari,
  widgetlar,
}: {
  kullaniciAdi: string;
  personaAnahtari: string;
  widgetlar: PanoWidget[];
}) {
  const { t } = useTranslation();
  const veri = usePanoVerisi();

  const paneller = widgetlar.map(({ anahtar, en, Panel }) => ({ anahtar, en, oge: <Panel /> }));
  // Karar listesi ilk panelin yanında durur.
  if (paneller.length > 0)
    paneller.splice(1, 0, { anahtar: 'kararlar', en: 5, oge: <KararPaneli veri={veri} /> });
  const enler = satirlaraYay(paneller.map((p) => p.en));

  return (
    <SayfaKapsayici>
      <div className="pano">
        <PanoBasligi veri={veri} kullaniciAdi={kullaniciAdi} personaAnahtari={personaAnahtari} />
        {widgetlar.length === 0 ? (
          <BosDurum
            ikon={<AppstoreOutlined />}
            baslik={t('pano.bos_baslik')}
            aciklama={t('pano.bos_aciklama')}
          />
        ) : (
          <>
            <AnaSayilar veri={veri} />
            <div className="pano-izgara">
              {paneller.map((p, i) => (
                <div
                  key={p.anahtar}
                  className={p.en <= 2 ? 'hucre kucuk' : p.en >= 7 ? 'hucre genis' : 'hucre'}
                  style={{ '--en': enler[i] } as React.CSSProperties}
                >
                  {p.oge}
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </SayfaKapsayici>
  );
}
