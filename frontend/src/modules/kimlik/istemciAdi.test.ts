import { describe, expect, it } from 'vitest';

import { istemciAdi } from './istemciAdi';

const WIN = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko)';

describe('istemciAdi', () => {
  it.each([
    [`${WIN} Chrome/131.0 Safari/537.36`, 'Chrome · Windows'],
    [`${WIN} Chrome/131.0 Safari/537.36 Edg/131.0`, 'Edge · Windows'],
    [
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1 Version/18.0 Mobile/15E148 Safari/604.1',
      'Safari · iPhone',
    ],
    [
      'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36',
      'Chrome · Android',
    ],
    ['python-httpx/0.28.1', 'python-httpx/0.28.1'],
  ])('%s', (ua, ad) => {
    expect(istemciAdi(ua)).toBe(ad);
  });
});
