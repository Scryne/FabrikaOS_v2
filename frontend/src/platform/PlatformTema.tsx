/** Platform düzleminin antd teması: kobalt yerine mürekkep vurgu. */

import type { ReactNode } from 'react';
import { ConfigProvider } from 'antd';

import { PLATFORM_TEMALARI } from '@/tema/tema';
import { useTemaDeposu } from '@/tema/temaDeposu';

export function PlatformTema({ children }: { children: ReactNode }) {
  return (
    <ConfigProvider theme={PLATFORM_TEMALARI[useTemaDeposu((s) => s.tema)]}>
      {children}
    </ConfigProvider>
  );
}
