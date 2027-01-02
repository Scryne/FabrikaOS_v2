/**
 * Panonun üst kısmı: canlı satırı, role göre başlık cümlesi, dört ana sayı ve karar listesi.
 * Her sorgu yalnız kullanıcının yetkisi olan modül için istenir.
 */

import { useMemo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import dayjs from 'dayjs';

import { iyelikli } from '@/i18n/ek';
import { sayiMetni, yuzdeMetni } from '@/i18n/sayi';
import { useModulAcik } from '@/modules/abonelik/hooks';
import { useTrend } from '@/modules/analitik/hooks';
import { useBakimOzet } from '@/modules/bakim/hooks';
import { useOnayKutusu } from '@/modules/deneyim/hooks';
import { paraBicim, useFinansOzet } from '@/modules/finans/hooks';
import { useIkizDurum } from '@/modules/ikiz/hooks';
import { useGercekZaman } from '@/modules/ortak/gercekZamanBaglam';
import { useCizelge } from '@/modules/planlama/hooks';
import { sureMetni } from '@/modules/planlama/zamanCizelgesi';
import { useStokOzet } from '@/modules/stok/hooks';
import { useAuthStore } from '@/store/authStore';

import { kararListesi } from './kararlar';
import { baslikParcalari } from './makineOzeti';
import { OEE_HEDEFI } from './widgets/uretimWidgetlari';
import { WidgetKabuk } from './widgets/ortak';

/** Panonun üst verisi; başlık, ana sayılar ve karar listesi aynı sorguları paylaşır. */
export function usePanoVerisi() {
  const izinler = useAuthStore((s) => s.izinler);
  const modulAcik = useModulAcik();
  const acik = (izin: string, modul: string) => izinler.has(izin) && modulAcik(modul);
  const bugun = dayjs().format('YYYY-MM-DD');
  const ikiz = useIkizDurum(24, undefined, acik('uretim:oku', 'uretim'));
  const cizelge = useCizelge({ baslangic: bugun, gun: 3 }, acik('planlama:oku', 'planlama'));
  const stok = useStokOzet(acik('stok:oku', 'stok'));
  const finans = useFinansOzet(acik('finans:oku', 'finans'));
  const bakim = useBakimOzet(acik('bakim:oku', 'bakim'));
  const trend = useTrend(15, acik('analitik:oku', 'analitik'));
  const onay = useOnayKutusu();
  const sorgular = [ikiz, cizelge, stok, finans, bakim, onay];
  return {
    ikiz: ikiz.data,
    cizelge: cizelge.data,
    stok: stok.data,
    finans: finans.data,
    bakim: bakim.data,
    trend: trend.data,
    onay: onay.data,
    yukleniyor: sorgular.some((s) => s.isLoading),
    hata: sorgular.some((s) => s.isError && s.data === undefined),
  };
}
type PanoVerisi = ReturnType<typeof usePanoVerisi>;

export function PanoBasligi({
  veri,
  kullaniciAdi,
  personaAnahtari,
}: {
  veri: PanoVerisi;
  kullaniciAdi: string;
  personaAnahtari: string;
}) {
  const { t, i18n } = useTranslation();
  const { bagli } = useGercekZaman();
  const makineVar = veri.ikiz && veri.ikiz.dugumler.length + veri.ikiz.yerlesmemis.length > 0;

  let baslik: ReactNode = t('pano.hosgeldin', { ad: kullaniciAdi });
  if (veri.ikiz && makineVar) {
    baslik = baslikParcalari(veri.ikiz).map((p, i) => (
      <span key={p.anahtar}>
        {i > 0 && ', '}
        {p.sorun ? <em>{t(p.anahtar, p.degerler)}</em> : t(p.anahtar, p.degerler)}
      </span>
    ));
  } else if (veri.stok && veri.stok.kritik_alti > 0) {
    baslik = (
      <>
        {t('pano.baslik_stok', {
          toplam: veri.stok.toplam_malzeme,
          adet: iyelikli(veri.stok.kritik_alti),
        })}{' '}
        <em>{t('pano.baslik_stok_sorun')}</em>
      </>
    );
  } else if (veri.finans && veri.finans.vadesi_gecen_alacak > 0) {
    baslik = (
      <>
        {t('pano.baslik_finans', { tutar: paraBicim(veri.finans.vadesi_gecen_alacak) })}{' '}
        <em>{t('pano.baslik_finans_sorun')}</em>
      </>
    );
  }

  const tarih = new Intl.DateTimeFormat(i18n.language === 'en' ? 'en-US' : 'tr-TR', {
    dateStyle: 'full',
  }).format(new Date());
  return (
    <header className="pano-baslik">
      <p>
        {tarih} · {t(personaAnahtari)}
        {!bagli && <span className="sorun">{t('pano.cevrimdisi')}</span>}
      </p>
      <h1>{baslik}</h1>
    </header>
  );
}

/** Ana sayının yanındaki küçük grafikte gösterilen gün. */
const MINI_GUN = 10;

function MiniCubuklar({ degerler }: { degerler: number[] }) {
  const enAz = Math.min(...degerler);
  const aralik = Math.max(...degerler) - enAz || 1;
  return (
    <div className="mini-cubuklar" aria-hidden="true">
      {degerler.map((d, i) => (
        <i key={i} style={{ height: `${25 + (75 * (d - enAz)) / aralik}%` }} />
      ))}
    </div>
  );
}

function AnaSayi({
  ad,
  deger,
  birim,
  alt,
  sorun,
  yol,
  children,
}: {
  ad: string;
  deger: string;
  birim?: string;
  alt: string;
  sorun?: boolean;
  yol: string;
  children?: ReactNode;
}) {
  return (
    <Link to={yol} className="ana-sayi">
      <span>{ad}</span>
      <strong>
        {deger}
        {birim && <small>{birim}</small>}
      </strong>
      {children}
      <p className={sorun ? 'sorun' : undefined}>{alt}</p>
    </Link>
  );
}

/** Geciken iş şeridinde tek tek çizilen en çok iş. */
const EN_COK_IS = 30;

export function AnaSayilar({ veri }: { veri: PanoVerisi }) {
  const { t } = useTranslation();
  const { ikiz, cizelge, finans, trend } = veri;
  const bugun = dayjs().format('YYYY-MM-DD');
  // Bugün henüz bitmedi: karşılaştırma tamamlanmış günlerle yapılır.
  const gunler = (trend ?? []).filter((g) => g.gun.slice(0, 10) < bugun);
  const son = gunler.at(-1);
  const gunAdi = son
    ? son.gun.slice(0, 10) === dayjs().subtract(1, 'day').format('YYYY-MM-DD')
      ? t('pano.dun')
      : dayjs(son.gun).format('DD.MM')
    : t('pano.son_24');
  const oee = son ? son.oee : ikiz?.ozet.oee;
  const adet = son ? son.toplam_adet : ikiz?.ozet.toplam_adet;
  const fire = son ? son.fire_orani : ikiz?.ozet.fire_orani;
  const sayilar: ReactNode[] = [];

  if (ikiz) {
    const fark = oee == null ? null : (oee - OEE_HEDEFI) * 100;
    sayilar.push(
      <AnaSayi
        key="oee"
        ad={t('pano.kpi_oee_gun', { gun: gunAdi })}
        deger={oee == null ? '—' : yuzdeMetni(oee * 100, 1)}
        alt={
          fark == null
            ? t('pano.uretim_yok')
            : t(fark < 0 ? 'pano.hedef_alti' : 'pano.hedef_ustu', {
                puan: sayiMetni(Math.abs(fark), 1),
              })
        }
        sorun={fark != null && fark < 0}
        yol="/uretim-verileri"
      >
        {gunler.length > 1 && <MiniCubuklar degerler={gunler.slice(-MINI_GUN).map((g) => g.oee)} />}
      </AnaSayi>,
      <AnaSayi
        key="adet"
        ad={t('pano.kpi_uretim_gun', { gun: gunAdi })}
        deger={sayiMetni(adet)}
        birim={t('pano.birim_adet')}
        alt={t('pano.fire', { oran: yuzdeMetni((fire ?? 0) * 100, 1) })}
        yol="/uretim-verileri"
      >
        {gunler.length > 1 && (
          <MiniCubuklar degerler={gunler.slice(-MINI_GUN).map((g) => g.toplam_adet)} />
        )}
      </AnaSayi>,
    );
  }
  if (cizelge) {
    const { is_sayisi, geciken } = cizelge.ozet;
    const enCok = Math.max(
      0,
      ...cizelge.makineler.flatMap((m) => m.isler.map((i) => i.gecikme_dk)),
    );
    sayilar.push(
      <AnaSayi
        key="geciken"
        ad={t('pano.kpi_geciken')}
        deger={String(geciken)}
        birim={`/ ${is_sayisi}`}
        alt={
          geciken > 0
            ? t('pano.en_cok_gecikme', { sure: sureMetni(enCok) })
            : t('pano.hepsi_zamaninda')
        }
        yol="/uretim-plani"
      >
        <div className="is-seridi" aria-hidden="true">
          {Array.from({ length: Math.min(is_sayisi, EN_COK_IS) }, (_, i) => (
            <i key={i} className={i < geciken ? 'sorun' : undefined} />
          ))}
        </div>
      </AnaSayi>,
    );
  }
  if (finans) {
    const { acik_alacak: toplam, vadesi_gecen_alacak: gecen } = finans;
    sayilar.push(
      <AnaSayi
        key="alacak"
        ad={t('pano.kpi_alacak')}
        deger={sayiMetni(toplam, 0)}
        birim="₺"
        alt={
          gecen > 0
            ? t('pano.vadesi_gecen', { tutar: `${sayiMetni(gecen, 0)} ₺` })
            : t('pano.finans_gecen_yok')
        }
        yol="/cari-hesaplar"
      >
        <div className="oran-seridi" aria-hidden="true">
          <i style={{ width: `${toplam > 0 ? ((toplam - gecen) / toplam) * 100 : 0}%` }} />
        </div>
      </AnaSayi>,
    );
  }
  if (sayilar.length === 0) return null;
  return (
    <div className="ana-sayilar" data-adet={sayilar.length}>
      {sayilar}
    </div>
  );
}

const EN_COK_KARAR = 8;

export function KararPaneli({ veri }: { veri: PanoVerisi }) {
  const { t } = useTranslation();
  const kararlar = useMemo(() => kararListesi(veri), [veri]);
  return (
    <WidgetKabuk
      ikonAnahtar="kritik-stok"
      baslikAnahtari="pano.kararlar"
      ozet={t('pano.kararlar_alt')}
      yukleniyor={veri.yukleniyor && kararlar.length === 0}
      bos={kararlar.length === 0 && !veri.hata}
      bosMetin={t('pano.karar_yok')}
      sag={
        kararlar.length > 0 ? (
          <span className={kararlar.some((k) => k.onem === 'sorun') ? 'say sorun' : 'say'}>
            {kararlar.length}
          </span>
        ) : undefined
      }
    >
      {kararlar.length > 0 && (
        <ul className="karar-listesi">
          {kararlar.slice(0, EN_COK_KARAR).map((k) => {
            const degerler = {
              ...k.degerler,
              tutar: k.tutar ? paraBicim(k.tutar.deger, k.tutar.birim) : '',
              sure: k.gecikmeDk ? sureMetni(k.gecikmeDk) : '',
            };
            return (
              <li key={k.anahtar}>
                <i className={k.onem} aria-hidden="true" />
                <div>
                  <b>{t(`pano.karar_${k.tur}`, degerler)}</b>
                  <span>{t(`pano.karar_${k.tur}_alt`, degerler)}</span>
                </div>
                <Link
                  to={k.yol}
                  aria-label={`${t(`pano.karar_${k.tur}_git`)}: ${t(`pano.karar_${k.tur}`, degerler)}`}
                >
                  {t(`pano.karar_${k.tur}_git`)}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </WidgetKabuk>
  );
}
