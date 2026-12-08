import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import '@fontsource-variable/figtree'
import './index.css'

import { useAppStore } from './store/appStore';
import { claimChunkReload } from './lib/chunkReload';
import { installGlobalErrorReporting } from './lib/reportClientError';
import { consumeUiVersionParam } from './lib/uiVersion';

if (typeof window !== 'undefined') {
  try {
    useAppStore.getState().setOnlineStatus(navigator.onLine);
    window.addEventListener('online', () => {
      useAppStore.getState().setOnlineStatus(true);
    });
    window.addEventListener('offline', () => {
      useAppStore.getState().setOnlineStatus(false);
    });
  } catch (error) {
    console.error('main.tsx: Error setting up PWA listeners:', error);
  }

  installGlobalErrorReporting();

  // Vite fires this when a lazy route's chunk fails to load, typically in a
  // tab opened before the latest deploy.
  window.addEventListener('vite:preloadError', () => {
    try {
      if (claimChunkReload(window.sessionStorage)) window.location.reload();
    } catch (error) {
      console.error('main.tsx: chunk reload skipped:', error);
    }
  });

  // Perf audit 2026-05-19 — auparavant l'enregistrement du SW se faisait
  // dans le hook usePWA(), donc seulement quand un composant qui l'utilise
  // se montait (PWAStatus, AppNavigation). On l'enregistre ici au bootstrap
  // pour que les assets soient déjà cachés au prochain reload froid.
  // L'enregistrement est idempotent côté navigateur, usePWA() peut continuer
  // d'écouter updatefound sans souci.
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch((error) => {
        console.error('main.tsx: SW registration failed:', error);
      });
    });
  }
}

// Refonte 2026-12-08 : `?ui=v2` ou `?ui=v1` dans l'adresse active ou retire la nouvelle interface
// (public/theme-boot.js le fait déjà avant le premier affichage, sauf si le stockage est refusé).
consumeUiVersionParam();

const rootElement = document.getElementById("root");
if (rootElement) {
  createRoot(rootElement).render(<App />);
} else {
  console.error('main.tsx: Root element not found!');
}
