/**
 * Access yenileme — tek uçuş + sekmeler arası sıra.
 *
 * Refresh token döner (rotasyon): iki sekme aynı anda yenilerse ikincisi eski token'la gider, 401
 * alır ve kullanıcı çıkışa düşerdi. Yenileme Web Locks ile sıraya girer ve token kilit alındıktan
 * sonra depodan okunur; bekleyen sekme ilkinin yazdığı yeni token'ı kullanır.
 */

import { oturumBitti } from './hata';

function sirayla<T>(ad: string, is: () => Promise<T>): Promise<T> {
  return typeof navigator !== 'undefined' && navigator.locks
    ? (navigator.locks.request(ad, is) as Promise<T>)
    : is();
}

/**
 * Yenileme işlevi kurar. Sonuç: yeni access; ``null`` = oturum bitti (token yok ya da reddedildi).
 * Ağ hatası / 5xx yükselir: oturum düşürülmez, kullanıcı bağlantı gelince kaldığı yerden sürer.
 */
export function yenileyiciKur(
  ad: string,
  refreshOku: () => string | null,
  yenile: (refresh: string) => Promise<string>,
): () => Promise<string | null> {
  let islem: Promise<string | null> | null = null;
  const calis = async () => {
    const refresh = refreshOku();
    if (!refresh) return null;
    try {
      return await yenile(refresh);
    } catch (e) {
      if (oturumBitti(e)) return null;
      throw e;
    }
  };
  return () => {
    islem ??= sirayla(ad, calis).finally(() => {
      islem = null;
    });
    return islem;
  };
}
