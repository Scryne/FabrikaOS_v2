/**
 * Giriş ekranı: parola → (gerekiyorsa) ikinci adım. Alt alan adı yoksa "Firma kodu" sorulur.
 * Başarıda gelinen sayfaya ya da panoya gider.
 */

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Alert, Button, Divider, Form, Input, Space, Typography } from 'antd';

import { baslat } from '@/components/baslat';
import { useSekmeBasligi } from '@/components/sekmeBasligi';
import { ApiHata } from '@/api/client';
import { girisYap, ikiAsamaDogrula, ssoAcikMi, ssoBaslat } from '@/api/kimlik';
import type { GirisSonucu } from '@/api/kimlik';
import { subdomainSlug, tenantOku } from '@/api/tenant';

import { GirisDuzeni } from './GirisDuzeni';
import { IkiAsamaKurulum } from './IkiAsamaKurulum';
import { ssoHedefiSakla } from './ssoHedefi';

type Alanlar = { firmaKodu?: string; eposta: string; parola: string };

/** Giriş ekranının aşaması: parola → (2FA kodu | zorunlu 2FA kurulumu). */
type Asama =
  | { tur: 'parola' }
  | { tur: '2fa'; geciciToken: string }
  | { tur: '2fa-kurulum'; geciciToken: string };

export function GirisSayfasi() {
  const { t } = useTranslation();
  useSekmeBasligi(t('kimlik.giris_basligi'));
  const navigate = useNavigate();
  const [yukleniyor, setYukleniyor] = useState(false);
  const gelis = useLocation().state as {
    hedef?: string | null;
    /** Parola belirleme ekranından dönüş bildirimi. */
    mesaj?: string;
    /** SSO dönüşünde kalan ikinci adım (2FA kodu ya da zorunlu kurulum). */
    adim?: Exclude<GirisSonucu, { durum: 'tamam' }>;
  } | null;
  const hedef = gelis?.hedef ?? '/pano';
  const [hata, setHata] = useState<string | null>(null);
  const [asama, setAsama] = useState<Asama>(
    gelis?.adim
      ? { tur: gelis.adim.durum, geciciToken: gelis.adim.geciciToken }
      : { tur: 'parola' },
  );
  const [kod, setKod] = useState('');
  const [kodHatasi, setKodHatasi] = useState<string | null>(null);
  // Son girilen firma kodu hatırlanır (parola bağlantısından dönüşte de dolu gelir).
  const [firmaKodu, setFirmaKodu] = useState(() => tenantOku() ?? '');
  // SSO cevabı hangi tenant için sorulduğuyla birlikte tutulur: kod kısalınca ya da
  // değişince eski tenant'ın cevabı gösterilmez (efektte sıfırlamaya gerek kalmaz).
  const [ssoCevabi, setSsoCevabi] = useState<{ anahtar: string; acik: boolean } | null>(null);
  const [ssoHatasi, setSsoHatasi] = useState<string | null>(null);

  // Subdomain tenant'ı belirliyse firma kodu sorulmaz.
  const subdomainVar = subdomainSlug(window.location.hostname) !== null;

  // Subdomain varsa tenant baştan bellidir → SSO düğmesi hemen sorgulanabilir. Firma kodu
  // ile giriliyorsa kullanıcı kodu yazana kadar beklenir (tenant çözülemeden sorulamaz).
  const ssoSorulabilir = subdomainVar || firmaKodu.trim().length >= 2;
  const ssoAnahtari = subdomainVar ? '' : firmaKodu;
  const ssoVar = ssoSorulabilir && ssoCevabi?.anahtar === ssoAnahtari && ssoCevabi.acik;
  useEffect(() => {
    if (!ssoSorulabilir) return;
    let iptal = false;
    // Yazım bitmeden sorulmaz: her tuş ayrı bir firma koduna istek atıp hız sınırını yiyordu.
    const zaman = setTimeout(
      () => {
        void ssoAcikMi(subdomainVar ? null : ssoAnahtari).then((acik) => {
          if (!iptal) setSsoCevabi({ anahtar: ssoAnahtari, acik });
        });
      },
      subdomainVar ? 0 : 400,
    );
    return () => {
      iptal = true;
      clearTimeout(zaman);
    };
  }, [ssoSorulabilir, subdomainVar, ssoAnahtari]);

  async function gonder(degerler: Alanlar) {
    setHata(null);
    setYukleniyor(true);
    try {
      const sonuc = await girisYap(
        subdomainVar ? null : (degerler.firmaKodu ?? null),
        degerler.eposta,
        degerler.parola,
      );
      if (sonuc.durum === 'tamam') {
        navigate(hedef, { replace: true });
      } else if (sonuc.durum === '2fa') {
        setAsama({ tur: '2fa', geciciToken: sonuc.geciciToken });
      } else {
        setAsama({ tur: '2fa-kurulum', geciciToken: sonuc.geciciToken });
      }
    } catch (e) {
      // 401 bilinçli olarak genel (hangi alan yanlış söylenmez); gerisi gerçek nedeni söyler.
      setHata(e instanceof ApiHata && e.durum !== 401 ? e.message : t('kimlik.hatali_giris'));
    } finally {
      setYukleniyor(false);
    }
  }

  async function koduDogrula() {
    if (asama.tur !== '2fa') return;
    setKodHatasi(null);
    setYukleniyor(true);
    try {
      const sonuc = await ikiAsamaDogrula(asama.geciciToken, kod.trim());
      if (sonuc.durum === 'tamam') navigate(hedef, { replace: true });
    } catch (e) {
      setKodHatasi(e instanceof ApiHata ? e.message : t('kimlik.kod_hatali'));
    } finally {
      setYukleniyor(false);
    }
  }

  async function ssoyaGit() {
    setSsoHatasi(null);
    setYukleniyor(true);
    try {
      const url = await ssoBaslat(subdomainVar ? null : firmaKodu);
      ssoHedefiSakla(gelis?.hedef);
      window.location.assign(url);
    } catch (e) {
      setSsoHatasi(e instanceof ApiHata ? e.message : t('kimlik.sso_hatasi'));
      setYukleniyor(false);
    }
  }

  /** Zorunlu-2FA kurulumu bitti: kullanıcı artık parolayla normal giriş yapabilir. */
  function kurulumTamamlandi() {
    setAsama({ tur: 'parola' });
    setKod('');
  }

  return (
    <GirisDuzeni
      baslik={asama.tur === 'parola' ? t('kimlik.form_baslik') : t('kimlik.iki_asama_baslik')}
    >
      {asama.tur === 'parola' && (
        <>
          {gelis?.mesaj && !hata && (
            <Alert type="success" showIcon title={gelis.mesaj} style={{ marginBottom: 16 }} />
          )}
          {hata && <Alert type="error" showIcon title={hata} style={{ marginBottom: 16 }} />}
          {ssoHatasi && (
            <Alert type="error" showIcon title={ssoHatasi} style={{ marginBottom: 16 }} />
          )}

          <Form<Alanlar>
            layout="vertical"
            onFinish={gonder}
            requiredMark={false}
            initialValues={{ firmaKodu }}
            disabled={yukleniyor}
          >
            {!subdomainVar && (
              <Form.Item
                name="firmaKodu"
                label={t('kimlik.firma_kodu')}
                extra={t('kimlik.firma_kodu_ipucu')}
                rules={[{ required: true, message: t('kimlik.firma_kodu_gerekli') }]}
              >
                <Input
                  autoComplete="organization"
                  placeholder="alfa"
                  onChange={(e) => setFirmaKodu(e.target.value)}
                />
              </Form.Item>
            )}

            <Form.Item
              name="eposta"
              label={t('kimlik.eposta')}
              rules={[{ required: true, message: t('kimlik.eposta_gerekli') }]}
            >
              <Input type="email" autoComplete="username" />
            </Form.Item>

            <Form.Item
              name="parola"
              label={t('kimlik.parola')}
              rules={[{ required: true, message: t('kimlik.parola_gerekli') }]}
            >
              <Input.Password autoComplete="current-password" />
            </Form.Item>

            <Button type="primary" htmlType="submit" block size="large" loading={yukleniyor}>
              {t('kimlik.giris_yap')}
            </Button>
          </Form>
          <Link to="/parola-unuttum" className="giris-baglanti">
            {t('kimlik.parolami_unuttum')}
          </Link>

          {ssoVar && (
            <>
              <Divider plain style={{ color: 'var(--metin-soluk)', fontSize: 13.5 }}>
                {t('kimlik.veya')}
              </Divider>
              <Button block size="large" loading={yukleniyor} onClick={() => void ssoyaGit()}>
                {t('kimlik.sso_ile_giris')}
              </Button>
            </>
          )}
        </>
      )}

      {asama.tur === '2fa' && (
        <Space orientation="vertical" size={14} style={{ width: '100%' }}>
          <Typography.Paragraph style={{ marginBottom: 0, color: 'var(--metin-soluk)' }}>
            {t('kimlik.iki_asama_aciklama')}
          </Typography.Paragraph>
          {kodHatasi && <Alert type="error" showIcon title={kodHatasi} />}
          <Input
            value={kod}
            onChange={(e) => setKod(e.target.value)}
            onPressEnter={() => baslat(koduDogrula())}
            placeholder="123456"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={12}
            size="large"
            autoFocus
            className="sayisal"
            aria-label={t('kimlik.dogrulama_kodu')}
          />
          <Button
            type="primary"
            block
            size="large"
            loading={yukleniyor}
            disabled={kod.trim().length < 6}
            onClick={() => baslat(koduDogrula())}
          >
            {t('kimlik.dogrula')}
          </Button>
          <Button type="link" block onClick={() => setAsama({ tur: 'parola' })}>
            {t('ortak.geri')}
          </Button>
        </Space>
      )}

      {asama.tur === '2fa-kurulum' && (
        <Space orientation="vertical" size={14} style={{ width: '100%' }}>
          <Alert
            type="info"
            showIcon
            title={t('kimlik.zorunlu_2fa_baslik')}
            description={t('kimlik.zorunlu_2fa_aciklama')}
          />
          <IkiAsamaKurulum
            geciciToken={asama.geciciToken}
            onTamamlandi={kurulumTamamlandi}
            onIptal={() => setAsama({ tur: 'parola' })}
          />
        </Space>
      )}
    </GirisDuzeni>
  );
}
