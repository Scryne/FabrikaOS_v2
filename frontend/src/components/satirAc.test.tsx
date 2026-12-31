import { fireEvent, render, screen } from '@testing-library/react';
import { Form, Table } from 'antd';
import { expect, it, vi } from 'vitest';

import { KayitSecici } from './KayitSecici';
import { satirAc } from './satirAc';

it('satır Enter ile açılır, içindeki düğmede basılan Enter satırı açmaz', () => {
  const ac = vi.fn();
  render(
    <Table
      rowKey="id"
      dataSource={[{ id: 1 }]}
      columns={[{ title: 'Kod', render: () => <button type="button">sil</button> }]}
      onRow={() => satirAc(ac)}
    />,
  );
  const dugme = screen.getByRole('button', { name: 'sil' });
  fireEvent.keyDown(dugme, { key: 'Enter' });
  expect(ac).not.toHaveBeenCalled();
  const satir = dugme.closest('tr') as HTMLElement;
  expect(satir.tabIndex).toBe(0);
  fireEvent.keyDown(satir, { key: 'Enter' });
  expect(ac).toHaveBeenCalledTimes(1);
});

it('KayitSecici form etiketine bağlanır', () => {
  render(
    <Form>
      <Form.Item name="makine_id" label="Makine">
        <KayitSecici izinli secenekler={[{ value: 1, label: 'M-1' }]} />
      </Form.Item>
    </Form>,
  );
  expect(screen.getByLabelText('Makine')).toBeInTheDocument();
});
