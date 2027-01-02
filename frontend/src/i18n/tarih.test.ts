import { afterEach, describe, expect, it } from 'vitest';

import i18n from '@/i18n';

import { tarihMetni, zamanMetni } from './tarih';

describe('tarih biçimi', () => {
  afterEach(() => i18n.changeLanguage('tr'));

  it('saatsiz günü kaydırmadan yazar', () => {
    expect(tarihMetni('2025-10-04')).toBe('04.10.2025');
  });
  it('dile göre değişir', async () => {
    await i18n.changeLanguage('en');
    expect(tarihMetni('2025-10-04')).toBe('10/04/2025');
  });
  it('boş ve bozuk değerde patlamaz', () => {
    expect(tarihMetni(null)).toBe('—');
    expect(tarihMetni('yarın')).toBe('yarın');
    expect(zamanMetni(undefined)).toBe('—');
  });
});
