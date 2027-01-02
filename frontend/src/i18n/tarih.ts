/**
 * Arayüzdeki tarihlerin tek biçimleyicisi: etkin dile göre gün.ay.yıl (TR) ya da ay/gün/yıl (EN).
 * Saatsiz ``YYYY-MM-DD`` yerel gün sayılır; ``new Date`` onu UTC okuyup bir gün geri kaydırabilirdi.
 */

import i18n from 'i18next';
import dayjs from 'dayjs';

const yerel = () => (i18n.language === 'en' ? 'en-US' : 'tr-TR');

/** "04.10.2025" · EN "10/04/2025"; boş değer "—". */
export function tarihMetni(v: string | null | undefined): string {
  if (!v) return '—';
  const d = dayjs(v);
  if (!d.isValid()) return v;
  return d
    .toDate()
    .toLocaleDateString(yerel(), { day: '2-digit', month: '2-digit', year: 'numeric' });
}

/** Tarih + saat (saniyesiz). */
export function zamanMetni(v: string | null | undefined): string {
  if (!v) return '—';
  const d = dayjs(v);
  if (!d.isValid()) return v;
  return d.toDate().toLocaleString(yerel(), {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
