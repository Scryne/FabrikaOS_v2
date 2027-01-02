/**
 * Merkezi API katmanı — tek noktadan tüm istekleri yönetir (tenant-rbac-conventions, istemci tarafı).
 *
 * Her isteğe ``X-Tenant`` (cozumleTenant) ve varsa ``Authorization: Bearer <access>`` enjekte eder.
 * **401** alındığında bir kez ``/kimlik/yenile`` (refresh rotasyonu) denenir, başarılıysa orijinal
 * istek yeni access ile tekrarlanır; refresh de düşerse oturum düşürülür. Eşzamanlı 401'ler için
 * yenileme tek-uçuşludur (single-flight), böylece tek bir refresh çağrısı yapılır.
 *
 * İki çözücü vardır: ``istek`` yalnız ``data``yı döndürür; ``istekSayfali`` ``data`` + ``meta``
 * (sunucu-taraflı sayfalama: sayfa/adet/toplam) döndürür.
 */

import i18n from '@/i18n';
import { useAuthStore } from '@/store/authStore';

import { agIstegi, ApiHata, hataMesaji } from './hata';
import type { HataDetayi } from './hata';
import { refreshOku, refreshSakla, refreshTemizle } from './jeton';
import { cozumleTenant, tenantTemizle } from './tenant';
import type { components } from './types.gen';
import { yenileyiciKur } from './yenileme';

const API_TABANI = import.meta.env.VITE_API_URL ?? 'http://localhost:8000';
const PREFIX = '/api/v1';

type Jeton = components['schemas']['TokenCevapDTO'];
export type SayfaMeta = { sayfa: number; adet: number; toplam: number };
type Zarf<T> = {
  success: boolean;
  message: string;
  data: T | null;
  meta?: SayfaMeta | null;
  hata_kodu?: string;
  detaylar?: HataDetayi[];
};

export type Yontem = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

function oturumDusur(): void {
  useAuthStore.getState().temizle();
  refreshTemizle();
}

async function hamIstek(
  yontem: Yontem,
  yol: string,
  govde?: unknown,
  kimlikli = true,
  jeton?: string,
  ekBaslik?: Record<string, string>,
): Promise<Response> {
  const headers: Record<string, string> = { Accept: 'application/json', ...ekBaslik };

  const tenant = cozumleTenant();
  if (tenant) headers['X-Tenant'] = tenant;

  if (jeton) {
    // Açık jeton (S23 2FA kurulum ara token'ı): store'daki access'in yerine geçer.
    headers['Authorization'] = `Bearer ${jeton}`;
  } else if (kimlikli) {
    const access = useAuthStore.getState().access;
    if (access) headers['Authorization'] = `Bearer ${access}`;
  }

  let body: BodyInit | undefined;
  if (govde instanceof URLSearchParams) {
    headers['Content-Type'] = 'application/x-www-form-urlencoded';
    body = govde;
  } else if (govde instanceof FormData) {
    // Content-Type ayarlanmaz: tarayıcı multipart sınırını (boundary) kendi ekler.
    body = govde;
  } else if (govde !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(govde);
  }

  return agIstegi(`${API_TABANI}${yol}`, { method: yontem, headers, body });
}

async function zarfOku<T>(cevap: Response): Promise<Zarf<T>> {
  let zarf: Zarf<T> | null;
  try {
    zarf = (await cevap.json()) as Zarf<T>;
  } catch {
    zarf = null;
  }
  if (!cevap.ok || !zarf || zarf.success === false) {
    throw new ApiHata(
      cevap.status,
      hataMesaji(cevap.status, zarf),
      zarf?.hata_kodu,
      zarf?.detaylar,
    );
  }
  return zarf;
}

/** Tek-uçuşlu, sekmeler arası sıralı access yenileme (bkz. api/yenileme.ts). */
export const accessYenile = yenileyiciKur('fabrikaos.yenile', refreshOku, async (refresh) => {
  const cevap = await hamIstek(
    'POST',
    `${PREFIX}/kimlik/yenile`,
    { refresh_token: refresh },
    false,
  );
  const jeton = (await zarfOku<Jeton>(cevap)).data as Jeton;
  useAuthStore.getState().ayarlaAccess(jeton.access_token);
  refreshSakla(jeton.refresh_token);
  return jeton.access_token;
});

/**
 * İsteği gönderir; 401 + kimlikli ise bir kez refresh + tekrar dener. Refresh düşerse
 * oturumu düşürür ve ``ApiHata`` fırlatır. Zarf çözümü çağırana bırakılır.
 */
async function istekCevap(
  yontem: Yontem,
  yol: string,
  govde?: unknown,
  kimlikli = true,
  ekBaslik?: Record<string, string>,
): Promise<Response> {
  let cevap = await hamIstek(yontem, yol, govde, kimlikli, undefined, ekBaslik);

  if (cevap.status === 401 && kimlikli) {
    const yeniAccess = await accessYenile();
    if (yeniAccess) {
      cevap = await hamIstek(yontem, yol, govde, kimlikli, undefined, ekBaslik);
    } else {
      oturumDusur();
      throw new ApiHata(401, i18n.t('ortak.oturum_bitti'));
    }
  }

  return cevap;
}

/**
 * Tiplenmiş API isteği. ``yol`` ``/api/v1`` ile başlamalıdır. Yanıt zarfının ``data``sı çözülür.
 */
export async function istek<T>(
  yontem: Yontem,
  yol: string,
  govde?: unknown,
  kimlikli = true,
  /** Ek başlıklar (ör. Idempotency-Key); 401 sonrası yeniden denemede aynen gider. */
  ekBaslik?: Record<string, string>,
): Promise<T> {
  const cevap = await istekCevap(yontem, yol, govde, kimlikli, ekBaslik);
  const zarf = await zarfOku<T>(cevap);
  return zarf.data as T;
}

/** Tekil istek anahtarı; ``randomUUID`` düz HTTP'de (yerel ağ adresi) tanımsızdır. */
export function yeniAnahtar(): string {
  return crypto.randomUUID
    ? crypto.randomUUID()
    : Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
        b.toString(16).padStart(2, '0'),
      ).join('');
}

const TUM_SAYFA_ADET = 100;

/**
 * Listenin bütün sayfalarını okur (seçim listeleri, panolar, istemcide hesaplanan özetler).
 * Tek sayfa okumak 100'den sonraki kaydı sessizce düşürüyordu: 101. makine seçilemiyor, KPI
 * toplamı 100'de kalıyordu. ``yol`` sayfa parametresi içermez.
 */
export async function istekHepsi<T>(yol: string): Promise<T[]> {
  const sayfa = (n: number) =>
    istekSayfali<T>(`${yol}${yol.includes('?') ? '&' : '?'}sayfa=${n}&adet=${TUM_SAYFA_ADET}`);
  const ilk = await sayfa(1);
  const sonuc = [...ilk.veri];
  const sayfaSayisi = Math.ceil((ilk.meta?.toplam ?? 0) / TUM_SAYFA_ADET);
  const ESZAMANLI = 4;
  for (let n = 2; n <= sayfaSayisi; n += ESZAMANLI) {
    const grup = Array.from({ length: Math.min(ESZAMANLI, sayfaSayisi - n + 1) }, (_, i) => n + i);
    for (const s of await Promise.all(grup.map(sayfa))) sonuc.push(...s.veri);
  }
  return sonuc;
}

const bekleyenAnahtar = new Map<string, string>();

/**
 * Tekrarı zararlı kayıt (stok hareketi, transfer, üretim girişi). Aynı gövde başarıya kadar aynı
 * ``Idempotency-Key`` ile gider: çift tık ya da yanıtı kaybolan istek ikinci kaydı açmaz. Başarıdan
 * sonra bilerek girilen aynı kayıt yeni anahtar alır.
 */
export async function istekTekil<T>(yol: string, govde: unknown): Promise<T> {
  const iz = `${yol} ${JSON.stringify(govde)}`;
  const anahtar = bekleyenAnahtar.get(iz) ?? yeniAnahtar();
  bekleyenAnahtar.set(iz, anahtar);
  const sonuc = await istek<T>('POST', yol, govde, true, { 'Idempotency-Key': anahtar });
  bekleyenAnahtar.delete(iz);
  return sonuc;
}

/**
 * Açık jetonla tek seferlik istek (S23): zorunlu-2FA kurulumunda kullanıcının henüz tam
 * oturumu yoktur; ``kurulum`` işaretli geçici token'la kurulum uçlarına gidilir. Geçici
 * token yenilenemez → 401'de refresh denenmez, hata olduğu gibi yükselir.
 */
export async function istekJetonlu<T>(
  yontem: Yontem,
  yol: string,
  govde: unknown,
  jeton: string,
): Promise<T> {
  const cevap = await hamIstek(yontem, yol, govde, false, jeton);
  const zarf = await zarfOku<T>(cevap);
  return zarf.data as T;
}

/** Sayfalı liste isteği — ``data`` (liste) + ``meta`` (sayfa/adet/toplam) birlikte döner. */
export async function istekSayfali<T>(
  yol: string,
  kimlikli = true,
): Promise<{ veri: T[]; meta: SayfaMeta }> {
  const cevap = await istekCevap('GET', yol, undefined, kimlikli);
  const zarf = await zarfOku<T[]>(cevap);
  return {
    veri: zarf.data ?? [],
    meta: zarf.meta ?? { sayfa: 1, adet: 0, toplam: 0 },
  };
}

/**
 * İkili içerik indirir (DYS belge sürümü). Yanıt standart zarf değil ham dosyadır; ``Blob``
 * ve (varsa) ``Content-Disposition``'dan çözülen dosya adı döner.
 */
export async function istekIndir(yol: string): Promise<{ blob: Blob; dosyaAdi: string | null }> {
  const cevap = await istekCevap('GET', yol);
  if (!cevap.ok) await zarfOku(cevap); // sunucunun gerçek mesajı (404/410/503) yükselir
  const disp = cevap.headers.get('Content-Disposition') ?? '';
  const eslesme = /filename\*=UTF-8''([^;]+)/i.exec(disp);
  const dosyaAdi = eslesme?.[1] ? decodeURIComponent(eslesme[1]) : null;
  return { blob: await cevap.blob(), dosyaAdi };
}

export { ApiHata, oturumDusur, PREFIX, tenantTemizle };

/** Sunucu ayakta mı: kimlik istemeyen `/saglik` ucu, 5 sn sınırla. Hata fırlatmaz. */
export async function sunucuAyaktaMi(): Promise<boolean> {
  try {
    const cevap = await fetch(`${API_TABANI}/saglik`, { signal: AbortSignal.timeout(5000) });
    return cevap.ok;
  } catch {
    return false;
  }
}
