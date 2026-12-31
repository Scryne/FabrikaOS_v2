import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { App } from 'antd';

import '@/i18n';
import { useAuthStore } from '@/store/authStore';

import type { Urun } from './hooks';
import { ReceteCekmecesi } from './ReceteCekmecesi';

describe('ReceteCekmecesi', () => {
  beforeEach(() => {
    useAuthStore.getState().ayarlaOturum('a', {
      id: 1,
      eposta: 'a@alfa.test',
      ad_soyad: 'A',
      roller: [],
      izinler: ['uretim:oku', 'uretim:yaz'],
      iki_asama_aktif: false,
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('reçete okunamadıysa kaydedilemez (boş liste gerçek kalemleri silerdi)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <App>
          <ReceteCekmecesi
            urun={{ id: 3, kod: 'U-1', ad: 'Mil', birim: 'adet' } as Urun}
            kapat={() => {}}
          />
        </App>
      </QueryClientProvider>,
    );
    expect(await screen.findByText('Veri okunamadı')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Kaydet' })).toBeDisabled();
  });
});
