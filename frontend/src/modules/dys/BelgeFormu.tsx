/** Belge (üstveri) oluşturma ve düzenleme formu (modal). İçerik ayrıca sürüm olarak yüklenir. */

import { useTranslation } from 'react-i18next';
import { Form, Input, Modal, Switch } from 'antd';

import { baslat } from '@/components/baslat';
import { useAcilistaDoldur } from '@/components/useAcilistaDoldur';

import { type Belge, useBelgeGuncelle, useBelgeOlustur } from './hooks';

type Alanlar = { ad: string; kategori?: string; aciklama?: string; aktif?: boolean };

export function BelgeFormu({
  acik,
  kapat,
  duzenlenen,
}: {
  acik: boolean;
  kapat: () => void;
  /** Verilirse düzenleme. */
  duzenlenen?: Belge;
}) {
  const { t } = useTranslation();
  const [form] = Form.useForm<Alanlar>();
  const olustur = useBelgeOlustur();
  const guncelle = useBelgeGuncelle();

  useAcilistaDoldur(acik ? (duzenlenen?.id ?? 'yeni') : null, () => {
    form.resetFields();
    if (duzenlenen)
      form.setFieldsValue({
        ad: duzenlenen.ad,
        kategori: duzenlenen.kategori,
        aciklama: duzenlenen.aciklama,
        aktif: duzenlenen.aktif,
      });
  });

  const gonder = async () => {
    const v = await form.validateFields();
    const govde = { ad: v.ad.trim(), kategori: v.kategori ?? '', aciklama: v.aciklama ?? '' };
    if (duzenlenen)
      await guncelle.mutateAsync({ id: duzenlenen.id, govde: { ...govde, aktif: v.aktif } });
    else await olustur.mutateAsync(govde);
    kapat();
  };

  return (
    <Modal
      open={acik}
      onCancel={kapat}
      onOk={() => baslat(gonder())}
      title={duzenlenen ? t('dys.belge_duzenle') : t('dys.yeni_belge')}
      okText={t('ortak.kaydet')}
      cancelText={t('ortak.iptal')}
      confirmLoading={olustur.isPending || guncelle.isPending}
      destroyOnHidden
      mask={{ closable: false }}
    >
      <Form form={form} layout="vertical" requiredMark="optional">
        <Form.Item name="ad" label={t('dys.ad')} rules={[{ required: true, whitespace: true }]}>
          <Input maxLength={200} />
        </Form.Item>
        <Form.Item name="kategori" label={t('dys.kategori')}>
          <Input maxLength={100} />
        </Form.Item>
        <Form.Item name="aciklama" label={t('dys.aciklama')}>
          <Input.TextArea rows={2} maxLength={1000} />
        </Form.Item>
        {duzenlenen && (
          <Form.Item
            name="aktif"
            label={t('dys.yururlukte')}
            valuePropName="checked"
            extra={t('dys.yururlukte_ipucu')}
            required
          >
            <Switch />
          </Form.Item>
        )}
      </Form>
    </Modal>
  );
}
