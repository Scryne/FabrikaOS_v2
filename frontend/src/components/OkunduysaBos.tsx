/**
 * "Kayıt yok" metnini yalnız veri gerçekten okunduysa gösterir; okunamadıysa bunu söyler.
 * ``veri`` sorgunun ``data``sıdır (undefined = yanıt gelmedi).
 */

import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { DisconnectOutlined } from '@ant-design/icons';

import { BosDurum } from '@/components/BosDurum';

export function OkunduysaBos({ veri, children }: { veri: unknown; children: ReactNode }) {
  const { t } = useTranslation();
  if (veri !== undefined) return <>{children}</>;
  return (
    <BosDurum
      ikon={<DisconnectOutlined />}
      baslik={t('ortak.veri_okunamadi')}
      aciklama={t('ortak.veri_okunamadi_aciklama')}
    />
  );
}
