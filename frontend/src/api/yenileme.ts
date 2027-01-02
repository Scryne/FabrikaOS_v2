/**
 * Access yenileme — tek uçuş + sekmeler arası sıra.
 *
 * Refresh token döner (rotasyon): iki sekme aynı anda yenilerse ikincisi eski token'la gider, 401
 * alır ve kullanıcı çıkışa düşerdi. Yenileme Web Locks ile sıraya girer ve token kilit alındıktan
 * sonra depodan okunur; bekleyen sekme ilkinin yazdığı yeni token'ı kullanır.
 *
 * Kilit tek başına yetmez: tarayıcı localStorage yazımını öbür sekmelere eşzamansız iletir, sıradaki
 * sekme kısa bir an eski token'ı okuyabilir. Bu yüzden reddedilen token'dan sonra depoda yenisi
 * belirecek mi diye beklenir; belirirse onunla denenir, geçerli oturum silinmez.
 */

import { oturumBitti } from './hata';

function sirayla<T>(ad: string, is: () => Promise<T>): Promise<T> {
  return typeof navigator !== 'undefined' && navigator.locks
    ? (navigator.locks.request(ad, is) as Promise<T>)
    : is();
}

const AZAMI_DENEME = 3;
const BEKLEME_MS = 1000;
const ADIM_MS = 50;

/** Başka sekmenin yazdığı token'ı bekler; süre dolarsa ya da oturum kapandıysa ``null``. */
async function yeniTokenBekle(
  refreshOku: () => string | null,
  reddedilen: string,
): Promise<string | null> {
  for (let gecen = 0; gecen < BEKLEME_MS; gecen += ADIM_MS) {
    const simdiki = refreshOku();
    if (simdiki !== reddedilen) return simdiki;
    await new Promise((bitti) => setTimeout(bitti, ADIM_MS));
  }
  return null;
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
    let refresh = refreshOku();
    for (let deneme = 0; refresh && deneme < AZAMI_DENEME; deneme++) {
      try {
        return await yenile(refresh);
      } catch (e) {
        if (!oturumBitti(e)) throw e;
        refresh = await yeniTokenBekle(refreshOku, refresh);
      }
    }
    return null;
  };
  return () => {
    islem ??= sirayla(ad, calis).finally(() => {
      islem = null;
    });
    return islem;
  };
}
