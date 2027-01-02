/** Satış siparişi durum pimi (nokta + etiket; renk tek başına anlam taşımaz). */

import { pimUret } from '@/components/DurumPim';
import { RENKLER } from '@/tema/tema';

const SIPARIS_DURUM_RENK: Record<string, string> = {
  taslak: RENKLER.metinSoluk,
  onaylandi: RENKLER.vurgu,
  sevk_edildi: RENKLER.uyari,
  kapandi: RENKLER.basari,
  iptal: 'var(--lamba-durdu)',
};

export const SiparisPim = pimUret(SIPARIS_DURUM_RENK, 'satis.durum_');
