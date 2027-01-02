/**
 * "Parolamı unuttum": bağlantı e-postayla gider. Hesabın var olup olmadığı söylenmez. Sunucuda
 * e-posta kurulu değilse form yerine yöneticiye yönlendirme gösterilir (yönetici bağlantıyı
 * Kullanıcılar ekranından üretir).
 */

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Alert, Button, Form, Input, Skeleton } from 'antd';

import { ApiHata } from '@/api/client';
import { parolaEpostasiAcik, parolaSifirlamaIste } from '@/api/kimlik';
import { subdomainSlug, tenantOku } from '@/api/tenant';
import { useSekmeBasligi } from '@/components/sekmeBasligi';

import { GirisDuzeni } from './GirisDuzeni';

type Alanlar = { firmaKodu?: string; eposta: string };

export function ParolaUnuttum() {
  const { t } = useTranslation();
  useSekmeBasligi(t('kimlik.unuttum_baslik'));
  const subdomainVar = subdomainSlug(window.location.hostname) !== null;
  const [gonderilen, setGonderilen] = useState<string | null>(null);
  const durum = useQuery({
    queryKey: ['parola-epostasi'],
    queryFn: parolaEpostasiAcik,
    retry: 1,
  });
  const iste = useMutation({
    mutationFn: (a: Alanlar) =>
      parolaSifirlamaIste(subdomainVar ? null : (a.firmaKodu ?? null), a.eposta),
    onSuccess: (_v, a) => setGonderilen(a.eposta.trim()),
  });
  const hata = iste.error ?? durum.error;

  return (
    <GirisDuzeni
      baslik={gonderilen ? t('kimlik.unuttum_gonderildi_baslik') : t('kimlik.unuttum_baslik')}
      alt={!gonderilen && durum.data ? t('kimlik.unuttum_alt') : undefined}
    >
      {hata && (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 16 }}
          title={hata instanceof ApiHata ? hata.message : t('ortak.hata_baslik')}
          action={
            durum.isError && (
              <Button size="small" onClick={() => void durum.refetch()}>
                {t('ortak.tekrar_dene')}
              </Button>
            )
          }
        />
      )}
      {durum.isPending && <Skeleton active paragraph={{ rows: 3 }} />}
      {durum.data === false && (
        <Alert
          type="info"
          showIcon
          title={t('kimlik.unuttum_yonetici_baslik')}
          description={t('kimlik.unuttum_yonetici')}
        />
      )}
      {gonderilen && (
        <Alert
          type="success"
          showIcon
          title={gonderilen}
          description={t('kimlik.unuttum_gonderildi')}
        />
      )}
      {durum.data && !gonderilen && (
        <Form<Alanlar>
          layout="vertical"
          requiredMark={false}
          disabled={iste.isPending}
          initialValues={{ firmaKodu: tenantOku() ?? undefined }}
          onFinish={(a) => iste.mutate(a)}
        >
          {!subdomainVar && (
            <Form.Item
              name="firmaKodu"
              label={t('kimlik.firma_kodu')}
              extra={t('kimlik.firma_kodu_ipucu')}
              rules={[{ required: true, message: t('kimlik.firma_kodu_gerekli') }]}
            >
              <Input autoComplete="organization" />
            </Form.Item>
          )}
          <Form.Item
            name="eposta"
            label={t('kimlik.eposta')}
            rules={[{ required: true, message: t('kimlik.eposta_gerekli') }]}
          >
            <Input type="email" autoComplete="username" />
          </Form.Item>
          <Button type="primary" htmlType="submit" block size="large" loading={iste.isPending}>
            {t('kimlik.unuttum_gonder')}
          </Button>
        </Form>
      )}
      <Link to="/giris" className="giris-baglanti">
        {t('kimlik.giris_ekranina_don')}
      </Link>
    </GirisDuzeni>
  );
}
