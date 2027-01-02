import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from 'antd';

import '@/i18n';
import { ApiHata } from '@/api/client';

import { useGeriAlinamaz } from './useGeriAlinamaz';

function Dugme({ yap }: { yap: () => Promise<unknown> }) {
  const sor = useGeriAlinamaz();
  return (
    <button onClick={() => sor({ baslik: 'SZ-1 feshedilsin mi?', eylem: 'Feshet', yap })}>
      aç
    </button>
  );
}
const kur = async (yap: () => Promise<unknown>) => {
  render(
    <App>
      <Dugme yap={yap} />
    </App>,
  );
  await userEvent.click(screen.getByText('aç'));
  await screen.findAllByText('SZ-1 feshedilsin mi?');
};

describe('useGeriAlinamaz', () => {
  it('vazgeçilirse iş yapılmaz', async () => {
    const yap = vi.fn().mockResolvedValue(null);
    await kur(yap);
    await userEvent.click(screen.getByRole('button', { name: 'Vazgeç' }));
    expect(yap).not.toHaveBeenCalled();
  });

  it('onaylanınca iş bir kez yapılır', async () => {
    const yap = vi.fn().mockResolvedValue(null);
    await kur(yap);
    await userEvent.click(screen.getByRole('button', { name: 'Feshet' }));
    await waitFor(() => expect(yap).toHaveBeenCalledTimes(1));
  });

  it('sunucu hatası yakalanmamış hata olarak düşmez', async () => {
    const yap = vi.fn().mockRejectedValue(new ApiHata(409, 'olmadı'));
    await kur(yap);
    await userEvent.click(screen.getByRole('button', { name: 'Feshet' }));
    await waitFor(() => expect(yap).toHaveBeenCalledTimes(1));
  });
});
