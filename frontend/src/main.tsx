/**
 * Uygulama girişi — sağlayıcı yığını: ConfigProvider (koyu tema) → AntD App (message bağlamı)
 * → QueryClient → Router → App. i18n yan etkiyle başlatılır.
 */

import React from 'react';
import ReactDOM from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';

import '@fontsource-variable/inter';
import '@fontsource-variable/jetbrains-mono';
import 'antd/dist/reset.css';
import './index.css';
import './i18n';

import { Kok } from './Kok';
import { sorguIstemcisiKur } from './api/sorguDurumu';
import { usePlatformAuthStore } from './platform/store';
import { useAuthStore } from './store/authStore';

const queryClient = sorguIstemcisiKur();
// Oturum kapanınca ya da kullanıcı değişince önbellek boşalır: aynı sekmede açılan ikinci hesap
// (başka firma da olabilir) öncekinin verisini görmesin.
useAuthStore.subscribe((s, onceki) => {
  if (onceki.kullanici && s.kullanici?.id !== onceki.kullanici.id) queryClient.clear();
});
usePlatformAuthStore.subscribe((s, onceki) => {
  if (onceki.yonetici && s.yonetici?.id !== onceki.yonetici.id) queryClient.clear();
});

const kok = document.getElementById('root');
if (!kok) throw new Error('#root bulunamadı');

ReactDOM.createRoot(kok).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <Kok />
    </QueryClientProvider>
  </React.StrictMode>,
);
