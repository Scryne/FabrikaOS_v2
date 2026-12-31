/**
 * Sorgu istemcisi + "ekrandaki veri okunabildi mi?" durumu.
 *
 * Okunamayan veri "kayıt yok" ya da 0 gibi görünmemelidir: ekrandaki (etkin) sorgulardan biri
 * düşünce ``useOkunamayanVeri`` bunu bildirir; şerit, tablo ve pano panelleri ona göre konuşur.
 */

import { useCallback, useSyncExternalStore } from 'react';
import { notifyManager, onlineManager, QueryClient, useQueryClient } from '@tanstack/react-query';
import type { Query } from '@tanstack/react-query';

import { ApiHata } from './hata';

/** Yetki (401/403), modül kapalı ve kayıt yok (404) bağlantı sorunu değildir; ekran kendisi söyler. */
export function okunamadiMi(hata: unknown): boolean {
  return !(hata instanceof ApiHata) || ![401, 402, 403, 404].includes(hata.durum);
}

/** 4xx yanıtı tekrar denemekle değişmez; ağ hatası ve 5xx bir kez daha denenir. */
export function yenidenDene(sayi: number, hata: unknown): boolean {
  if (hata instanceof ApiHata && hata.durum >= 400 && hata.durum < 500) return false;
  return sayi < 1;
}

export function sorguIstemcisiKur(): QueryClient {
  return new QueryClient({
    defaultOptions: { queries: { retry: yenidenDene, refetchOnWindowFocus: false } },
  });
}

function okunamayan(q: Query): boolean {
  return q.isActive() && q.state.status === 'error' && okunamadiMi(q.state.error);
}

export function useOkunamayanVeri(): {
  sayi: number;
  cevrimdisi: boolean;
  yenile: () => void;
} {
  const istemci = useQueryClient();
  const abone = useCallback(
    (haber: () => void) => {
      // Sorgu başka bir bileşen çizilirken de eklenebilir; haber çizimden sonraya bırakılır.
      const sonra = notifyManager.batchCalls(haber);
      const birak = [istemci.getQueryCache().subscribe(sonra), onlineManager.subscribe(haber)];
      return () => birak.forEach((b) => b());
    },
    [istemci],
  );
  const sayi = useSyncExternalStore(
    abone,
    () => istemci.getQueryCache().getAll().filter(okunamayan).length,
  );
  const cevrimdisi = useSyncExternalStore(abone, () => !onlineManager.isOnline());
  const yenile = useCallback(
    () => void istemci.refetchQueries({ type: 'active', predicate: okunamayan }),
    [istemci],
  );
  return { sayi, cevrimdisi, yenile };
}
