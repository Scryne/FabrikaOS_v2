import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, MemoryRouter, useLocation } from 'react-router-dom';

import { useDerinKayit } from './useDerinKayit';

function Liste() {
  const [id, setId, kapat] = useDerinKayit();
  return (
    <>
      <p>
        açık: {id ?? 'yok'} {useLocation().search}
      </p>
      <Link to="/x?kayit=9">bildirim</Link>
      <button onClick={() => setId(4)}>satır</button>
      <button onClick={kapat}>kapat</button>
    </>
  );
}

describe('useDerinKayit', () => {
  it('aynı ekrandayken gelen bağlantı çekmeceyi o kayda geçirir, kapatınca adres temizlenir', async () => {
    const u = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/x?kayit=5']}>
        <Liste />
      </MemoryRouter>,
    );
    expect(screen.getByText('açık: 5 ?kayit=5')).toBeInTheDocument();
    await u.click(screen.getByText('bildirim'));
    expect(screen.getByText('açık: 9 ?kayit=9')).toBeInTheDocument();
    await u.click(screen.getByText('kapat'));
    expect(screen.getByText('açık: yok')).toBeInTheDocument();
    await u.click(screen.getByText('satır'));
    expect(screen.getByText('açık: 4')).toBeInTheDocument();
  });
});
