import { fireEvent, render, screen } from '@testing-library/react';
import AppearanceSection from '../AppearanceSection';

// Profil → Apparence : le thème ; l'interrupteur de l'ancienne interface est retiré (2026-12-12).
jest.mock('sonner', () => ({ toast: jest.fn() }));
jest.mock('@/hooks/useAccessibility', () => ({
  useAccessibility: () => ({ settings: { reducedMotion: false, highContrast: false, largeText: false, forcedColors: false } }),
}));

beforeEach(() => {
  localStorage.clear();
  document.documentElement.className = '';
});

test("l'ancienne interface ne se rallume plus depuis les réglages", () => {
  render(<AppearanceSection />);
  expect(screen.queryByRole('switch')).toBeNull();
  expect(screen.queryByText(/ancienne interface|Nouvelle interface/)).toBeNull();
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

test('la rubrique ne répète pas « Apparence » : le grand titre du Profil le porte (2026-12-12)', () => {
  render(<AppearanceSection />);
  expect(screen.queryByRole('heading', { name: /Apparence/ })).toBeNull();
  expect(screen.queryByText(/confort visuel/)).toBeNull();
  // Le seul titre de la rubrique vient juste sous le grand titre.
  expect(screen.getByRole('heading', { level: 2, name: 'Préférences système détectées' })).toBeInTheDocument();
});
