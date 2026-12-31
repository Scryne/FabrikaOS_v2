import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { onlineManager, QueryClientProvider, useQuery } from '@tanstack/react-query';

import '@/i18n';
import { DetayBekliyor } from '@/components/DetayBekliyor';
import { OkunduysaBos } from '@/components/OkunduysaBos';
import { OzetSerit } from '@/components/OzetSerit';
import { SunucuTablo } from '@/components/SunucuTablo';
import { VeriDurumSeridi } from '@/components/VeriDurumSeridi';

import { ApiHata } from './hata';
import { okunamadiMi, sorguIstemcisiKur, yenidenDene } from './sorguDurumu';

function Ekran({ getir }: { getir: () => Promise<number> }) {
  const sorgu = useQuery({ queryKey: ['x'], queryFn: getir, retry: false });
  return (
    <>
      <VeriDurumSeridi />
      <span>değer: {sorgu.data ?? 'yok'}</span>
    </>
  );
}

function bas(getir: () => Promise<number>) {
  render(
    <QueryClientProvider client={sorguIstemcisiKur()}>
      <Ekran getir={getir} />
    </QueryClientProvider>,
  );
}

describe('okunamayan veri görünürlüğü', () => {
  afterEach(() => act(() => onlineManager.setOnline(true)));

  it('sunucu hatasında şerit çıkar, yeniden dene başarınca kaybolur', async () => {
    const getir = vi.fn().mockRejectedValueOnce(new ApiHata(503, 'x')).mockResolvedValue(7);
    bas(getir);
    expect(await screen.findByText('Veri okunamadı')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Tekrar dene' }));
    expect(await screen.findByText('değer: 7')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText('Veri okunamadı')).toBeNull());
  });

  it('yetki hatası bağlantı sorunu gibi gösterilmez', async () => {
    const getir = vi.fn().mockRejectedValue(new ApiHata(403, 'x'));
    bas(getir);
    await waitFor(() => expect(getir).toHaveBeenCalled());
    await act(() => new Promise((r) => setTimeout(r, 20)));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('çevrimdışıyken bunu söyler', async () => {
    bas(() => Promise.resolve(1));
    await screen.findByText('değer: 1');
    act(() => onlineManager.setOnline(false));
    expect(screen.getByText('Çevrimdışısınız')).toBeInTheDocument();
  });

  it('okunamayan özet 0 göstermez', () => {
    render(
      <OzetSerit
        veriYok
        metrikler={[{ anahtar: 'a', baslik: 'Açık', deger: '0', altMetin: 'hepsi tamam' }]}
      />,
    );
    expect(screen.getByText('—')).toBeInTheDocument();
    expect(screen.queryByText('0')).toBeNull();
    expect(screen.queryByText('hepsi tamam')).toBeNull();
  });

  it('okunamayan liste "kayıt yok" demez', () => {
    const ortak = {
      kolonlar: [{ title: 'Kod', dataIndex: 'kod' }],
      veri: [] as { kod: string }[],
      param: { sayfa: 1, adet: 20 },
      paramDegistir: () => {},
      rowKey: 'kod',
      bosMetin: 'Hiç makine yok',
    };
    const { rerender } = render(<SunucuTablo {...ortak} meta={undefined} />);
    expect(screen.getByText('Veri okunamadı')).toBeInTheDocument();
    expect(screen.queryByText('Hiç makine yok')).toBeNull();
    rerender(<SunucuTablo {...ortak} meta={{ sayfa: 1, adet: 20, toplam: 0 }} />);
    expect(screen.getByText('Hiç makine yok')).toBeInTheDocument();
  });

  it('OkunduysaBos ve DetayBekliyor yanıt gelmediğinde nedenini söyler', () => {
    const { unmount } = render(<OkunduysaBos veri={undefined}>Kayıt yok</OkunduysaBos>);
    expect(screen.queryByText('Kayıt yok')).toBeNull();
    unmount();
    render(
      <DetayBekliyor
        sorgu={{ data: undefined, error: new ApiHata(404, 'Makine bulunamadı'), refetch: vi.fn() }}
      />,
    );
    expect(screen.getByText('Makine bulunamadı')).toBeInTheDocument();
  });

  it('4xx yeniden denenmez, ağ hatası ve 5xx bir kez denenir', () => {
    expect(yenidenDene(0, new ApiHata(422, 'x'))).toBe(false);
    expect(yenidenDene(0, new ApiHata(0, 'x'))).toBe(true);
    expect(yenidenDene(1, new ApiHata(500, 'x'))).toBe(false);
    expect(okunamadiMi(new ApiHata(0, 'x'))).toBe(true);
    expect(okunamadiMi(new ApiHata(404, 'x'))).toBe(false);
  });
});
