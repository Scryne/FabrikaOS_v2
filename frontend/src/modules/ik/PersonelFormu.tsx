/**
 * Personel oluşturma ve düzenleme formu (modal). KVKK: TC kimlik girişi opsiyoneldir; yanıtlarda
 * maskeli döner, bu yüzden düzenlemede alan boş açılır ve boş bırakılırsa kayıtlı numara kalır. Sicil no tekildir (mükerrer → sunucu 409).
 */

import { useTranslation } from 'react-i18next';
import { DatePicker, Form, Input, InputNumber, Modal, Switch } from 'antd';
import dayjs from 'dayjs';

import { baslat } from '@/components/baslat';
import { useAcilistaDoldur } from '@/components/useAcilistaDoldur';

import { type Personel, usePersonelGuncelle, usePersonelOlustur } from './hooks';

export function PersonelFormu({
  acik,
  kapat,
  duzenlenen,
}: {
  acik: boolean;
  kapat: () => void;
  /** Verilirse düzenleme (sicil no değişmez). */
  duzenlenen?: Personel;
}) {
  const { t } = useTranslation();
  const [form] = Form.useForm();
  const olustur = usePersonelOlustur();
  const guncelle = usePersonelGuncelle();

  useAcilistaDoldur(acik ? (duzenlenen?.id ?? 'yeni') : null, () => {
    form.resetFields();
    if (duzenlenen)
      form.setFieldsValue({
        ...duzenlenen,
        tc_kimlik_no: undefined,
        dogum_tarihi: duzenlenen.dogum_tarihi ? dayjs(duzenlenen.dogum_tarihi) : null,
        ise_giris_tarihi: duzenlenen.ise_giris_tarihi ? dayjs(duzenlenen.ise_giris_tarihi) : null,
      });
  });

  const gonder = async () => {
    const v = await form.validateFields();
    const govde = {
      ...v,
      dogum_tarihi: v.dogum_tarihi ? v.dogum_tarihi.format('YYYY-MM-DD') : null,
      ise_giris_tarihi: v.ise_giris_tarihi ? v.ise_giris_tarihi.format('YYYY-MM-DD') : null,
    };
    if (duzenlenen) {
      delete govde.sicil_no;
      if (!govde.tc_kimlik_no) delete govde.tc_kimlik_no;
      await guncelle.mutateAsync({ id: duzenlenen.id, govde });
    } else {
      await olustur.mutateAsync(govde);
    }
    kapat();
  };

  return (
    <Modal
      open={acik}
      onCancel={kapat}
      onOk={() => baslat(gonder())}
      title={duzenlenen ? t('ik.personel_duzenle') : t('ik.personel_yeni')}
      okText={t('ortak.kaydet')}
      cancelText={t('ortak.iptal')}
      confirmLoading={olustur.isPending || guncelle.isPending}
      destroyOnHidden
      mask={{ closable: false }}
    >
      <Form
        form={form}
        layout="vertical"
        requiredMark="optional"
        initialValues={{ yillik_izin_hakki: 14 }}
      >
        <Form.Item name="sicil_no" label={t('ik.sicil_no')} rules={[{ required: true }]}>
          <Input maxLength={50} disabled={!!duzenlenen} />
        </Form.Item>
        <Form.Item name="ad" label={t('ik.ad')} rules={[{ required: true }]}>
          <Input maxLength={100} />
        </Form.Item>
        <Form.Item name="soyad" label={t('ik.soyad')} rules={[{ required: true }]}>
          <Input maxLength={100} />
        </Form.Item>
        <Form.Item
          name="tc_kimlik_no"
          label={t('ik.tc_kimlik_no')}
          extra={duzenlenen ? t('ik.tc_degismez') : t('ik.tc_kvkk')}
        >
          <Input maxLength={11} />
        </Form.Item>
        <Form.Item name="departman" label={t('ik.departman')}>
          <Input maxLength={100} />
        </Form.Item>
        <Form.Item name="unvan" label={t('ik.unvan')}>
          <Input maxLength={100} />
        </Form.Item>
        <Form.Item name="telefon" label={t('ik.telefon')}>
          <Input maxLength={30} />
        </Form.Item>
        <Form.Item name="eposta" label={t('ik.eposta')}>
          <Input maxLength={255} />
        </Form.Item>
        <Form.Item name="dogum_tarihi" label={t('ik.dogum_tarihi')}>
          <DatePicker format="DD.MM.YYYY" style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item name="ise_giris_tarihi" label={t('ik.ise_giris_tarihi')}>
          <DatePicker format="DD.MM.YYYY" style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item name="yillik_izin_hakki" label={t('ik.yillik_izin_hakki')}>
          <InputNumber min={0} style={{ width: '100%' }} />
        </Form.Item>
        {duzenlenen && (
          <Form.Item name="aktif" label={t('ik.aktif')} valuePropName="checked" required>
            <Switch />
          </Form.Item>
        )}
      </Form>
    </Modal>
  );
}
