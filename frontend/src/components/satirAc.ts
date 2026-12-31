import type { HTMLAttributes, KeyboardEvent } from 'react';

/** Tıklanınca ayrıntı açan tablo satırı: aynı iş Sekme ile odaklanıp Enter'la da yapılır. */
export function satirAc(ac: () => void): HTMLAttributes<HTMLElement> {
  return {
    onClick: ac,
    tabIndex: 0,
    onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
      // Satır içindeki düğme ya da bağlantıda basılan Enter satırı açmaz.
      if (e.key === 'Enter' && e.target === e.currentTarget) ac();
    },
    style: { cursor: 'pointer' },
  };
}
