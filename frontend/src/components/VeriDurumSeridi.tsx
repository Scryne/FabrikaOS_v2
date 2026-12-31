/**
 * Veri durum şeridi — çevrimdışıyken ya da ekrandaki bir veri okunamadığında uyarır ve yeniden
 * denetir. Böylece boş liste ya da "—" gerçek bir "kayıt yok" sanılmaz. Sorun yoksa hiç çizilmez.
 */

import { useTranslation } from 'react-i18next';
import { Alert, Button } from 'antd';

import { useOkunamayanVeri } from '@/api/sorguDurumu';

export function VeriDurumSeridi() {
  const { t } = useTranslation();
  const { sayi, cevrimdisi, yenile } = useOkunamayanVeri();
  if (!cevrimdisi && sayi === 0) return null;
  return (
    <Alert
      type="warning"
      showIcon
      role="alert"
      style={{ marginBottom: 16 }}
      title={t(cevrimdisi ? 'ortak.cevrimdisi' : 'ortak.veri_okunamadi')}
      description={t(cevrimdisi ? 'ortak.cevrimdisi_aciklama' : 'ortak.veri_okunamadi_aciklama')}
      action={
        cevrimdisi ? undefined : (
          <Button size="small" onClick={yenile}>
            {t('ortak.tekrar_dene')}
          </Button>
        )
      }
    />
  );
}
