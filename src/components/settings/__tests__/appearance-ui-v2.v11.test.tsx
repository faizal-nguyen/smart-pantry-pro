import { fireEvent, render, screen } from '@testing-library/react';
import AppearanceSection from '../AppearanceSection';

// Refonte 2026-12-08 : l'interrupteur de la nouvelle interface, dans Profil → Apparence.
jest.mock('sonner', () => ({ toast: jest.fn() }));
jest.mock('@/hooks/useAccessibility', () => ({
  useAccessibility: () => ({ settings: { reducedMotion: false, highContrast: false, largeText: false, forcedColors: false } }),
}));

beforeEach(() => {
  localStorage.clear();
  document.documentElement.className = '';
});

test("la nouvelle interface est allumée par défaut ; l'éteindre rend l'ancienne", () => {
  render(<AppearanceSection />);
  const toggle = screen.getByRole('switch', { name: 'Nouvelle interface' });
  expect(toggle).toHaveAttribute('aria-checked', 'true');

  fireEvent.click(toggle);
  expect(toggle).toHaveAttribute('aria-checked', 'false');
  expect(localStorage.getItem('kitchen-ui-version')).toBe('v1');

  fireEvent.click(toggle);
  expect(localStorage.getItem('kitchen-ui-version')).toBe('v2');
});

test('le thème se choisit aussi dans la nouvelle interface (thème sombre du 2026-12-11)', () => {
  render(<AppearanceSection />);
  const dark = screen.getByRole('radio', { name: 'Sombre' });
  expect(dark).toBeEnabled();
  fireEvent.click(dark);
  expect(localStorage.getItem('theme')).toBe('dark');
  expect(document.documentElement).toHaveClass('dark');
  expect(screen.queryByText(/existe pour l’instant en clair/)).toBeNull();
});
