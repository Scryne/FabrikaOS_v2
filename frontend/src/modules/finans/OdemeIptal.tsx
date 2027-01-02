/** Yanlış girilen tahsilat/ödemeyi iptal penceresi: kayıt silinmez, cariye ters hareket yazılır. */

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Input, Modal } from 'antd';

import { type Odeme, paraBicim, useOdemeIptal } from './hooks';

export function OdemeIptal({ odeme, kapat }: { odeme: Odeme; kapat: () => void }) {
  const { t } = useTranslation();
  const [neden, setNeden] = useState('');
  const iptal = useOdemeIptal();
  return (
    <Modal
      open
      title={t('finans.odeme_iptal_baslik', { kod: odeme.kod })}
      okText={t('finans.odeme_iptal_et')}
      okButtonProps={{ danger: true, disabled: !neden.trim() }}
      cancelText={t('ortak.vazgec')}
      confirmLoading={iptal.isPending}
      onCancel={kapat}
      onOk={() => iptal.mutate({ id: odeme.id, neden: neden.trim() }, { onSuccess: kapat })}
    >
      <p style={{ marginTop: 0 }}>
        {t(odeme.fatura_kod ? 'finans.odeme_iptal_faturali' : 'finans.odeme_iptal_aciklama', {
          firma: odeme.firma_ad,
          tutar: paraBicim(odeme.tutar, odeme.para_birimi),
          fatura: odeme.fatura_kod,
        })}
      </p>
      <label htmlFor="odeme-iptal-neden" className="varlik-alt" style={{ display: 'block' }}>
        {t('finans.odeme_iptal_nedeni')}
      </label>
      <Input.TextArea
        id="odeme-iptal-neden"
        rows={3}
        maxLength={500}
        value={neden}
        onChange={(e) => setNeden(e.target.value)}
      />
    </Modal>
  );
}
