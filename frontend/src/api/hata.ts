/** API hata tipi ve ağ/zarf hatalarının tek yerden çevrilmesi (tenant + platform istemcisi). */

import i18n from '@/i18n';

export type HataDetayi = { alan?: string; mesaj?: string };

/** Standart hata zarfından türeyen API hatası. ``durum`` 0 = sunucuya ulaşılamadı. */
export class ApiHata extends Error {
  constructor(
    readonly durum: number,
    mesaj: string,
    readonly hataKodu?: string,
    readonly detaylar: HataDetayi[] = [],
  ) {
    super(mesaj);
    this.name = 'ApiHata';
  }
}

/** Oturumu gerçekten bitiren yanıt mı? Ağ hatası, 5xx ve hız sınırı oturum hakkında bir şey demez. */
export function oturumBitti(e: unknown): boolean {
  return e instanceof ApiHata && e.durum >= 400 && e.durum < 500 && e.durum !== 429;
}

/** ``fetch`` ağ hatası ("Failed to fetch") kullanıcıya anlaşılır bir hata olarak yükselir. */
export async function agIstegi(url: string, secenek: RequestInit): Promise<Response> {
  try {
    return await fetch(url, secenek);
  } catch {
    throw new ApiHata(0, i18n.t('ortak.baglanti_hatasi'), 'BAGLANTI');
  }
}

/** Genel "Doğrulama hatası" metnine ilk alan ayrıntısını ekler (hangi alan, neden). */
export function hataMesaji(
  durum: number,
  zarf: { message?: string; detaylar?: HataDetayi[] } | null,
): string {
  const mesaj = zarf?.message ?? i18n.t('ortak.istek_hatasi', { durum });
  const ilk = zarf?.detaylar?.[0];
  if (durum !== 422 || mesaj !== 'Doğrulama hatası' || !ilk?.mesaj) return mesaj;
  return `${mesaj}: ${ilk.alan ? `${ilk.alan} — ` : ''}${ilk.mesaj}`;
}
