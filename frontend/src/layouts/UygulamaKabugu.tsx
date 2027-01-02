/**
 * Uygulama kabuğu: solda RBAC + modül süzgeçli menü, üstte arama ve araçlar, altında sayfa.
 * Dar ekranda menü soldan açılan çekmeceye iner. Sayfa ikonları tek kaynaktan gelir:
 * tema/modulKimlik.
 */

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  CloseOutlined,
  GlobalOutlined,
  LogoutOutlined,
  MenuOutlined,
  MoreOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import { Drawer, Dropdown } from 'antd';
import type { MenuProps } from 'antd';

import { VeriDurumSeridi } from '@/components/VeriDurumSeridi';
import { useSekmeBasligi } from '@/components/sekmeBasligi';
import { SayfaYukleniyor } from '@/components/SayfaYukleniyor';
import { cikisYap } from '@/api/kimlik';
import { cozumleTenant } from '@/api/tenant';
import { KomutPaleti } from '@/components/KomutPaleti';
import { Marka } from '@/components/Marka';
import { TemaDugmesi } from '@/components/TemaDugmesi';
import { DILLER, dilDegistir } from '@/i18n';
import { gorunurMenu, MENU } from '@/layouts/menu';
import { YanMenu } from '@/layouts/YanMenu';
import { useModulAcik } from '@/modules/abonelik/hooks';
import { BildirimZili } from '@/modules/bildirim/BildirimZili';
import { useGercekZaman } from '@/modules/ortak/gercekZamanBaglam';
import { useAuthStore } from '@/store/authStore';

import './kabuk.css';

function basharfler(ad: string): string {
  return (
    ad
      .split(' ')
      .map((p) => p[0])
      .filter(Boolean)
      .slice(0, 2)
      .join('')
      .toLocaleUpperCase('tr-TR') || '?'
  );
}

/** Saat (dakika hassasiyeti; 15 sn'de bir tazelenir). */
function BarSaat() {
  const { i18n } = useTranslation();
  const [simdi, setSimdi] = useState(() => new Date());
  useEffect(() => {
    const sayac = setInterval(() => setSimdi(new Date()), 15_000);
    return () => clearInterval(sayac);
  }, []);
  const tarih = new Intl.DateTimeFormat(i18n.language, { day: 'numeric', month: 'short' }).format(
    simdi,
  );
  const saat = new Intl.DateTimeFormat(i18n.language, {
    hour: '2-digit',
    minute: '2-digit',
  }).format(simdi);
  return (
    <span className="sayisal bar-saat">
      {tarih} {saat}
    </span>
  );
}

/** [alt ekran öneki, menüdeki üst ekran yolu] */
const ALT_EKRANLAR: ReadonlyArray<readonly [string, string]> = [
  ['/karakteristikler', '/kontrol-planlari'],
  ['/vardiyalar', '/durus-kayitlari'],
];

export function UygulamaKabugu() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const konum = useLocation();
  const kullanici = useAuthStore((s) => s.kullanici);
  // izinler'e (Set) abone ol: oturum/izinler değişince menü yeniden hesaplanır
  // (s.izinVar sabit fonksiyon referansıdır; memo'yu tetiklemez).
  const izinler = useAuthStore((s) => s.izinler);
  const { bagli } = useGercekZaman();
  const [paletAcik, setPaletAcik] = useState(false);
  const [cekmeceAcik, setCekmeceAcik] = useState(false);

  // Global ⌘K / Ctrl+K → komut paletini aç (form alanında da çalışır).
  useEffect(() => {
    const isle = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletAcik(true);
      }
    };
    window.addEventListener('keydown', isle);
    return () => window.removeEventListener('keydown', isle);
  }, []);

  const kisayolEtiket =
    typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.userAgent)
      ? '⌘K'
      : 'Ctrl K';

  const tenant = cozumleTenant();
  const modulAcik = useModulAcik();
  const gorunur = useMemo(
    () => gorunurMenu(MENU, (izin) => izinler.has(izin), modulAcik),
    [izinler, modulAcik],
  );
  // Menüde kendi öğesi olmayan alt ekranlar üst ekranlarının öğesine bağlanır (menü vurgusu ve
  // sekme başlığı): SPC kartı kontrol planının, vardiya görünümü vardiya & duruşun altında.
  const yolAdi = ALT_EKRANLAR.reduce(
    (p, [on, ust]) => (p === on || p.startsWith(`${on}/`) ? ust : p),
    konum.pathname,
  );
  const seciliYol =
    gorunur
      .map((o) => o.yol)
      .filter((y) => yolAdi === y || (y !== '/' && yolAdi.startsWith(y)))
      .sort((a, b) => b.length - a.length)[0] ?? '/';

  // Sekme başlığı etkin ekranın adını taşır ("Makineler · FabrikaOS"); birkaç sekme açıkken
  // hepsi "FabrikaOS" yazıyordu.
  const seciliOge = gorunur.find((o) => o.yol === seciliYol);
  useSekmeBasligi(seciliOge ? t(seciliOge.etiketAnahtari) : null);

  const dilMenusu: MenuProps['items'] = Object.entries(DILLER).map(([kod, ad]) => ({
    key: kod,
    label: ad,
    onClick: () => dilDegistir(kod),
  }));

  const rol = kullanici?.roller[0];
  const kullaniciMenusu: MenuProps['items'] = [
    {
      key: 'kimlik',
      type: 'group',
      label: (
        <span className="kullanici-kunye">
          <strong>{kullanici?.ad_soyad || kullanici?.eposta}</strong>
          {rol && <span className="kullanici-rol">{rol}</span>}
          {tenant && (
            <span>
              {t('ortak.calisma_alani')}: {tenant}
            </span>
          )}
        </span>
      ),
      children: [
        {
          key: 'cikis',
          icon: <LogoutOutlined />,
          label: t('ortak.cikis'),
          onClick: async () => {
            await cikisYap();
            navigate('/giris', { replace: true });
          },
        },
      ],
    },
  ];

  const ad = kullanici?.ad_soyad || kullanici?.eposta || '';
  const hesap = (
    <Dropdown menu={{ items: kullaniciMenusu }} trigger={['click']} placement="topLeft">
      <button type="button" className="yan-hesap">
        <span className="kullanici-cip" aria-hidden="true">
          {basharfler(ad)}
        </span>
        <span className="yan-hesap-ad">
          <strong>{ad}</strong>
          {rol && <span className="kullanici-rol">{rol}</span>}
        </span>
        <span className="gorunmez">{t('ortak.hesap')}</span>
        <MoreOutlined aria-hidden="true" />
      </button>
    </Dropdown>
  );
  const marka = (
    <Link to="/pano" className="kabuk-marka" aria-label={t('ortak.uygulama_adi')}>
      <Marka />
    </Link>
  );

  return (
    <div className="kabuk">
      <a className="icerige-gec" href="#icerik">
        {t('ortak.icerige_gec')}
      </a>
      <aside className="kabuk-yan">
        {marka}
        <YanMenu ogeler={gorunur} seciliYol={seciliYol} alt={hesap} />
      </aside>

      <div className="kabuk-govde">
        <header className="kabuk-ust">
          <button
            type="button"
            className="bar-dugme cekmece-tetik"
            aria-label={t('ortak.menu')}
            aria-expanded={cekmeceAcik}
            onClick={() => setCekmeceAcik(true)}
          >
            <MenuOutlined />
          </button>
          <button
            type="button"
            className="kabuk-ara"
            aria-keyshortcuts="Control+K"
            onClick={() => setPaletAcik(true)}
          >
            <SearchOutlined />
            <span>{t('ortak.ara_ipucu')}</span>
            <kbd>{kisayolEtiket}</kbd>
          </button>
          <div className="kabuk-araclar">
            {/* Gerçek zaman bağlantısı: renk + nokta + etiket birlikte. */}
            <span className="canli-rozet">
              <span
                className={bagli ? 'canli-nokta' : 'durum-nokta'}
                aria-hidden="true"
                style={bagli ? undefined : { background: 'var(--lamba-bakimda)' }}
              />
              {bagli ? t('ortak.canli') : t('ortak.baglaniyor')}
            </span>
            <BarSaat />
            <Dropdown menu={{ items: dilMenusu }} trigger={['click']}>
              <button type="button" className="bar-dugme" aria-label={t('ortak.dil')}>
                <GlobalOutlined />
              </button>
            </Dropdown>
            <TemaDugmesi />
            <BildirimZili />
          </div>
        </header>

        <main className="icerik-alani" id="icerik" tabIndex={-1}>
          <VeriDurumSeridi />
          <div className="icerik-acilis">
            <Suspense fallback={<SayfaYukleniyor />}>
              <Outlet />
            </Suspense>
          </div>
        </main>
      </div>

      <Drawer
        open={cekmeceAcik}
        onClose={() => setCekmeceAcik(false)}
        placement="left"
        size={300}
        closeIcon={<CloseOutlined aria-label={t('ortak.kapat')} />}
        title={<Marka boyut={28} />}
        rootClassName="kabuk-cekmece"
      >
        <YanMenu
          ogeler={gorunur}
          seciliYol={seciliYol}
          gidildi={() => setCekmeceAcik(false)}
          alt={hesap}
        />
      </Drawer>

      <KomutPaleti acik={paletAcik} kapat={() => setPaletAcik(false)} />
    </div>
  );
}
