/**
 * Kiosk: atölyedeki büyük ekran için kabuksuz, salt okunur pano. Her zaman koyu;
 * uzaktan okunan ölçütler ve bütün makineler.
 *
 * `/ikiz/durum` tek veri kaynağıdır (ADR-0017). Canlılık: WS olayları `['ikiz']` sorgusunu
 * geçersizleştirir; 30 sn yoklama ağ kopmalarını toparlar. İstek hatasında son bilinen veri
 * ekranda kalır, yalnız bağlantı yazısı değişir. Ekranda yazma eylemi yoktur; salt okunurluk
 * ayrıca API'de `kiosk` rolüyle garantidir.
 */

import { type CSSProperties, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { LogoIsareti } from '@/components/Marka';
import { useSekmeBasligi } from '@/components/sekmeBasligi';
import { sayiMetni } from '@/i18n/sayi';
import { useIkizDurum } from '@/modules/ikiz/hooks';
import { kioskKarolari, oeeEtiket, type KioskKaro } from '@/modules/ikiz/sunum';
import { useGercekZaman } from '@/modules/ortak/gercekZamanBaglam';
import { baslikParcalari } from '@/modules/pano/makineOzeti';

import './kiosk.css';

const YOKLAMA_MS = 30_000;

function Gosterge({ baslik, deger, alt }: { baslik: string; deger: string; alt?: string }) {
  return (
    <div className="kiosk-gosterge">
      <span>{baslik}</span>
      <strong className="sayisal">{deger}</strong>
      {alt && <span>{alt}</span>}
    </div>
  );
}

function MakineKarosu({ karo }: { karo: KioskKaro }) {
  const { t } = useTranslation();
  return (
    <li className={`kiosk-makine ${karo.durum}`}>
      <div>
        <strong>{karo.kod}</strong>
        <strong>{oeeEtiket(karo.oee)}</strong>
      </div>
      <i style={{ '--oran': `${(karo.oee ?? 0) * 100}%` } as CSSProperties} aria-hidden="true" />
      <div>
        <span className="kiosk-durum">
          {t(`uretim.durum_${karo.durum}`, { defaultValue: karo.durum })}
        </span>
        <span>
          {sayiMetni(karo.toplam_adet)} {t('pano.birim_adet')}
        </span>
      </div>
    </li>
  );
}

export function KioskSayfasi() {
  const { t, i18n } = useTranslation();
  useSekmeBasligi(t('kiosk.baslik'));
  const { bagli } = useGercekZaman();
  const { data, isError, dataUpdatedAt } = useIkizDurum(24, YOKLAMA_MS);

  const [simdi, setSimdi] = useState(() => new Date());
  useEffect(() => {
    const sayac = window.setInterval(() => setSimdi(new Date()), 1000);
    return () => window.clearInterval(sayac);
  }, []);

  const ozet = data?.ozet;
  const karolar = data ? kioskKarolari(data) : [];
  const canli = bagli && !isError;
  const bosMetin = t(
    data ? 'kiosk.makine_yok' : isError ? 'ortak.veri_okunamadi' : 'ortak.yukleniyor',
  );

  return (
    <main className="kiosk" data-theme="dark">
      <header className="kiosk-ust">
        <Link to="/" aria-label={t('ortak.uygulama_adi')}>
          <LogoIsareti boyut={44} />
        </Link>
        <h1>
          {data && karolar.length > 0
            ? baslikParcalari(data).map((p, i) => (
                <span key={p.anahtar} className={p.sorun ? 'sorun' : undefined}>
                  {i > 0 && ', '}
                  {t(p.anahtar, p.degerler)}
                </span>
              ))
            : t('kiosk.baslik')}
        </h1>
        <span className="canli-rozet">
          <span
            className={canli ? 'canli-nokta' : 'durum-nokta'}
            aria-hidden="true"
            style={canli ? undefined : { background: 'var(--lamba-bakimda)' }}
          />
          {t(isError ? 'ortak.veri_okunamadi' : canli ? 'ortak.canli' : 'ortak.baglaniyor')}
        </span>
        <div className="kiosk-saat">
          <strong className="sayisal">
            {simdi.toLocaleTimeString(i18n.language, { hour: '2-digit', minute: '2-digit' })}
          </strong>
          <span>
            {simdi.toLocaleDateString(i18n.language, {
              day: 'numeric',
              month: 'long',
              weekday: 'long',
            })}
          </span>
        </div>
      </header>

      <section className="kiosk-gostergeler" aria-label={t('pano.son_24')}>
        <Gosterge
          baslik={t('kiosk.uretim')}
          deger={ozet ? sayiMetni(ozet.toplam_adet) : '—'}
          alt={t('kiosk.saglam', { n: ozet ? sayiMetni(ozet.saglam_adet) : '—' })}
        />
        <Gosterge baslik={t('kiosk.oee')} deger={ozet ? oeeEtiket(ozet.oee) : '—'} />
        <Gosterge
          baslik={t('kiosk.calisan')}
          deger={ozet ? `${ozet.durumlar['calisiyor'] ?? 0}/${ozet.toplam_makine}` : '—'}
        />
        <Gosterge baslik={t('kiosk.acik_ariza')} deger={String(ozet?.acik_ariza ?? '—')} />
        <Gosterge baslik={t('kiosk.fire')} deger={ozet ? oeeEtiket(ozet.fire_orani) : '—'} />
      </section>

      {karolar.length === 0 ? (
        <p className="kiosk-bos">{bosMetin}</p>
      ) : (
        <ul className="kiosk-liste">
          {karolar.map((karo) => (
            <MakineKarosu key={karo.makine_id} karo={karo} />
          ))}
        </ul>
      )}

      <footer className="kiosk-alt">
        {t('kiosk.son_guncelleme')}:{' '}
        <span className="sayisal">
          {dataUpdatedAt ? new Date(dataUpdatedAt).toLocaleTimeString(i18n.language) : '—'}
        </span>
      </footer>
    </main>
  );
}
