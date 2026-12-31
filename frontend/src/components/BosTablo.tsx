/**
 * Tablo/seçicilerin varsayılan boş hali (ConfigProvider ``renderEmpty``). Ekrandaki bir veri
 * okunamadıysa "Veri yok" yerine bunu söyler; "kayıt yok" yalnız okunan boş listeye denir.
 */

import { useTranslation } from 'react-i18next';
import { Empty } from 'antd';

import { useOkunamayanVeri } from '@/api/sorguDurumu';

export function BosTablo() {
  const { t } = useTranslation();
  const { sayi, cevrimdisi } = useOkunamayanVeri();
  return (
    <Empty
      image={Empty.PRESENTED_IMAGE_SIMPLE}
      description={sayi > 0 || cevrimdisi ? t('ortak.veri_okunamadi') : undefined}
    />
  );
}
