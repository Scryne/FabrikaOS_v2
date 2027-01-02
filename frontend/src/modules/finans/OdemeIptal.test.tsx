import { expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import '@/i18n';

import { ozetBirimleri, type FinansOzet, type Odeme, paraKisa } from './hooks';
import { OdemeIptal } from './OdemeIptal';

const mutate = vi.fn();
vi.mock('./hooks', async (asil) => ({
  ...(await asil<object>()),
  useOdemeIptal: () => ({ mutate, isPending: false }),
}));

const ODEME = {
  id: 7,
  kod: 'TAH-7',
  firma_ad: 'Acme',
  fatura_kod: 'FTR-3',
  tutar: 120,
  para_birimi: 'EUR',
} as Odeme;

it('neden yazılmadan iptal edilmez; faturanın yeniden açılacağını ve dövizi söyler', async () => {
  render(<OdemeIptal odeme={ODEME} kapat={() => {}} />);
  expect(screen.getByText(/120,00 EUR.*FTR-3/)).toBeInTheDocument();
  const dugme = screen.getByRole('button', { name: 'Kaydı iptal et' });
  expect(dugme).toBeDisabled();
  await userEvent.type(screen.getByRole('textbox'), ' Yanlış firma ');
  await userEvent.click(dugme);
  expect(mutate.mock.calls[0]![0]).toEqual({ id: 7, neden: 'Yanlış firma' });
});

it('özet para birimlerini toplamaz, ana para önce gelir', () => {
  const o = {
    para_birimi: 'TRY',
    acik_alacak: 10,
    dovizler: [{ para_birimi: 'EUR', acik_alacak: 5 }],
  } as FinansOzet;
  expect(ozetBirimleri(o).map((b) => [b.para_birimi, b.acik_alacak])).toEqual([
    ['TRY', 10],
    ['EUR', 5],
  ]);
  expect(paraKisa(1500, 'EUR')).toBe('1.500 EUR');
});
