/**
 * Geri alınamayan işlemin onayı: fesih, iptal, ayar sıfırlama. Düğme ne yapacağını başlıkta
 * yeniden söyler; iş bitene kadar pencere bekler. Sunucu hatası bildirimde zaten gösterildiği
 * için burada yutulur, başka hata yükselir.
 */

import { useTranslation } from 'react-i18next';
import { App } from 'antd';

import { ApiHata } from '@/api/client';

export function useGeriAlinamaz() {
  const { t } = useTranslation();
  const { modal } = App.useApp();
  return ({
    baslik,
    eylem,
    aciklama,
    yap,
  }: {
    baslik: string;
    /** Onay düğmesinin adı; pencereyi açan düğmeyle aynı. */
    eylem: string;
    aciklama?: string;
    yap: () => Promise<unknown>;
  }) => {
    modal.confirm({
      title: baslik,
      content: aciklama ?? t('ortak.geri_alinamaz'),
      okText: eylem,
      okButtonProps: { danger: true },
      cancelText: t('ortak.geri_don'),
      onOk: () =>
        yap().catch((hata: unknown) => {
          if (!(hata instanceof ApiHata)) throw hata;
        }),
    });
  };
}
