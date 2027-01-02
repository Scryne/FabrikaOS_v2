/**
 * İş emri board görünümü — genelleştirilmiş ``KanbanPano`` + ``VeriKart`` üstünde ince kabuk.
 * Durum sütunları (akış: açık→atandı→devam→kapandı; iptal gösterilmez), kartlar tek çekimden
 * (useIsEmriPano) istemcide gruplanır. Kart aksiyonları durum makinesine uyar; kart tıkla → detay.
 */

import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ToolOutlined, UserOutlined } from '@ant-design/icons';
import { Empty, Skeleton } from 'antd';

import { KanbanPano, type KanbanKolon } from '@/components/KanbanPano';
import { VeriKart } from '@/components/VeriKart';
import { useMakineSecenekleri } from '@/modules/uretim/hooks';
import { useAuthStore } from '@/store/authStore';
import { RENKLER } from '@/tema/tema';

import { KANBAN_DURUMLARI } from './durum';
import { DurumGecis } from './DurumGecis';
import { type IsEmri, useIsEmriPano, useKullaniciSecenekleri } from './hooks';
import { OncelikRozet } from './rozetler';

/** Kolon başlığı durum rengi (nokta + etiket birlikte anlam taşır). */
const KOLON_RENK: Record<string, string> = {
  acik: RENKLER.metinSoluk,
  atandi: RENKLER.bilgi,
  devam_ediyor: RENKLER.vurgu,
  kapandi: RENKLER.basari,
};

export function IsEmriKanban({ ac }: { ac: (id: number) => void }) {
  const { t } = useTranslation();
  const { data, isPending, isError } = useIsEmriPano();
  const { data: makineler } = useMakineSecenekleri();
  const makineHarita = useMemo(() => new Map((makineler ?? []).map((m) => [m.id, m])), [makineler]);
  // Atanan kişinin adı detay çekmecesindekiyle aynı kaynaktan (``kullanici:oku`` kapılı, tek istek;
  // kart başına istek yok). İzin yoksa kayıt numarası gösterilir.
  const kullaniciOku = useAuthStore((s) => s.izinVar('kullanici:oku'));
  const { data: kullanicilar } = useKullaniciSecenekleri(kullaniciOku);
  const kullaniciHarita = useMemo(
    () => new Map((kullanicilar ?? []).map((k) => [k.id, k])),
    [kullanicilar],
  );

  if (isPending) return <Skeleton active paragraph={{ rows: 8 }} />;
  if (isError) return <Empty description={t('ortak.hata_baslik')} />;

  const kolonlar: KanbanKolon[] = KANBAN_DURUMLARI.map((d) => ({
    anahtar: d,
    baslik: t(`isemri.durum_${d}`),
    renk: KOLON_RENK[d] ?? RENKLER.metinSoluk,
  }));

  return (
    <KanbanPano<IsEmri>
      kolonlar={kolonlar}
      ogeler={data ?? []}
      kolonAnahtar={(e) => e.durum}
      kartAnahtar={(e) => e.id}
      bosMetin={t('tablo.bos')}
      kartCiz={(e) => (
        <VeriKart
          ustSol={e.kod}
          ustSag={<OncelikRozet oncelik={e.oncelik} />}
          baslik={e.baslik}
          meta={
            <>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <ToolOutlined /> {makineHarita.get(e.makine_id)?.kod ?? `#${e.makine_id}`}
              </span>
              {e.atanan_kullanici_id != null && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <UserOutlined />{' '}
                  {kullaniciHarita.get(e.atanan_kullanici_id)?.ad_soyad ||
                    `#${e.atanan_kullanici_id}`}
                </span>
              )}
            </>
          }
          alt={<DurumGecis isEmri={e} />}
          onClick={() => ac(e.id)}
        />
      )}
    />
  );
}
