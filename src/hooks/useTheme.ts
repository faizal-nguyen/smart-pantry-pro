import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { readUiVersion, subscribeUiVersion } from '@/lib/uiVersion';

export type Theme = 'light' | 'dark';
/** What the person chose: a theme, or the device's own setting. */
export type ThemePreference = Theme | 'system';

const THEME_EVENT = 'smart-pantry-theme-change';
const DARK_QUERY = '(prefers-color-scheme: dark)';
/** The browser bar takes each theme's page background (`--background`, index.css); public/theme-boot.js repeats them. */
export const THEME_BAR_COLORS: Readonly<Record<Theme, string>> = { light: '#f9f5ef', dark: '#0b0905' };
/** Fond de la nouvelle interface (refonte 2026-12-08), aussi repris par public/theme-boot.js. */
export const UI_V2_BAR_COLOR = '#ffffff';
let fallbackPreference: ThemePreference | undefined;

function readPreference(): ThemePreference {
  if (typeof window === 'undefined') return 'system';
  try {
    const saved = localStorage.getItem('theme');
    if (saved === 'light' || saved === 'dark') return saved;
  } catch { /* Private browsing can refuse storage: the choice made in this visit applies. */ }
  // Colorize 2026-12-07: with nothing chosen, Kitchen OS follows the device, light or dark.
  return fallbackPreference ?? 'system';
}
function darkMedia(): MediaQueryList | null {
  return typeof window.matchMedia === 'function' ? window.matchMedia(DARK_QUERY) : null;
}
function readTheme(): Theme {
  // Refonte 2026-12-08 : la nouvelle interface n'existe qu'en clair jusqu'à son thème sombre (phase 4).
  if (readUiVersion() === 'v2') return 'light';
  const preference = readPreference();
  if (preference !== 'system') return preference;
  return darkMedia()?.matches ? 'dark' : 'light';
}
function subscribe(listener: () => void): () => void {
  const onStorage = (event: StorageEvent) => { if (event.key === 'theme' || event.key === null) listener(); };
  const media = darkMedia();
  window.addEventListener(THEME_EVENT, listener);
  window.addEventListener('storage', onStorage);
  const stopUiVersion = subscribeUiVersion(listener);
  // Safari before 14 only knows the older addListener.
  if (media?.addEventListener) media.addEventListener('change', listener); else media?.addListener?.(listener);
  return () => {
    stopUiVersion();
    window.removeEventListener(THEME_EVENT, listener);
    window.removeEventListener('storage', onStorage);
    if (media?.removeEventListener) media.removeEventListener('change', listener); else media?.removeListener?.(listener);
  };
}
function setSharedPreference(preference: ThemePreference) {
  fallbackPreference = preference;
  try {
    if (preference === 'system') localStorage.removeItem('theme');
    else localStorage.setItem('theme', preference);
  } catch { /* Private browsing can restrict storage. */ }
  window.dispatchEvent(new Event(THEME_EVENT));
}

/**
 * Every shell, page and notification host observes the same preference; it alone sets the theme
 * class, the colour scheme of native controls and the browser bar colour.
 */
export const useTheme = () => {
  const theme = useSyncExternalStore(subscribe, readTheme, () => 'light' as Theme);
  const preference = useSyncExternalStore(subscribe, readPreference, () => 'system' as ThemePreference);
  const isUiV2 = useSyncExternalStore(subscribe, () => readUiVersion() === 'v2', () => false);
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    root.style.colorScheme = theme;
    const barColor = isUiV2 ? UI_V2_BAR_COLOR : THEME_BAR_COLORS[theme];
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', barColor);
  }, [theme, isUiV2]);
  const toggleTheme = useCallback(() => {
    // La nouvelle interface n'a pas encore de sombre : basculer enregistrerait un choix sans effet visible.
    if (readUiVersion() === 'v2') return;
    setSharedPreference(readTheme() === 'dark' ? 'light' : 'dark');
  }, []);
  return { theme, preference, setTheme: setSharedPreference, toggleTheme };
};
