/**
 * Kurumsal tanıtım: kök `/` rotası, oturum gerektirmez. Ürünü ürünle anlatır; bütün görseller
 * uygulamanın kendi ekranlarıdır ve açık/koyu temaya uyar.
 * Bölümler: açılış → sipariş akışı → plan ve kararlar → modüller → saha verisi → roller →
 * platform → güvenlik ve kurulum → kapanış.
 */

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { DilDugmesi } from '@/components/DilDugmesi';
import { Marka } from '@/components/Marka';
import { TemaDugmesi } from '@/components/TemaDugmesi';
import { UrunKaresi } from '@/components/UrunKaresi';
import { useAuthStore } from '@/store/authStore';

import './tanitim.css';

const MODULLER = [
  'uretim',
  'stok',
  'kalite',
  'isgik',
  'ticari',
  'finans',
  'dokuman',
  'zeka',
  'yonetim',
] as const;
const SIPARIS = ['siparis', 'malzeme', 'uretim', 'kalite', 'sevkiyat', 'fatura'] as const;
const AKIS = ['saha', 'iletim', 'isleme', 'kontrol'] as const;
const ROLLER = ['operator', 'yonetici', 'sorumlu'] as const;
const PLATFORM = ['izolasyon', 'rbac', 'entitlement', 'dis', 'webhook', 'gerceklzaman'] as const;
const GUVENLIK = ['onay', 'denetim', 'giris', 'kvkk', 'sunucu', 'saha'] as const;

function ModulVitrini() {
  const { t } = useTranslation();
  const [secili, setSecili] = useState<(typeof MODULLER)[number]>('uretim');
  return (
    <div className="tn-vitrin">
      <ul className="tn-vitrin-liste">
        {MODULLER.map((m) => (
          <li key={m}>
            <button type="button" aria-expanded={m === secili} onClick={() => setSecili(m)}>
              {t(`tanitim.mod_${m}_ad`)}
            </button>
            {m === secili && <p>{t(`tanitim.mod_${m}_ac`)}</p>}
          </li>
        ))}
      </ul>
      <UrunKaresi
        ad={secili}
        alt={t('tanitim.ekran_alt', { modul: t(`tanitim.mod_${secili}_ad`) })}
      />
    </div>
  );
}

/** Başlık + açıklama çiftlerinden ızgara. */
function Tanimlar({ onek, ogeler }: { onek: string; ogeler: readonly string[] }) {
  const { t } = useTranslation();
  return (
    <dl className="tn-tanimlar">
      {ogeler.map((o) => (
        <div key={o}>
          <dt>{t(`tanitim.${onek}_${o}_ad`)}</dt>
          <dd>{t(`tanitim.${onek}_${o}_ac`)}</dd>
        </div>
      ))}
    </dl>
  );
}

export function TanitimSayfasi() {
  const { t } = useTranslation();
  // Oturum açıksa düğmeler panoya, değilse girişe gider.
  const girisYapildi = useAuthStore((s) => s.girisYapildi);
  const hedef = girisYapildi ? '/pano' : '/giris';
  const etiket = t(girisYapildi ? 'tanitim.nav_pano' : 'tanitim.nav_giris');
  const baglantilar = (
    <>
      <a href="#moduller">{t('tanitim.nav_moduller')}</a>
      <a href="#nasil">{t('tanitim.nav_nasil')}</a>
      <a href="#platform">{t('tanitim.nav_platform')}</a>
      <a href="#guvenlik">{t('tanitim.nav_guvenlik')}</a>
    </>
  );

  return (
    <div className="tanitim">
      <a className="icerige-gec" href="#icerik">
        {t('ortak.icerige_gec')}
      </a>
      <header className="tn-ust">
        <div className="tn-kap">
          <Link to="/" aria-label={t('ortak.uygulama_adi')}>
            <Marka />
          </Link>
          <nav aria-label={t('ortak.bolumler')}>{baglantilar}</nav>
          <div className="tn-araclar">
            <DilDugmesi className="tn-dil" />
            <TemaDugmesi />
            <Link to={hedef} className="tn-dugme">
              {etiket}
            </Link>
          </div>
        </div>
      </header>

      <main id="icerik">
        <section className="tn-kap tn-giris">
          <h1>{t('tanitim.hero_baslik')}</h1>
          <p>{t('tanitim.hero_alt')}</p>
          <div className="tn-dugmeler">
            <Link to={hedef} className="tn-dugme buyuk">
              {etiket}
            </Link>
            <a href="#moduller" className="tn-dugme buyuk ikincil">
              {t('tanitim.hero_cta_modul')}
            </a>
          </div>
          <UrunKaresi ad="pano" alt={t('tanitim.pano_alt')} oncelikli />
        </section>

        <section className="tn-kap tn-bolum">
          <h2>{t('tanitim.siparis_baslik')}</h2>
          <ol className="tn-adimlar">
            {SIPARIS.map((a) => (
              <li key={a}>
                <h3>{t(`tanitim.sip_${a}_ad`)}</h3>
                <p>{t(`tanitim.sip_${a}_ac`)}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="tn-kap tn-bolum tn-ikili">
          <div>
            <h2>{t('tanitim.plan_baslik')}</h2>
            <p>{t('tanitim.plan_ac')}</p>
          </div>
          <UrunKaresi ad="plan" alt={t('tanitim.plan_alt')} genislik={664} yukseklik={339} />
        </section>

        <section className="tn-kap tn-bolum tn-ikili ters">
          <div>
            <h2>{t('tanitim.karar_baslik')}</h2>
            <p>{t('tanitim.karar_ac')}</p>
          </div>
          <UrunKaresi ad="karar" alt={t('tanitim.karar_alt')} genislik={471} yukseklik={477} />
        </section>

        <section className="tn-kap tn-bolum" id="moduller">
          <h2>{t('tanitim.moduller_baslik')}</h2>
          <p className="tn-alt">{t('tanitim.moduller_alt')}</p>
          <ModulVitrini />
        </section>

        <section className="tn-kap tn-bolum" id="nasil">
          <h2>{t('tanitim.nasil_baslik')}</h2>
          <p className="tn-alt">{t('tanitim.nasil_alt')}</p>
          <ol className="tn-adimlar dortlu">
            {AKIS.map((a) => (
              <li key={a}>
                <h3>{t(`tanitim.adim_${a}_ad`)}</h3>
                <p>{t(`tanitim.adim_${a}_ac`)}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="tn-kap tn-bolum tn-roller">
          <div>
            <h2>{t('tanitim.persona_baslik')}</h2>
            <p className="tn-alt">{t('tanitim.persona_alt')}</p>
          </div>
          <dl>
            {ROLLER.map((r) => (
              <div key={r}>
                <dt>{t(`tanitim.persona_${r}_ad`)}</dt>
                <dd>{t(`tanitim.persona_${r}_ac`)}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="tn-kap tn-bolum" id="platform">
          <h2>{t('tanitim.platform_baslik')}</h2>
          <p className="tn-alt">{t('tanitim.platform_alt')}</p>
          <Tanimlar onek="plat" ogeler={PLATFORM} />
        </section>

        <section className="tn-kap tn-bolum" id="guvenlik">
          <h2>{t('tanitim.guvenlik_baslik')}</h2>
          <Tanimlar onek="guv" ogeler={GUVENLIK} />
        </section>

        <section className="tn-kap tn-bolum">
          <div className="tn-kapanis">
            <div>
              <h2>{t('tanitim.cta_baslik')}</h2>
              <p>{t('tanitim.cta_alt')}</p>
            </div>
            <Link to={hedef} className="tn-dugme buyuk">
              {etiket}
            </Link>
          </div>
        </section>
      </main>

      <footer className="tn-kap tn-alt-bilgi">
        <Marka boyut={26} />
        <nav aria-label={t('ortak.sayfalar')}>
          {baglantilar}
          <Link to={hedef}>{etiket}</Link>
        </nav>
        <span>© {new Date().getFullYear()} FabrikaOS</span>
      </footer>
    </div>
  );
}
