/** Kayıt düzenleme formları: kayıttan dolar, yalnız doğru alanlar gider, gizli veri ezilmez. */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App } from 'antd';
import type { ReactNode } from 'react';

import '@/i18n';
import * as istemci from '@/api/client';
import { PersonelFormu } from '@/modules/ik/PersonelFormu';
import type { Personel } from '@/modules/ik/hooks';
import { CihazFormu } from '@/modules/saha/CihazFormu';
import { MakineFormu } from '@/modules/uretim/MakineFormu';
import type { Makine } from '@/modules/uretim/hooks';

const istek = vi.spyOn(istemci, 'istek');

function ciz(dugum: ReactNode) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <App>{dugum}</App>
    </QueryClientProvider>,
  );
}
const kaydet = () => fireEvent.click(screen.getByRole('button', { name: 'Kaydet' }));

beforeEach(() => {
  istek.mockReset();
  istek.mockResolvedValue({} as never);
});

describe('MakineFormu düzenleme', () => {
  const makine = {
    id: 7,
    kod: 'PRES-1',
    ad: 'Hidrolik Pres',
    oee_hedefi: 0.85,
    enlem: 40.1,
    boylam: 29.2,
  } as Makine;

  it('kayıttan dolar, kodu kilitler ve hedefi orana çevirip gönderir', async () => {
    const kapat = vi.fn();
    ciz(<MakineFormu acik kapat={kapat} duzenlenen={makine} />);
    await waitFor(() => expect(screen.getByLabelText(/^Kod/)).toHaveValue('PRES-1'));
    expect(screen.getByLabelText(/^Kod/)).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/^OEE hedefi/), { target: { value: '90' } });
    kaydet();
    await waitFor(() => expect(kapat).toHaveBeenCalled());
    expect(istek).toHaveBeenCalledWith('PATCH', expect.stringMatching(/\/makineler\/7$/), {
      ad: 'Hidrolik Pres',
      oee_hedefi: 0.9,
      enlem: 40.1,
      boylam: 29.2,
    });
  });

  it('enlem tek başına silinemez', async () => {
    ciz(<MakineFormu acik kapat={vi.fn()} duzenlenen={makine} />);
    await waitFor(() => expect(screen.getByLabelText(/^Enlem/)).toHaveValue('40.1'));
    fireEvent.change(screen.getByLabelText(/^Enlem/), { target: { value: '' } });
    kaydet();
    expect(await screen.findByText('Enlem ve boylamı birlikte girin')).toBeInTheDocument();
    expect(istek).not.toHaveBeenCalled();
  });
});

describe('PersonelFormu düzenleme', () => {
  const personel = {
    id: 3,
    sicil_no: 'P-003',
    ad: 'Elif',
    soyad: 'Şahin',
    tc_kimlik_no: '*********46',
    yillik_izin_hakki: 20,
    aktif: true,
  } as Personel;

  it('maskeli TC kimliği alana yazmaz; boş bırakılınca kayıtlı numarayı göndermez', async () => {
    const kapat = vi.fn();
    ciz(<PersonelFormu acik kapat={kapat} duzenlenen={personel} />);
    await waitFor(() => expect(screen.getByLabelText('Ad')).toHaveValue('Elif'));
    expect(screen.getByLabelText(/^TC/)).toHaveValue('');
    kaydet();
    await waitFor(() => expect(kapat).toHaveBeenCalled());
    const govde = istek.mock.calls[0]![2] as Record<string, unknown>;
    expect(govde).not.toHaveProperty('tc_kimlik_no');
    expect(govde).not.toHaveProperty('sicil_no');
    expect(govde).toMatchObject({ ad: 'Elif', yillik_izin_hakki: 20, aktif: true });
  });
});

describe('CihazFormu', () => {
  it('yeni cihazı seçili protokolle kaydeder', async () => {
    const kapat = vi.fn();
    ciz(<CihazFormu acik kapat={kapat} />);
    fireEvent.change(screen.getByLabelText('Kod'), { target: { value: ' GW-9 ' } });
    fireEvent.change(screen.getByLabelText('Ad'), { target: { value: 'Ağ geçidi' } });
    kaydet();
    await waitFor(() => expect(kapat).toHaveBeenCalled());
    expect(istek).toHaveBeenCalledWith('POST', expect.stringMatching(/\/saha\/cihazlar$/), {
      kod: 'GW-9',
      ad: 'Ağ geçidi',
      protokol: 'opcua',
    });
  });
});
