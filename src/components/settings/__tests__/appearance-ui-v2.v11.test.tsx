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

test("l'interrupteur active la nouvelle interface, et le choix du thème attend son thème sombre", () => {
  render(<AppearanceSection />);
  const toggle = screen.getByRole('switch', { name: 'Nouvelle interface (aperçu)' });
  expect(toggle).toHaveAttribute('aria-checked', 'false');
  expect(screen.getByRole('radio', { name: 'Sombre' })).toBeEnabled();

  fireEvent.click(toggle);
  expect(toggle).toHaveAttribute('aria-checked', 'true');
  expect(localStorage.getItem('kitchen-ui-version')).toBe('v2');
  expect(screen.getByRole('radio', { name: 'Sombre' })).toBeDisabled();
  expect(screen.getByText(/La nouvelle interface existe pour l’instant en clair/)).toBeInTheDocument();

  fireEvent.click(toggle);
  expect(localStorage.getItem('kitchen-ui-version')).toBe('v1');
});
