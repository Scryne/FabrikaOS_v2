import { renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { useAcilistaDoldur } from './useAcilistaDoldur';

it('kayıt tazelenince yeniden doldurmaz; yeniden açılışta ve başka kayıtta doldurur', () => {
  const doldur = vi.fn();
  const { rerender } = renderHook(({ a }: { a: number | null }) => useAcilistaDoldur(a, doldur), {
    initialProps: { a: null as number | null },
  });
  expect(doldur).not.toHaveBeenCalled();
  rerender({ a: 1 });
  rerender({ a: 1 }); // aynı kayıt, yeni nesne
  expect(doldur).toHaveBeenCalledTimes(1);
  rerender({ a: 2 });
  rerender({ a: null });
  rerender({ a: 2 });
  expect(doldur).toHaveBeenCalledTimes(3);
});
