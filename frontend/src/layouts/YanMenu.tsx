/**
 * Yan menü: genel sayfalar üstte açık durur, ötekiler katlanır bölümlerdedir. Seçili sayfanın
 * bölümü kendiliğinden açıktır; kişinin açıp kapattığı bölümler tarayıcıda hatırlanır. Geniş
 * ekranda sabit sütunda, dar ekranda çekmecede aynı bileşen çizilir.
 */

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { DownOutlined } from '@ant-design/icons';

import type { MenuOgesi } from '@/layouts/menu';
import { useOnayKutusu } from '@/modules/deneyim/hooks';
import { MENU_IKONLARI } from '@/tema/modulKimlik';

const GENEL = 'menu.bolum_genel';
const ANAHTAR = 'fabrikaos.menu';
type Secimler = Record<string, boolean>;

function oku(): Secimler {
  try {
    return JSON.parse(localStorage.getItem(ANAHTAR) ?? '{}') as Secimler;
  } catch {
    return {}; // Kayıt bozuk ya da depolama kapalı: varsayılan açılışla başla.
  }
}

export function YanMenu({
  ogeler,
  seciliYol,
  gidildi,
  alt,
}: {
  ogeler: MenuOgesi[];
  seciliYol: string;
  /** Çekmecede sayfa seçilince çağrılır. */
  gidildi?: () => void;
  /** Menünün altında sabit duran alan (hesap). */
  alt?: ReactNode;
}) {
  const { t } = useTranslation();
  const { data: onay } = useOnayKutusu();
  const bekleyen = onay?.kalemler.length ?? 0;
  const kapRef = useRef<HTMLElement>(null);
  const [secimler, setSecimler] = useState<Secimler>(oku);

  const bolumler = useMemo(
    () => [...new Set(ogeler.map((o) => o.bolum))].filter((b) => b !== GENEL),
    [ogeler],
  );
  const seciliBolum = ogeler.find((o) => o.yol === seciliYol)?.bolum;
  const acikMi = (bolum: string) =>
    secimler[bolum] ?? (bolum === seciliBolum || bolum === bolumler[0]);

  const degistir = (bolum: string) => {
    const yeni = { ...secimler, [bolum]: !acikMi(bolum) };
    setSecimler(yeni);
    try {
      localStorage.setItem(ANAHTAR, JSON.stringify(yeni));
    } catch {
      // Kaydedilemezse seçim bu oturumda geçerli kalır.
    }
  };

  // Sayfa değişince seçili öğe menünün görünen kısmında kalsın.
  useEffect(() => {
    const kap = kapRef.current;
    const oge = kap?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!kap || !oge) return;
    // scrollIntoView sayfayı da kaydırabilir; yalnız menü kaydırılır.
    const fark = oge.getBoundingClientRect().top - kap.getBoundingClientRect().top;
    kap.scrollTop += fark - (kap.clientHeight - oge.offsetHeight) / 2;
  }, [seciliYol]);

  const baglanti = (o: MenuOgesi) => (
    <Link
      key={o.yol}
      to={o.yol}
      className="yan-oge"
      aria-current={o.yol === seciliYol ? 'page' : undefined}
      onClick={gidildi}
    >
      <span className="yan-ikon" aria-hidden="true">
        {MENU_IKONLARI[o.anahtar]}
      </span>
      <span>{t(o.etiketAnahtari)}</span>
      {o.anahtar === 'onaylarim' && bekleyen > 0 && <em>{bekleyen}</em>}
    </Link>
  );

  return (
    <>
      <nav className="yan-kaydir" aria-label={t('ortak.menu')} ref={kapRef}>
        {ogeler.filter((o) => o.bolum === GENEL).map(baglanti)}
        {bolumler.map((bolum) => {
          const acik = acikMi(bolum);
          const kimlik = `yan-${bolum.replace(/\W/g, '-')}`;
          return (
            <div key={bolum} className={bolum === seciliBolum ? 'yan-bolum secili' : 'yan-bolum'}>
              <button
                type="button"
                className="yan-bolum-baslik"
                aria-expanded={acik}
                aria-controls={kimlik}
                onClick={() => degistir(bolum)}
              >
                {t(bolum)}
                <DownOutlined aria-hidden="true" />
              </button>
              <div id={kimlik} hidden={!acik}>
                {ogeler.filter((o) => o.bolum === bolum).map(baglanti)}
              </div>
            </div>
          );
        })}
      </nav>
      {alt}
    </>
  );
}
