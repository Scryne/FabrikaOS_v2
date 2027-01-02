/**
 * Davet ya da sıfırlama bağlantısının açtığı ekran. Belirteç ve firma kodu adresin ``#``
 * kısmındadır (sunucu günlüğüne düşmez). Parola kaydedilince giriş ekranına dönülür; oturum
 * kendiliğinden açılmaz, iki aşamalı doğrulama atlanmaz.
 */

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Alert, Button, Form, Input, Skeleton } from 'antd';

import { ApiHata } from '@/api/client';
import { parolaBaglantisiSorgula, parolaBelirle } from '@/api/kimlik';
import { subdomainSlug, tenantSakla } from '@/api/tenant';
import { useSekmeBasligi } from '@/components/sekmeBasligi';

import { GirisDuzeni } from './GirisDuzeni';

type Alanlar = { yeni: string; tekrar: string };

export function ParolaBelirle() {
  const { t } = useTranslation();
  useSekmeBasligi(t('kimlik.belirle_baslik'));
  const navigate = useNavigate();
  const { hash } = useLocation();
  const [{ belirtec, firma }] = useState(() => {
    const p = new URLSearchParams(hash.slice(1));
    return { belirtec: p.get('b') ?? '', firma: p.get('f') ?? '' };
  });

  const bilgi = useQuery({
    queryKey: ['parola-baglantisi', belirtec],
    queryFn: () => {
      // İstek doğru firmaya gitsin: alt alan adı yoksa bağlantıdaki firma kodu geçerlidir.
      if (firma && !subdomainSlug(window.location.hostname)) tenantSakla(firma);
      return parolaBaglantisiSorgula(belirtec);
    },
    enabled: belirtec !== '',
    retry: false,
    staleTime: Infinity,
  });
  const kaydet = useMutation({
    mutationFn: (a: Alanlar) => parolaBelirle(belirtec, a.yeni),
    onSuccess: () =>
      navigate('/giris', { replace: true, state: { mesaj: t('kimlik.belirle_tamam') } }),
  });

  // Bağlantının kendisi mi bozuk, yoksa sunucuya mı ulaşılamadı: ikisinin çaresi farklı.
  const gecersiz =
    belirtec === '' ||
    (bilgi.error instanceof ApiHata && [404, 410, 422].includes(bilgi.error.durum));
  const davet = bilgi.data?.tur === 'davet';

  return (
    <GirisDuzeni
      baslik={davet ? t('kimlik.davet_baslik') : t('kimlik.belirle_baslik')}
      alt={bilgi.data?.eposta}
    >
      {gecersiz ? (
        <Alert
          type="warning"
          showIcon
          title={t('kimlik.baglanti_gecersiz')}
          description={t('kimlik.baglanti_gecersiz_aciklama')}
        />
      ) : bilgi.isError ? (
        <Alert
          type="error"
          showIcon
          title={bilgi.error instanceof ApiHata ? bilgi.error.message : t('ortak.hata_baslik')}
          action={
            <Button size="small" onClick={() => void bilgi.refetch()}>
              {t('ortak.tekrar_dene')}
            </Button>
          }
        />
      ) : bilgi.isPending ? (
        <Skeleton active paragraph={{ rows: 3 }} />
      ) : (
        <>
          {kaydet.error && (
            <Alert
              type="error"
              showIcon
              style={{ marginBottom: 16 }}
              title={
                kaydet.error instanceof ApiHata ? kaydet.error.message : t('ortak.hata_baslik')
              }
            />
          )}
          <Form<Alanlar>
            layout="vertical"
            requiredMark={false}
            disabled={kaydet.isPending}
            onFinish={(a) => kaydet.mutate(a)}
          >
            {/* Parola yöneticisi kaydı doğru hesaba bağlasın. */}
            <input type="email" autoComplete="username" value={bilgi.data.eposta} readOnly hidden />
            <Form.Item
              name="yeni"
              label={t('guvenlik.parola_yeni')}
              extra={t('kimlik.parola_kurali')}
              rules={[{ required: true, min: 8, max: 128, message: t('kullanici.parola_kisa') }]}
            >
              <Input.Password autoComplete="new-password" />
            </Form.Item>
            <Form.Item
              name="tekrar"
              label={t('guvenlik.parola_tekrar')}
              dependencies={['yeni']}
              rules={[
                ({ getFieldValue }) => ({
                  validator: (_, v) =>
                    v === getFieldValue('yeni')
                      ? Promise.resolve()
                      : Promise.reject(new Error(t('guvenlik.parola_uyusmuyor'))),
                }),
              ]}
            >
              <Input.Password autoComplete="new-password" />
            </Form.Item>
            <Button type="primary" htmlType="submit" block size="large" loading={kaydet.isPending}>
              {t('kimlik.belirle_kaydet')}
            </Button>
          </Form>
        </>
      )}
      <Link to={gecersiz ? '/parola-unuttum' : '/giris'} className="giris-baglanti">
        {gecersiz ? t('kimlik.yeni_baglanti_iste') : t('kimlik.giris_ekranina_don')}
      </Link>
    </GirisDuzeni>
  );
}
