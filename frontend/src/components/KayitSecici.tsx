/**
 * Form alanı: kayıt adıyla seçim. Listeyi okuma izni yoksa eskisi gibi kayıt numarası girilir,
 * çünkü form izni ile liste izni ayrıdır (ör. isg:yaz var, ik:oku yok) ve kayıt açılabilmelidir.
 */

import { InputNumber, Select } from 'antd';

type Secenek = { value: number; label: string };

type Props = {
  /** Form.Item verir: etiket (`label for`) bu alana bağlanır. */
  id?: string;
  izinli: boolean;
  yukleniyor?: boolean;
  secenekler: Secenek[];
  value?: number;
  onChange?: (deger: number | null | undefined) => void;
};

export function KayitSecici({ id, izinli, yukleniyor, secenekler, value, onChange }: Props) {
  if (!izinli) {
    return (
      <InputNumber id={id} min={1} style={{ width: '100%' }} value={value} onChange={onChange} />
    );
  }
  return (
    <Select
      id={id}
      allowClear
      showSearch
      optionFilterProp="label"
      loading={yukleniyor}
      options={secenekler}
      value={value}
      onChange={onChange}
    />
  );
}
