import { fireEvent, render, screen } from '@testing-library/react';
import { useTheme } from '../useTheme';

// Thème sombre 2026-12-11 : la nouvelle interface suit la même préférence que l'ancienne.
jest.mock('@/lib/uiVersion', () => ({ ...jest.requireActual('@/lib/uiVersion'), readUiVersion: () => 'v2' }));

function Probe() {
  const { theme, toggleTheme } = useTheme();
  return <button type="button" onClick={toggleTheme}>Thème : {theme}</button>;
}

function deviceDark(matches: boolean) {
  const media = {
    matches, media: '(prefers-color-scheme: dark)', onchange: null, addListener: jest.fn(), removeListener: jest.fn(),
    addEventListener: jest.fn(), removeEventListener: jest.fn(), dispatchEvent: jest.fn(),
  };
  jest.spyOn(window, 'matchMedia').mockReturnValue(media as unknown as MediaQueryList);
}

let bar: HTMLMetaElement;
beforeEach(() => {
  localStorage.clear();
  document.documentElement.className = '';
  bar = document.createElement('meta');
  bar.setAttribute('name', 'theme-color');
  document.head.appendChild(bar);
});
afterEach(() => {
  bar.remove();
  jest.restoreAllMocks();
});

test('sans choix, la nouvelle interface suit l’appareil : sombre, avec une barre noire', () => {
  deviceDark(true);
  render(<Probe />);
  expect(screen.getByRole('button', { name: 'Thème : dark' })).toBeInTheDocument();
  expect(document.documentElement).toHaveClass('dark');
  expect(bar).toHaveAttribute('content', '#000000');
});

test('un choix fait dans l’application l’emporte, et la barre suit', () => {
  deviceDark(true);
  localStorage.setItem('theme', 'light');
  render(<Probe />);
  expect(document.documentElement).not.toHaveClass('dark');
  expect(bar).toHaveAttribute('content', '#ffffff');
  fireEvent.click(screen.getByRole('button', { name: 'Thème : light' }));
  expect(screen.getByRole('button', { name: 'Thème : dark' })).toBeInTheDocument();
  expect(localStorage.getItem('theme')).toBe('dark');
  expect(bar).toHaveAttribute('content', '#000000');
});
