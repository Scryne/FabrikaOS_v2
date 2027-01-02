import { useTranslation } from 'react-i18next';
import { BrowserRouter } from 'react-router-dom';
import { App as AntdApp, ConfigProvider } from 'antd';
// ESM yolu: `antd/locale/tr_TR` CommonJS'tir; Vite 8 (rolldown) onu `default` altında
// sarıyordu ve locale sessizce İngilizceye düşüyordu ("20 / page", 2026-09-26).
import enUS from 'antd/es/locale/en_US';
import trTR from 'antd/es/locale/tr_TR';

import { App } from './App';
import { BosTablo } from './components/BosTablo';
import { TEMALAR } from './tema/tema';
import { useTemaDeposu } from './tema/temaDeposu';

/** antd'nin kendi metinleri (sayfalama, takvim, doğrulama) de seçili dile uyar. */
export function Kok() {
  const { i18n } = useTranslation();
  const tema = useTemaDeposu((s) => s.tema);
  return (
    <ConfigProvider
      theme={TEMALAR[tema]}
      locale={i18n.language === 'en' ? enUS : trTR}
      renderEmpty={() => <BosTablo />}
    >
      <AntdApp>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </AntdApp>
    </ConfigProvider>
  );
}
