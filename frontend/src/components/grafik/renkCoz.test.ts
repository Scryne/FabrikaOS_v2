import { afterEach, describe, expect, it } from 'vitest';

import { renkleriCoz, saydam } from './renkCoz';

const kok = document.documentElement;
afterEach(() => kok.removeAttribute('style'));

describe('renkleriCoz', () => {
  it('değişkeni ve saydam tonu tuval rengine çevirir, gerisine dokunmaz', () => {
    kok.style.setProperty('--vurgu', '#2b5cd9');
    const bicim = (v: number) => `%${v}`;
    const sonuc = renkleriCoz(
      {
        color: 'var(--vurgu)',
        dolgu: [{ offset: 0, color: saydam('var(--vurgu)', 0.28) }],
        ad: 'FREZE-1',
        bicim,
        bos: null,
      },
      getComputedStyle(kok),
    );
    expect(sonuc).toEqual({
      color: '#2b5cd9',
      dolgu: [{ offset: 0, color: 'rgba(43, 92, 217, 0.28)' }],
      ad: 'FREZE-1',
      bicim,
      bos: null,
    });
  });
});
