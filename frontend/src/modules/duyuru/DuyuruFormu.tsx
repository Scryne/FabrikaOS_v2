/** Duyuru oluşturma ve düzenleme formu (modal). Önem beyaz-listeden. */

import { useTranslation } from 'react-i18next';
import { DatePicker, Form, Input, Modal, Select } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';

import { baslat } from '@/components/baslat';
import { useAcilistaDoldur } from '@/components/useAcilistaDoldur';

import { type Duyuru, useDuyuruGuncelle, useDuyuruOlustur } from './hooks';

const ONEMLER = ['bilgi', 'uyari', 'kritik'];

type Alanlar = {
  baslik: string;
  onem: string;
  hedef_departman?: string;
  bitis_tarihi?: Dayjs | null;
  icerik?: string;
};

export function DuyuruFormu({
  acik,
  kapat,
  duzenlenen,
}: {
  acik: boolean;
  kapat: () => void;
  /** Verilirse düzenleme. */
  duzenlenen?: Duyuru;
}) {
  const { t } = useTranslation();
  const [form] = Form.useForm<Alanlar>();
  const olustur = useDuyuruOlustur();
  const guncelle = useDuyuruGuncelle();

  useAcilistaDoldur(acik ? (duzenlenen?.id ?? 'yeni') : null, () => {
    form.resetFields();
    if (duzenlenen)
      form.setFieldsValue({
        baslik: duzenlenen.baslik,
        onem: duzenlenen.onem,
        hedef_departman: duzenlenen.hedef_departman,
        icerik: duzenlenen.icerik,
        bitis_tarihi: duzenlenen.bitis_tarihi ? dayjs(duzenlenen.bitis_tarihi) : null,
      });
  });

  const gonder = async () => {
    const v = await form.validateFields();
    const govde = {
      baslik: v.baslik.trim(),
      onem: v.onem,
      hedef_departman: v.hedef_departman ?? '',
      icerik: v.icerik ?? '',
      bitis_tarihi: v.bitis_tarihi?.toISOString() ?? null,
    };
    if (duzenlenen) await guncelle.mutateAsync({ id: duzenlenen.id, govde });
    else await olustur.mutateAsync(govde);
    kapat();
  };

  return (
    <Modal
      open={acik}
      onCancel={kapat}
      onOk={() => baslat(gonder())}
      title={duzenlenen ? t('duyuru.duzenle') : t('duyuru.yeni')}
      okText={t('ortak.kaydet')}
      cancelText={t('ortak.iptal')}
      confirmLoading={olustur.isPending || guncelle.isPending}
      destroyOnHidden
      mask={{ closable: false }}
    >
      <Form form={form} layout="vertical" requiredMark="optional" initialValues={{ onem: 'bilgi' }}>
        <Form.Item
          name="baslik"
          label={t('duyuru.baslik')}
          rules={[{ required: true, whitespace: true }]}
        >
          <Input maxLength={200} />
        </Form.Item>
        <Form.Item name="onem" label={t('duyuru.onem')} rules={[{ required: true }]}>
          <Select options={ONEMLER.map((x) => ({ value: x, label: t(`duyuru.onem_${x}`) }))} />
        </Form.Item>
        <Form.Item name="hedef_departman" label={t('duyuru.hedef_departman')}>
          <Input maxLength={100} />
        </Form.Item>
        <Form.Item
          name="bitis_tarihi"
          label={t('duyuru.bitis_tarihi')}
          extra={t('duyuru.bitis_ipucu')}
        >
          <DatePicker
            showTime={{ format: 'HH:mm' }}
            format="DD.MM.YYYY HH:mm"
            style={{ width: '100%' }}
          />
        </Form.Item>
        <Form.Item name="icerik" label={t('duyuru.icerik')}>
          <Input.TextArea rows={4} maxLength={5000} />
        </Form.Item>
      </Form>
    </Modal>
  );
}
