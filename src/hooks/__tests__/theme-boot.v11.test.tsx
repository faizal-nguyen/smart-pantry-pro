// Retrait de l'ancienne interface (2026-12-12) : la nouvelle est la seule ; sa classe `ui-v2` est écrite dans
// index.html, et public/theme-boot.js ne pose plus que le thème avant le premier affichage.
import { THEME_BAR_COLORS } from '../useTheme';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { readFileSync } = require('node:fs') as typeof import('node:fs');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { join } = require('node:path') as typeof import('node:path');
const read = (file: string) => readFileSync(join(process.cwd(), file), 'utf8');
const boot = read('public/theme-boot.js');
const page = (file: string) => new DOMParser().parseFromString(read(file), 'text/html');

beforeEach(() => {
  localStorage.clear();
  document.documentElement.className = 'ui-v2';
});
afterEach(() => {
  jest.restoreAllMocks();
  window.history.replaceState(null, '', '/');
});

test('la page porte la classe de la nouvelle interface avant tout script, banc compris', () => {
  // Document sans fenêtre (DOMParser) : jest-dom n'y vaut pas, on lit la classe directement.
  expect(page('index.html').documentElement.classList.contains('ui-v2')).toBe(true);
  expect(page('scripts/fixtures/v10/index.html').documentElement.classList.contains('ui-v2')).toBe(true);
});

test('sans script, la barre du navigateur prend la couleur claire de la refonte', () => {
  expect(page('index.html').querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe(THEME_BAR_COLORS.light);
});

test('un ancien choix de l’ancienne interface resté sur l’appareil est ignoré', () => {
  jest.spyOn(window, 'matchMedia').mockReturnValue({ matches: false } as MediaQueryList);
  localStorage.setItem('kitchen-ui-version', 'v1');
  window.history.replaceState(null, '', '/kitchen?ui=v1');
  new Function(boot)();
  expect(document.documentElement).toHaveClass('ui-v2');
  expect(document.documentElement).not.toHaveClass('dark');
});

test('avant le premier affichage, le thème choisi l’emporte, sinon celui de l’appareil', () => {
  jest.spyOn(window, 'matchMedia').mockReturnValue({ matches: true } as MediaQueryList);
  new Function(boot)();
  expect(document.documentElement).toHaveClass('dark');
  expect(document.documentElement.style.colorScheme).toBe('dark');
  localStorage.setItem('theme', 'light');
  new Function(boot)();
  expect(document.documentElement).not.toHaveClass('dark');
  expect(document.documentElement).toHaveClass('ui-v2');
});

test('avant le premier affichage, la barre du navigateur prend la couleur que l’application garde ensuite', () => {
  const bar = document.createElement('meta');
  bar.setAttribute('name', 'theme-color');
  document.head.appendChild(bar);
  jest.spyOn(window, 'matchMedia').mockReturnValue({ matches: false } as MediaQueryList);
  try {
    for (const theme of ['dark', 'light'] as const) {
      localStorage.setItem('theme', theme);
      new Function(boot)();
      expect(bar).toHaveAttribute('content', THEME_BAR_COLORS[theme]);
    }
  } finally {
    bar.remove();
  }
});
