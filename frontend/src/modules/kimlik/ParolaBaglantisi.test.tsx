import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import '@/i18n';

import { ApiHata } from '@/api/client';
import * as kimlik from '@/api/kimlik';

import { GirisSayfasi } from './GirisSayfasi';
import { ParolaBelirle } from './ParolaBelirle';
import { ParolaUnuttum } from './ParolaUnuttum';

vi.mock('@/api/kimlik', async (asil) => ({
  ...(await asil<typeof kimlik>()),
  parolaEpostasiAcik: vi.fn(),
  parolaSifirlamaIste: vi.fn(),
  parolaBaglantisiSorgula: vi.fn(),
  parolaBelirle: vi.fn(),
  ssoAcikMi: vi.fn().mockResolvedValue(false),
}));
const api = vi.mocked(kimlik);

function ac(yol: string) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[yol]}>
        <Routes>
          <Route path="/giris" element={<GirisSayfasi />} />
          <Route path="/parola-unuttum" element={<ParolaUnuttum />} />
          <Route path="/parola-belirle" element={<ParolaBelirle />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('parola bağlantısı ekranları', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    api.ssoAcikMi.mockResolvedValue(false);
  });

  it('e-posta kapalıysa form yerine yöneticiye yönlendirir', async () => {
    api.parolaEpostasiAcik.mockResolvedValue(false);
    ac('/parola-unuttum');
    expect(await screen.findByText('Yöneticinizden bağlantı isteyin')).toBeInTheDocument();
    expect(screen.queryByLabelText('E-posta')).not.toBeInTheDocument();
  });

  it('istek gidince hesabın varlığını söylemeyen bildirim çıkar', async () => {
    api.parolaEpostasiAcik.mockResolvedValue(true);
    api.parolaSifirlamaIste.mockResolvedValue(undefined);
    ac('/parola-unuttum');
    await userEvent.type(await screen.findByLabelText('Firma kodu'), 'alfa');
    await userEvent.type(screen.getByLabelText('E-posta'), 'a@alfa.test');
    await userEvent.click(screen.getByRole('button', { name: 'Bağlantıyı gönder' }));
    expect(await screen.findByText(/kayıtlı bir hesap varsa/)).toBeInTheDocument();
    expect(api.parolaSifirlamaIste).toHaveBeenCalledWith('alfa', 'a@alfa.test');
  });

  it('davet bağlantısı parolayı kaydeder, firmayı saklar ve girişe döner', async () => {
    api.parolaBaglantisiSorgula.mockResolvedValue({
      tur: 'davet',
      eposta: 'yeni@alfa.test',
      ad_soyad: 'Yeni Kişi',
    });
    api.parolaBelirle.mockResolvedValue(undefined);
    ac('/parola-belirle#b=belirtec-123&f=alfa');
    expect(
      await screen.findByRole('heading', { name: 'Hesabınız hazır, parolanızı belirleyin' }),
    ).toBeInTheDocument();
    expect(localStorage.getItem('fabrikaos.tenant') ?? Object.values(localStorage)[0]).toBe('alfa');
    await userEvent.type(screen.getByLabelText('Yeni parola'), 'Guclu12345!');
    await userEvent.type(screen.getByLabelText(/tekrar/i), 'Guclu1234');
    await userEvent.click(screen.getByRole('button', { name: 'Parolayı kaydet' }));
    expect(api.parolaBelirle).not.toHaveBeenCalled(); // tekrar uyuşmuyor
    await userEvent.type(screen.getByLabelText(/tekrar/i), '5!');
    await userEvent.click(screen.getByRole('button', { name: 'Parolayı kaydet' }));
    expect(await screen.findByText(/Parolanız kaydedildi/)).toBeInTheDocument();
    expect(api.parolaBelirle).toHaveBeenCalledWith('belirtec-123', 'Guclu12345!');
  });

  it('geçersiz bağlantı ile ulaşılamayan sunucu ayrı söylenir', async () => {
    api.parolaBaglantisiSorgula.mockRejectedValue(
      new ApiHata(410, 'geçersiz', 'BAGLANTI_GECERSIZ'),
    );
    const { unmount } = ac('/parola-belirle#b=x&f=alfa');
    expect(await screen.findByText('Bu bağlantı artık geçerli değil')).toBeInTheDocument();
    unmount();
    api.parolaBaglantisiSorgula.mockRejectedValue(new TypeError('ağ'));
    ac('/parola-belirle#b=y&f=alfa');
    expect(await screen.findByRole('button', { name: /Tekrar dene/i })).toBeInTheDocument();
    expect(screen.queryByText('Bu bağlantı artık geçerli değil')).not.toBeInTheDocument();
  });
});
