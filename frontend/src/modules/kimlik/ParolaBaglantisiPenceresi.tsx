/**
 * Yöneticinin ürettiği davet/sıfırlama bağlantısı. Yalnız bu pencerede görünür; kişi bağlantıyla
 * parolasını kendisi belirler, yönetici parolayı bilmez.
 */
import { zamanMetni } from '@/i18n/tarih';

import { useTranslation } from 'react-i18next';
import { CopyOutlined } from '@ant-design/icons';
import { Alert, App, Button, Input, Modal, Space, Typography } from 'antd';

import type { Kullanici, ParolaBaglantisi } from './hooks';

export type HazirBaglanti = { kullanici: Kullanici; baglanti: ParolaBaglantisi };

export function ParolaBaglantisiPenceresi({
  hazir,
  kapat,
}: {
  hazir: HazirBaglanti | null;
  kapat: () => void;
}) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const adres = hazir ? window.location.origin + hazir.baglanti.yol : '';

  const kopyala = async () => {
    try {
      await navigator.clipboard.writeText(adres);
      void message.success(t('entegrasyon.kopyalandi'));
    } catch {
      // Güvensiz bağlam (http) ya da izin yok: kişi alanı seçip kendisi kopyalar.
      void message.warning(t('kullanici.baglanti_kopyalanamadi'));
    }
  };

  return (
    <Modal
      open={hazir !== null}
      onCancel={kapat}
      onOk={kapat}
      title={
        hazir?.baglanti.tur === 'davet'
          ? t('kullanici.davet_baslik')
          : t('kullanici.sifirlama_baslik')
      }
      okText={t('ortak.tamam')}
      cancelButtonProps={{ style: { display: 'none' } }}
      mask={{ closable: false }}
      destroyOnHidden
    >
      {hazir && (
        <Space orientation="vertical" size={14} style={{ width: '100%' }}>
          <Typography.Paragraph style={{ marginBottom: 0 }}>
            {t('kullanici.baglanti_aciklama', {
              kisi: hazir.kullanici.ad_soyad || hazir.kullanici.eposta,
              bitis: zamanMetni(hazir.baglanti.bitis),
            })}
          </Typography.Paragraph>
          <Space.Compact style={{ width: '100%' }}>
            <Input
              readOnly
              value={adres}
              aria-label={t('kullanici.baglanti')}
              onFocus={(e) => e.target.select()}
            />
            <Button type="primary" icon={<CopyOutlined />} onClick={() => void kopyala()}>
              {t('entegrasyon.kopyala')}
            </Button>
          </Space.Compact>
          <Alert
            type={hazir.baglanti.eposta_gonderildi ? 'success' : 'info'}
            showIcon
            title={
              hazir.baglanti.eposta_gonderildi
                ? t('kullanici.baglanti_epostalandi', { eposta: hazir.kullanici.eposta })
                : t('kullanici.baglanti_elden')
            }
          />
        </Space>
      )}
    </Modal>
  );
}
