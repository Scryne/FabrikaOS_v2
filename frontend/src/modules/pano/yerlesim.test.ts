import { describe, expect, it } from 'vitest';

import { satirlaraYay } from './yerlesim';

describe('satirlaraYay', () => {
  it('tam dolan satırlara dokunmaz', () => {
    expect(satirlaraYay([7, 5, 4, 4, 4])).toEqual([7, 5, 4, 4, 4]);
  });
  it('yarım kalan satırı eşit genişletir', () => {
    expect(satirlaraYay([4, 4])).toEqual([6, 6]);
    expect(satirlaraYay([7, 5, 2, 2, 2, 2, 2])).toEqual([7, 5, 3, 3, 2, 2, 2]);
    expect(satirlaraYay([4])).toEqual([12]);
  });
  it('sığmayan paneli alt satıra indirir, sırayı korur', () => {
    expect(satirlaraYay([7, 7])).toEqual([12, 12]);
    expect(satirlaraYay([])).toEqual([]);
  });
});
