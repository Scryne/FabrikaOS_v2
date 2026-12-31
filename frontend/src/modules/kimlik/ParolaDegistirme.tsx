/**
 * Parola değiştirme formu (Güvenlik ekranı) — mevcut parola + yeni parola iki kez. Sunucu tenant'ın
 * parola politikasını uygular; başarıda bu cihaz açık kalır, diğer oturumlar kapanır.
 */

import { useTranslation } from 'react-i18next';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { App, Button, Form, Input } from 'antd';

import { ApiHata } from '@/api/client';
import { parolaDegistir } from '@/api/kimlik';

type Deger = { eski: string; yeni: string; tekrar: string };

export function ParolaDegistirme({ oturumAnahtari }: { oturumAnahtari: readonly string[] }) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const qc = useQueryClient();
  const [form] = Form.useForm<Deger>();
  const degistir = useMutation({
    mutationFn: (d: Deger) => parolaDegistir(d.eski, d.yeni),
    onSuccess: () => {
      message.success(t('guvenlik.parola_degisti'));
      form.resetFields();
      void qc.invalidateQueries({ queryKey: oturumAnahtari });
    },
    onError: (hata: unknown) =>
      void message.error(hata instanceof ApiHata ? hata.message : t('ortak.hata_baslik')),
  });

  return (
    <Form<Deger>
      form={form}
      layout="vertical"
      requiredMark={false}
      style={{ maxWidth: 360 }}
      onFinish={(d) => degistir.mutate(d)}
    >
      <Form.Item
        name="eski"
        label={t('guvenlik.parola_eski')}
        rules={[{ required: true, message: t('kimlik.parola_gerekli') }]}
      >
        <Input.Password autoComplete="current-password" />
      </Form.Item>
      <Form.Item
        name="yeni"
        label={t('guvenlik.parola_yeni')}
        rules={[{ required: true, min: 8, max: 128, message: t('kullanici.parola_kisa') }]}
      >
        <Input.Password autoComplete="new-password" />
      </Form.Item>
      <Form.Item
        name="tekrar"
        label={t('guvenlik.parola_tekrar')}
        dependencies={['yeni']}
        rules={[
          ({ getFieldValue }) => ({
            validator: (_, v) =>
              v === getFieldValue('yeni')
                ? Promise.resolve()
                : Promise.reject(new Error(t('guvenlik.parola_uyusmuyor'))),
          }),
        ]}
      >
        <Input.Password autoComplete="new-password" />
      </Form.Item>
      <Button htmlType="submit" loading={degistir.isPending}>
        {t('guvenlik.parola_degistir')}
      </Button>
    </Form>
  );
}
