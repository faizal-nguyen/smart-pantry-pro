import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { BookOpen, Home, MessageCircle, Package, ShoppingCart } from 'lucide-react';
import type { NavigationItem } from '@/components/navigation/NavigationHub';
import { KitchenTabBar } from '../KitchenTabBar';

// Refonte 2026-12-08 : la barre d'onglets en verre du prototype, branchée sur la navigation de l'app.
const item = (id: string, label: string, path: string, icon: NavigationItem['icon'], badge?: number): NavigationItem =>
  ({ id, label, path, icon, description: '', isMainSection: true, badge }) as NavigationItem;

const NAV: NavigationItem[] = [
  item('today', 'Aujourd’hui', '/kitchen', Home),
  item('kitchen', 'Recettes', '/kitchen/recipes', BookOpen),
  item('pantry', 'Mon stock', '/pantry/inventory', Package, 3),
  item('shopping', 'Courses', '/shopping/list', ShoppingCart, 140),
  item('assistant', 'Assistant', '/assistant', MessageCircle),
];

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <KitchenTabBar items={NAV} />
    </MemoryRouter>,
  );
}

test('les cinq onglets mènent aux écrans de la boucle, avec les noms du prototype', () => {
  renderAt('/kitchen');
  const nav = screen.getByRole('navigation', { name: 'Navigation principale' });
  const links = within(nav).getAllByRole('link');
  expect(links.map((link) => link.getAttribute('href'))).toEqual([
    '/kitchen', '/kitchen/recipes', '/pantry/inventory', '/shopping/list', '/assistant',
  ]);
  expect(within(nav).getByRole('link', { name: 'Aujourd’hui' })).toHaveAttribute('aria-current', 'page');
});

test("l'onglet de l'écran ouvert est marqué, y compris sur un écran enfant", () => {
  renderAt('/pantry/inventory/review');
  expect(screen.getByRole('link', { name: 'Stock, 3 à utiliser bientôt' })).toHaveAttribute('aria-current', 'page');
  expect(screen.getByRole('link', { name: 'Aujourd’hui' })).not.toHaveAttribute('aria-current');
});

test('les compteurs se lisent avec leur sens, et au-delà de 99 la pastille affiche 99+', () => {
  renderAt('/kitchen');
  expect(screen.getByRole('link', { name: 'Courses, 140 à acheter' })).toBeInTheDocument();
  expect(screen.getByText('99+')).toBeInTheDocument();
});

test("la barre réserve sa hauteur en bas de l'écran, et rien quand elle est masquée (à partir de 900 px)", () => {
  const root = document.documentElement;
  const rect = jest.spyOn(HTMLElement.prototype, 'getBoundingClientRect');
  rect.mockReturnValue({ top: 0, height: 0 } as DOMRect);
  const hidden = renderAt('/kitchen');
  expect(root.style.getPropertyValue('--mobile-nav-total-height')).toBe('0px');
  hidden.unmount();
  expect(root.style.getPropertyValue('--mobile-nav-total-height')).toBe('');

  rect.mockReturnValue({ top: window.innerHeight - 78, height: 64 } as DOMRect);
  renderAt('/kitchen');
  expect(root.style.getPropertyValue('--mobile-nav-total-height')).toBe('78px');
  rect.mockRestore();
});
