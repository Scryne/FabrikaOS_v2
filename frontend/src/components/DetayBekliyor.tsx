/**
 * Detay çekmecesinin gövdesi henüz yokken: yükleniyorsa iskelet, okunamadıysa neden + yeniden dene.
 * (Eskiden çekmece boş açılıyor ve boş kalıyordu.)
 */

import { useTranslation } from 'react-i18next';
import { Alert, Button, Skeleton } from 'antd';

export function DetayBekliyor({
  sorgu,
}: {
  sorgu: { data: unknown; error: Error | null; refetch: () => unknown };
}) {
  const { t } = useTranslation();
  if (sorgu.data !== undefined) return null;
  if (!sorgu.error) return <Skeleton active paragraph={{ rows: 6 }} />;
  return (
    <Alert
      type="error"
      showIcon
      title={t('ortak.kayit_okunamadi')}
      description={sorgu.error.message}
      action={
        <Button size="small" onClick={() => void sorgu.refetch()}>
          {t('ortak.tekrar_dene')}
        </Button>
      }
    />
  );
}
