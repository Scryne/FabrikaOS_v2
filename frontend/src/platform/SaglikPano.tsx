/**
 * Platform sağlık panosu: servis sondaları (veritabanı, Redis, nesne deposu), firma sayıları,
 * sürüm ve ortam. 30 sn'de bir yoklanır (hooks.usePlatformSaglik).
 */

import { useTranslation } from 'react-i18next';

import { DetayBekliyor } from '@/components/DetayBekliyor';
import { DurumPim } from '@/components/DurumPim';
import { OzetSerit } from '@/components/OzetSerit';
import { PanelKart } from '@/components/PanelKart';
import { RENKLER } from '@/tema/tema';

import { usePlatformSaglik } from './hooks';
import { PlatformBaslik } from './PlatformBaslik';

function Sonda({ ad, durum, detay }: { ad: string; durum: string; detay?: string | null }) {
  const { t } = useTranslation();
  const saglikli = durum === 'saglikli';
  return (
    <li className="platform-sonda">
      <strong>{ad}</strong>
      <DurumPim
        renk={saglikli ? RENKLER.basari : RENKLER.hata}
        etiket={saglikli ? t('platform.saglikli') : t('platform.hatali')}
      />
      {!saglikli && detay && <span className="platform-sonda-detay">{detay}</span>}
    </li>
  );
}

export function SaglikPano() {
  const { t } = useTranslation();
  const sorgu = usePlatformSaglik();
  const { data } = sorgu;
  const sorunlu = data
    ? [data.veritabani, data.redis, data.nesne_depo].filter((s) => s.durum !== 'saglikli').length
    : 0;

  return (
    <>
      <PlatformBaslik
        baslik={
          !data
            ? t('platform.saglik')
            : sorunlu === 0
              ? t('platform.saglik_iyi')
              : t('platform.saglik_sorunlu', { sayi: sorunlu })
        }
        alt={data && `${t('platform.surum')} ${data.surum} · ${t('platform.ortam')}: ${data.ortam}`}
      />
      <DetayBekliyor sorgu={sorgu} />
      {data && (
        <div style={{ display: 'grid', gap: 20 }}>
          <OzetSerit
            metrikler={[
              {
                anahtar: 'toplam',
                baslik: t('platform.tenant_toplam'),
                deger: String(data.tenant_toplam),
              },
              {
                anahtar: 'aktif',
                baslik: t('platform.tenant_aktif'),
                deger: String(data.tenant_aktif),
              },
              {
                anahtar: 'askida',
                baslik: t('platform.tenant_askida'),
                deger: String(data.tenant_askida),
              },
            ]}
          />
          <PanelKart baslik={t('platform.servisler')}>
            <ul className="platform-sondalar">
              <Sonda ad={t('platform.veritabani')} {...data.veritabani} />
              <Sonda ad="Redis" {...data.redis} />
              <Sonda ad={t('platform.nesne_depo')} {...data.nesne_depo} />
            </ul>
          </PanelKart>
        </div>
      )}
    </>
  );
}
