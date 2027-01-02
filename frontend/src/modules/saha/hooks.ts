/**
 * Saha modülü veri hook'ları (TanStack Query) — cihaz listesi (sunucu-taraflı sayfalama).
 * Anahtarlar olayIsle.ts ile birebir aynıdır (canlı ``son_gorulme`` için invalidate edilir).
 */

import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { App } from 'antd';

import { ApiHata, istek, PREFIX } from '@/api/client';
import type { SayfaParam } from '@/api/sayfalama';
import type { components } from '@/api/types.gen';
import { useSayfaliSorgu } from '@/modules/ortak/useSayfaliSorgu';

export type Cihaz = components['schemas']['CihazCevapDTO'];
export type CihazOlustur = components['schemas']['CihazOlusturDTO'];
export type SahaOzet = components['schemas']['SahaOzetDTO'];

export const SAHA_ANAHTAR = {
  cihazlar: ['saha-cihazlar'] as const,
  ozet: ['saha-ozet'] as const,
};

export function useCihazlar(param: SayfaParam) {
  return useSayfaliSorgu<Cihaz>(SAHA_ANAHTAR.cihazlar, '/saha/cihazlar', param);
}

/** Saha cihaz KPI özeti (OzetSerit). */
export function useSahaOzet() {
  return useQuery({
    queryKey: SAHA_ANAHTAR.ozet,
    queryFn: () => istek<SahaOzet>('GET', `${PREFIX}/saha/ozet`),
  });
}

export function useCihazOlustur() {
  const qc = useQueryClient();
  const { message } = App.useApp();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: (govde: CihazOlustur) => istek<Cihaz>('POST', `${PREFIX}/saha/cihazlar`, govde),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: SAHA_ANAHTAR.cihazlar });
      void qc.invalidateQueries({ queryKey: SAHA_ANAHTAR.ozet });
      message.success(t('saha.cihaz_eklendi'));
    },
    onError: (hata: unknown) =>
      void message.error(hata instanceof ApiHata ? hata.message : t('ortak.hata_baslik')),
  });
}
