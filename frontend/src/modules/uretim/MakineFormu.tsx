/**
 * Makine ekleme ve düzenleme formu (modal). OEE hedefi yüzde girilir, API'ye 0–1 oran olarak
 * gider. Konum harita görünümünde kullanılır; enlem ve boylam birlikte girilir. Kod değişmez:
 * saha verisi ve etiketler makineyi koduyla tanır.
 */

import { useTranslation } from 'react-i18next';
import { Form, Input, InputNumber, Modal } from 'antd';

import { baslat } from '@/components/baslat';
import { useAcilistaDoldur } from '@/components/useAcilistaDoldur';

import { type Makine, useMakineGuncelle, useMakineOlustur } from './hooks';

type Alanlar = {
  kod: string;
  ad: string;
  oee_hedefi_yuzde?: number | null;
  enlem?: number | null;
  boylam?: number | null;
};

export function MakineFormu({
  acik,
  kapat,
  duzenlenen,
}: {
  acik: boolean;
  kapat: () => void;
  /** Verilirse düzenleme. */
  duzenlenen?: Makine;
}) {
  const { t } = useTranslation();
  const [form] = Form.useForm<Alanlar>();
  const olustur = useMakineOlustur();
  const guncelle = useMakineGuncelle();

  useAcilistaDoldur(acik ? (duzenlenen?.id ?? 'yeni') : null, () => {
    if (duzenlenen)
      form.setFieldsValue({
        kod: duzenlenen.kod,
        ad: duzenlenen.ad,
        oee_hedefi_yuzde:
          duzenlenen.oee_hedefi != null ? Math.round(duzenlenen.oee_hedefi * 1000) / 10 : null,
        enlem: duzenlenen.enlem,
        boylam: duzenlenen.boylam,
      });
    else form.resetFields();
  });

  const gonder = async () => {
    const v = await form.validateFields();
    const govde = {
      ad: v.ad.trim(),
      oee_hedefi: v.oee_hedefi_yuzde != null ? v.oee_hedefi_yuzde / 100 : null,
      enlem: v.enlem ?? null,
      boylam: v.boylam ?? null,
    };
    if (duzenlenen) await guncelle.mutateAsync({ id: duzenlenen.id, govde });
    else await olustur.mutateAsync({ kod: v.kod.trim(), ...govde });
    kapat();
  };

  /** Biri doluyken öteki boş kalamaz; yoksa makine haritada görünmez ve nedeni anlaşılmaz. */
  const konumCifti = (diger: 'enlem' | 'boylam') => ({
    validator: (_: unknown, v?: number | null) =>
      v == null && form.getFieldValue(diger) != null
        ? Promise.reject(new Error(t('uretim.konum_eksik')))
        : Promise.resolve(),
  });

  return (
    <Modal
      open={acik}
      title={duzenlenen ? t('uretim.makine_duzenle') : t('uretim.makine_ekle')}
      okText={t('ortak.kaydet')}
      cancelText={t('ortak.iptal')}
      confirmLoading={olustur.isPending || guncelle.isPending}
      onOk={() => baslat(gonder())}
      onCancel={kapat}
      destroyOnHidden
      mask={{ closable: false }}
    >
      <Form form={form} layout="vertical" requiredMark="optional">
        <Form.Item
          name="kod"
          label={t('uretim.kod')}
          rules={[{ required: true, whitespace: true, message: t('uretim.kod_gerekli') }]}
        >
          <Input
            placeholder="MAK-A1"
            maxLength={50}
            disabled={!!duzenlenen}
            autoFocus={!duzenlenen}
          />
        </Form.Item>
        <Form.Item
          name="ad"
          label={t('uretim.ad')}
          rules={[{ required: true, whitespace: true, message: t('uretim.ad_gerekli') }]}
        >
          <Input placeholder={t('uretim.ad_ipucu')} maxLength={200} />
        </Form.Item>
        <Form.Item name="oee_hedefi_yuzde" label={t('uretim.oee_hedefi')}>
          <InputNumber min={0} max={100} style={{ width: '100%' }} suffix="%" placeholder="85" />
        </Form.Item>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: 12 }}>
          <Form.Item
            name="enlem"
            label={t('uretim.enlem')}
            dependencies={['boylam']}
            rules={[konumCifti('boylam')]}
          >
            <InputNumber min={-90} max={90} style={{ width: '100%' }} placeholder="40.7654" />
          </Form.Item>
          <Form.Item
            name="boylam"
            label={t('uretim.boylam')}
            dependencies={['enlem']}
            rules={[konumCifti('enlem')]}
          >
            <InputNumber min={-180} max={180} style={{ width: '100%' }} placeholder="29.9408" />
          </Form.Item>
        </div>
        <p className="varlik-alt" style={{ margin: 0 }}>
          {t('uretim.konum_ipucu')}
        </p>
      </Form>
    </Modal>
  );
}
