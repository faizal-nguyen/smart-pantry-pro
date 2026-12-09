import { act, render, screen } from '@testing-library/react';
import { applyUiVersionFromUrl, consumeUiVersionParam, readUiVersion, setUiVersion } from '@/lib/uiVersion';
import { useUiV2 } from '../useUiVersion';
import { useTheme } from '../useTheme';

// Refonte 2026-12-08 : la nouvelle interface est derrière un interrupteur ; elle est celle par défaut depuis le 2026-12-09.
function Probe() {
  const isV2 = useUiV2();
  const { theme } = useTheme();
  return <p>{isV2 ? 'nouvelle' : 'actuelle'} · {theme}</p>;
}

beforeEach(() => {
  localStorage.clear();
  document.documentElement.className = '';
});

test("la nouvelle interface est celle par défaut d'un appareil qui n'a rien choisi", () => {
  expect(readUiVersion()).toBe('v2');
  render(<Probe />);
  expect(screen.getByText(/^nouvelle/)).toBeInTheDocument();
  expect(document.documentElement).toHaveClass('ui-v2');
});

test("l'interrupteur rend l'ancienne interface partout et garde le choix", () => {
  render(<Probe />);
  act(() => setUiVersion('v1'));
  expect(screen.getByText(/^actuelle/)).toBeInTheDocument();
  expect(document.documentElement).not.toHaveClass('ui-v2');
  expect(localStorage.getItem('kitchen-ui-version')).toBe('v1');
  act(() => setUiVersion('v2'));
  expect(document.documentElement).toHaveClass('ui-v2');
});

test("?ui=v2 dans l'adresse active la nouvelle interface, ?ui=v1 la retire, le reste est ignoré", () => {
  applyUiVersionFromUrl('?ui=v2');
  expect(readUiVersion()).toBe('v2');
  applyUiVersionFromUrl('?ui=autre');
  expect(readUiVersion()).toBe('v2');
  applyUiVersionFromUrl('?ui=v1');
  expect(readUiVersion()).toBe('v1');
});

test("le paramètre ?ui est appliqué une fois puis retiré de l'adresse", () => {
  window.history.replaceState(null, '', '/kitchen?ui=v2&day=2026-12-09#semaine');
  consumeUiVersionParam();
  expect(readUiVersion()).toBe('v2');
  expect(`${window.location.pathname}${window.location.search}${window.location.hash}`).toBe('/kitchen?day=2026-12-09#semaine');
  setUiVersion('v1');
  consumeUiVersionParam();
  expect(readUiVersion()).toBe('v1');
});

test('la nouvelle interface reste en clair, même si le thème sombre est choisi', () => {
  localStorage.setItem('theme', 'dark');
  render(<Probe />);
  expect(screen.getByText('actuelle · dark')).toBeInTheDocument();
  act(() => setUiVersion('v2'));
  expect(screen.getByText('nouvelle · light')).toBeInTheDocument();
  expect(document.documentElement).not.toHaveClass('dark');
});

test('avant le premier affichage, la nouvelle interface est posée en clair (public/theme-boot.js)', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { readFileSync } = require('node:fs') as typeof import('node:fs');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { join } = require('node:path') as typeof import('node:path');
  const boot = readFileSync(join(process.cwd(), 'public/theme-boot.js'), 'utf8');
  jest.spyOn(window, 'matchMedia').mockReturnValue({ matches: true } as MediaQueryList);
  localStorage.setItem('theme', 'dark');
  window.history.replaceState(null, '', '/kitchen?ui=v2');
  new Function(boot)();
  expect(localStorage.getItem('kitchen-ui-version')).toBe('v2');
  expect(window.location.search).toBe('');
  expect(document.documentElement).toHaveClass('ui-v2');
  expect(document.documentElement).not.toHaveClass('dark');
  // Rien de choisi : la nouvelle interface, en clair.
  localStorage.removeItem('kitchen-ui-version');
  new Function(boot)();
  expect(document.documentElement).toHaveClass('ui-v2');
  expect(document.documentElement).not.toHaveClass('dark');
  // L'ancienne interface choisie : le thème sombre de l'appareil revient.
  localStorage.setItem('kitchen-ui-version', 'v1');
  new Function(boot)();
  expect(document.documentElement).not.toHaveClass('ui-v2');
  expect(document.documentElement).toHaveClass('dark');
  jest.restoreAllMocks();
});
