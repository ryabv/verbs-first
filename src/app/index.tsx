import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { listenInstallPrompt } from '@/features/pwa-install';
import { initTheme } from '@/features/theme-switcher';
import { initDb } from '@/shared/lib/db';
import { AppRouter } from './providers/router';
import { watchForUpdates } from './update';
import './styles/global.css';

initTheme();
// «Можно установить» браузер присылает один раз и рано — ловим до первого кадра (кнопка — в профиле).
listenInstallPrompt();

// PWA: офлайн-режим и установка на телефон. В разработке не нужен — мешал бы горячей перезагрузке.
if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${process.env.BASE_URL}sw.js`).catch(() => {
      /* без офлайна сайт всё равно работает */
    });
  });
  watchForUpdates();
}

const root = document.getElementById('root');
if (!root) throw new Error('#root not found');

// Учебные данные читаются из IndexedDB в память до первого кадра: страницы читают их синхронно.
void initDb().finally(() => {
  createRoot(root).render(
    <StrictMode>
      <AppRouter />
    </StrictMode>,
  );
});
