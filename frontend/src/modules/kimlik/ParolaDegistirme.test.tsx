import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from 'antd';
import { expect, it, vi } from 'vitest';

import '@/i18n';

import { ParolaDegistirme } from './ParolaDegistirme';

const degistir = vi.hoisted(() => vi.fn(() => Promise.resolve()));
vi.mock('@/api/kimlik', () => ({ parolaDegistir: degistir }));

it('yalnız eşleşen yeni parolayı gönderir', async () => {
  const u = userEvent.setup();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <App>
        <ParolaDegistirme oturumAnahtari={['x']} />
      </App>
    </QueryClientProvider>,
  );
  await u.type(screen.getByLabelText('Mevcut parola'), 'eski-parola');
  await u.type(screen.getByLabelText('Yeni parola'), 'yeni-parola-1');
  await u.type(screen.getByLabelText('Yeni parola (tekrar)'), 'yeni-parola-2');
  await u.click(screen.getByRole('button', { name: 'Parolayı değiştir' }));
  expect(await screen.findByText('Parolalar aynı değil')).toBeInTheDocument();
  expect(degistir).not.toHaveBeenCalled();
  await u.type(screen.getByLabelText('Yeni parola (tekrar)'), '{Backspace}1');
  await u.click(screen.getByRole('button', { name: 'Parolayı değiştir' }));
  await waitFor(() => expect(degistir).toHaveBeenCalledWith('eski-parola', 'yeni-parola-1'));
});
