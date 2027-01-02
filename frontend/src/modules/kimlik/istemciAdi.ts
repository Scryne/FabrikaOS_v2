/**
 * Tarayıcı kimliğinden (User-Agent) okunur ad: "Chrome · Windows". Tanınmayan istemci (betik, API
 * aracı) ham haliyle döner; kullanıcı oturumu tanıyıp tanımadığına buradan karar verir.
 */

const TARAYICILAR: [RegExp, string][] = [
  [/Edg(e|A|iOS)?\//, 'Edge'],
  [/OPR\/|Opera/, 'Opera'],
  [/SamsungBrowser\//, 'Samsung Internet'],
  [/Firefox\/|FxiOS\//, 'Firefox'],
  [/Chrome\/|CriOS\//, 'Chrome'],
  [/Safari\//, 'Safari'],
];
// iPhone/iPad "Mac OS X", Android "Linux" da yazar: özel olan önce.
const SISTEMLER: [RegExp, string][] = [
  [/iPhone/, 'iPhone'],
  [/iPad/, 'iPad'],
  [/Android/, 'Android'],
  [/Windows/, 'Windows'],
  [/Mac OS X|Macintosh/, 'macOS'],
  [/CrOS/, 'ChromeOS'],
  [/Linux/, 'Linux'],
];

export function istemciAdi(ua: string): string {
  const bul = (liste: [RegExp, string][]) => liste.find(([kalip]) => kalip.test(ua))?.[1];
  const tarayici = bul(TARAYICILAR);
  if (!tarayici) return ua;
  return [tarayici, bul(SISTEMLER)].filter(Boolean).join(' · ');
}
