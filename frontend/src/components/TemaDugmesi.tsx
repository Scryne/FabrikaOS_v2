/** Açık ve koyu tema arasında geçiş; düğme geçilecek temanın adını taşır. */

import { useTranslation } from 'react-i18next';
import { MoonOutlined, SunOutlined } from '@ant-design/icons';

import { useTemaDeposu } from '@/tema/temaDeposu';

export function TemaDugmesi({ className = 'bar-dugme' }: { className?: string }) {
  const { t } = useTranslation();
  const tema = useTemaDeposu((s) => s.tema);
  const degistir = useTemaDeposu((s) => s.degistir);
  const ad = t(tema === 'dark' ? 'ortak.acik_tema' : 'ortak.koyu_tema');
  return (
    <button type="button" className={className} aria-label={ad} title={ad} onClick={degistir}>
      {tema === 'dark' ? <SunOutlined /> : <MoonOutlined />}
    </button>
  );
}
