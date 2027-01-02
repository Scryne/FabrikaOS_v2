/** Makine durumu: renkli nokta + yazı; renk tek başına anlam taşımaz. Bilinmeyen durum ham yazılır. */

import { useTranslation } from 'react-i18next';

import { DurumPim } from '@/components/DurumPim';
import { MAKINE_DURUMLARI, type MakineDurum } from '@/components/makineDurum';
import { LAMBA } from '@/tema/tema';

export function DurumRozet({ durum }: { durum: string }) {
  const { t } = useTranslation();
  const bilinen = MAKINE_DURUMLARI.includes(durum as MakineDurum);
  return (
    <DurumPim
      renk={LAMBA[durum as keyof typeof LAMBA] ?? LAMBA.durdu}
      etiket={bilinen ? t(`uretim.durum_${durum}`) : durum}
    />
  );
}
