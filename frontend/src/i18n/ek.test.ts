import { describe, expect, it } from 'vitest';

import { iyelikli } from './ek';

describe('iyelikli', () => {
  it.each([
    [0, "0'ı"],
    [1, "1'i"],
    [2, "2'si"],
    [3, "3'ü"],
    [6, "6'sı"],
    [9, "9'u"],
    [10, "10'u"],
    [20, "20'si"],
    [40, "40'ı"],
    [70, "70'i"],
    [90, "90'ı"],
    [100, "100'ü"],
    [1000, "1.000'i"],
    [1_000_000, "1.000.000'u"],
  ])('%i → %s', (n, beklenen) => {
    expect(iyelikli(n)).toBe(beklenen);
  });
});
