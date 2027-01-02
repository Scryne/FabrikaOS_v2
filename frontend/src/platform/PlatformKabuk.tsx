/**
 * Platform kabuğu: kiracı kabuğundan ayrık yönetim düzeni. Aynı yerleşim, ama menünün başında
 * kalıcı PLATFORM etiketi durur ve vurgu kobalt değil mürekkeptir; düzlemler karışmaz (ADR-0019).
 */

import { Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ApartmentOutlined,
  CreditCardOutlined,
  HeartOutlined,
  LogoutOutlined,
  PlusOutlined,
} from '@ant-design/icons';
import { Button } from 'antd';

import { Marka } from '@/components/Marka';
import { SayfaYukleniyor } from '@/components/SayfaYukleniyor';
import { TemaDugmesi } from '@/components/TemaDugmesi';
import { VeriDurumSeridi } from '@/components/VeriDurumSeridi';

import { platformCikisYap } from './kimlik';
import { PlatformTema } from './PlatformTema';
import { usePlatformAuthStore } from './store';
import '@/layouts/kabuk.css';
import './platform.css';

const SAYFALAR = [
  ['/platform', 'platform.tenantlar', <ApartmentOutlined key="i" />],
  ['/platform/abonelikler', 'platform.abonelikler', <CreditCardOutlined key="i" />],
  ['/platform/saglik', 'platform.saglik', <HeartOutlined key="i" />],
] as const;

export function PlatformKabuk() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const yonetici = usePlatformAuthStore((s) => s.yonetici);

  // Detay rotaları (/platform/tenantlar/:id, /platform/yeni) "Kiracılar"ı seçili tutar.
  const secili = SAYFALAR.some(([yol]) => yol === pathname) ? pathname : '/platform';

  async function cikis() {
    await platformCikisYap();
    navigate('/platform/giris', { replace: true });
  }

  return (
    <PlatformTema>
      <div className="kabuk platform-kabuk">
        <a className="icerige-gec" href="#icerik">
          {t('ortak.icerige_gec')}
        </a>
        <aside className="kabuk-yan">
          <Link to="/platform" className="kabuk-marka" aria-label={t('platform.baslik')}>
            <Marka />
          </Link>
          <span className="platform-cip">{t('platform.filigran')}</span>
          <nav className="yan-kaydir" aria-label={t('ortak.sayfalar')}>
            {SAYFALAR.map(([yol, ad, ikon]) => (
              <Link
                key={yol}
                to={yol}
                className="yan-oge"
                aria-current={yol === secili ? 'page' : undefined}
              >
                <span className="yan-ikon" aria-hidden="true">
                  {ikon}
                </span>
                <span>{t(ad)}</span>
              </Link>
            ))}
          </nav>
          <span className="platform-eposta">{yonetici?.eposta}</span>
        </aside>
        <div className="kabuk-govde">
          <header className="kabuk-ust">
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => navigate('/platform/yeni')}
            >
              {t('platform.yeni_tenant')}
            </Button>
            <div className="kabuk-araclar">
              <TemaDugmesi />
              <Button icon={<LogoutOutlined />} onClick={() => void cikis()}>
                {t('ortak.cikis')}
              </Button>
            </div>
          </header>
          <main className="icerik-alani" id="icerik" tabIndex={-1}>
            <VeriDurumSeridi />
            <Suspense fallback={<SayfaYukleniyor />}>
              <Outlet />
            </Suspense>
          </main>
        </div>
      </div>
    </PlatformTema>
  );
}
