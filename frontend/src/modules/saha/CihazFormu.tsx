/** Saha cihazı ekleme formu (modal). Kod, cihazın ölçüm gönderirken kullandığı kimliktir. */

import { useTranslation } from 'react-i18next';
import { Form, Input, Modal, Select } from 'antd';

import { baslat } from '@/components/baslat';
import { type CihazOlustur, useCihazOlustur } from './hooks';

const PROTOKOLLER = ['opcua', 'modbus', 'simulasyon'];

export function CihazFormu({ acik, kapat }: { acik: boolean; kapat: () => void }) {
  const { t } = useTranslation();
  const [form] = Form.useForm<CihazOlustur>();
  const olustur = useCihazOlustur();

  const gonder = async () => {
    const v = await form.validateFields();
    await olustur.mutateAsync({ ...v, kod: v.kod.trim(), ad: v.ad.trim() });
    kapat();
  };

  return (
    <Modal
      open={acik}
      title={t('saha.cihaz_ekle')}
      okText={t('ortak.kaydet')}
      cancelText={t('ortak.iptal')}
      confirmLoading={olustur.isPending}
      onOk={() => baslat(gonder())}
      onCancel={kapat}
      afterClose={() => form.resetFields()}
      destroyOnHidden
      mask={{ closable: false }}
    >
      <Form
        form={form}
        layout="vertical"
        requiredMark="optional"
        initialValues={{ protokol: 'opcua' }}
      >
        <Form.Item
          name="kod"
          label={t('saha.kod')}
          extra={t('saha.kod_ipucu')}
          rules={[{ required: true, whitespace: true, message: t('uretim.kod_gerekli') }]}
        >
          <Input maxLength={50} placeholder="GW-01" autoFocus />
        </Form.Item>
        <Form.Item
          name="ad"
          label={t('saha.ad')}
          rules={[{ required: true, whitespace: true, message: t('uretim.ad_gerekli') }]}
        >
          <Input maxLength={200} />
        </Form.Item>
        <Form.Item name="protokol" label={t('saha.protokol')} rules={[{ required: true }]}>
          <Select
            options={PROTOKOLLER.map((p) => ({ value: p, label: t(`saha.protokol_${p}`) }))}
          />
        </Form.Item>
      </Form>
    </Modal>
  );
}
