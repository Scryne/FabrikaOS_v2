/**
 * Açık/koyu tema tercihi. Kişi seçmediyse işletim sisteminin teması izlenir; seçtiyse o tarayıcıda
 * hatırlanır. İlk boyamada yanlış tema görünmesin diye aynı kural `public/tema.js`te de çalışır
 * (CSP satır içi betiğe izin vermez).
 */

import { flushSync } from 'react-dom';
import { create } from 'zustand';

import { PALET, type TemaAdi } from './palet';

export const TEMA_ANAHTARI = 'fabrikaos.tema';
const SISTEM_KOYU = '(prefers-color-scheme: dark)';

function kayitli(): TemaAdi | null {
  try {
    const deger = localStorage.getItem(TEMA_ANAHTARI);
    return deger === 'light' || deger === 'dark' ? deger : null;
  } catch {
    return null; // Depolama kapalı (gizli pencere, kurumsal ilke): sistem teması geçerli.
  }
}

const sistem = (): TemaAdi => (window.matchMedia(SISTEM_KOYU).matches ? 'dark' : 'light');

function belgeyeYaz(tema: TemaAdi) {
  document.documentElement.dataset.theme = tema;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', PALET[tema].zemin);
}

type TemaDurum = { tema: TemaAdi; degistir: () => void };

export const useTemaDeposu = create<TemaDurum>((set, get) => ({
  tema: kayitli() ?? sistem(),
  degistir: () => {
    const yeni = get().tema === 'dark' ? 'light' : 'dark';
    try {
      localStorage.setItem(TEMA_ANAHTARI, yeni);
    } catch {
      // Kaydedilemezse tercih yalnız bu sekmede geçerli kalır.
    }
    set({ tema: yeni });
  },
}));

belgeyeYaz(useTemaDeposu.getState().tema);
useTemaDeposu.subscribe((s) => belgeyeYaz(s.tema));

// Seçim yapılmadıysa sistem değişince, başka sekmede değişince burada da değişsin.
window.matchMedia(SISTEM_KOYU).addEventListener('change', () => {
  if (!kayitli()) useTemaDeposu.setState({ tema: sistem() });
});
// Kâğıt hep açık temadır: koyu temada uyarı ve etiket zeminleri siyah basılıyordu. Tarayıcı sayfayı
// olay biter bitmez çizdiği için güncelleme eşzamanlı yapılır; yazdırma bitince tercih geri gelir.
window.matchMedia('print').addEventListener('change', (e) => {
  flushSync(() => useTemaDeposu.setState({ tema: e.matches ? 'light' : (kayitli() ?? sistem()) }));
});
window.addEventListener('storage', (e) => {
  if (e.key === TEMA_ANAHTARI) useTemaDeposu.setState({ tema: kayitli() ?? sistem() });
});
