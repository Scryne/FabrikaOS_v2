/**
 * SSO dönüş (callback) ekranı — IdP kullanıcıyı ``?code=..&state=..`` ile buraya yollar.
 *
 * Bu rota IdP'de kayıtlı ``redirect_uri`` ile birebir aynı olmalıdır (tenant ayarındaki
 * ``donus_url``). Kod tek kullanımlıktır: React StrictMode'un çift effect'i ikinci kez
 * ``tamamla`` çağırırsa IdP ``invalid_grant`` döner → ref ile tek atış garanti edilir.
 */

import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Alert, Button, Space, Spin } from 'antd';

import { ApiHata } from '@/api/client';
import { ssoTamamla } from '@/api/kimlik';
import { LogoIsareti } from '@/components/Marka';

import { ssoHedefiAl } from './ssoHedefi';

export function SsoDonusSayfasi() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [parametreler] = useSearchParams();
  const [tamamlaHatasi, setTamamlaHatasi] = useState<string | null>(null);
  const calisti = useRef(false);

  const kod = parametreler.get('code');
  const state = parametreler.get('state');
  const idpHatasi = parametreler.get('error');
  // Adresten okunabilen hatalar render'da türetilir; sunucuya gitmeye gerek yok.
  const parametreHatasi = idpHatasi
    ? (parametreler.get('error_description') ?? idpHatasi)
    : !kod || !state
      ? t('kimlik.sso_eksik_parametre')
      : null;
  const hata = parametreHatasi ?? tamamlaHatasi;

  useEffect(() => {
    if (!kod || !state || idpHatasi) return;
    if (calisti.current) return;
    calisti.current = true;

    void ssoTamamla(kod, state)
      .then((sonuc) => {
        // 2FA açıksa kullanıcı ikinci adımı giriş ekranında tamamlar.
        // Geçici token taşınmazsa parola formuna düşülür ve SSO + 2FA girişi hiç bitmezdi.
        const hedef = ssoHedefiAl();
        if (sonuc.durum === 'tamam') navigate(hedef ?? '/pano', { replace: true });
        else navigate('/giris', { replace: true, state: { hedef, adim: sonuc } });
      })
      .catch((e: unknown) => {
        setTamamlaHatasi(e instanceof ApiHata ? e.message : t('kimlik.sso_hatasi'));
      });
  }, [kod, state, idpHatasi, navigate, t]);

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 18,
        padding: 24,
      }}
    >
      <LogoIsareti boyut={40} />
      {hata ? (
        <Space orientation="vertical" align="center" size={16} style={{ maxWidth: 460 }}>
          <Alert type="error" showIcon title={t('kimlik.sso_basarisiz')} description={hata} />
          <Button type="primary" onClick={() => navigate('/giris', { replace: true })}>
            {t('kimlik.giris_ekranina_don')}
          </Button>
        </Space>
      ) : (
        <>
          <Spin />
          <span style={{ color: 'var(--metin-soluk)', fontSize: 13 }}>
            {t('kimlik.sso_tamamlaniyor')}
          </span>
        </>
      )}
    </div>
  );
}
