import dayjs from 'dayjs';
import { afterAll, describe, expect, it } from 'vitest';

import i18n from './index';

describe('takvim dili', () => {
  afterAll(() => i18n.changeLanguage('tr'));

  it('ay adı ve haftanın ilk günü arayüz diline uyar', async () => {
    await i18n.changeLanguage('tr');
    expect(dayjs('2027-01-02').format('MMMM')).toBe('Ocak');
    expect(dayjs('2027-01-02').startOf('week').format('YYYY-MM-DD')).toBe('2026-12-28');

    await i18n.changeLanguage('en');
    expect(dayjs('2027-01-02').format('MMMM')).toBe('January');
  });
});
