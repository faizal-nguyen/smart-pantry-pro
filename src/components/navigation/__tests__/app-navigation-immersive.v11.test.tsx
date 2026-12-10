import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { User } from '@supabase/supabase-js';
import { AppNavigation } from '../AppNavigation';

let mockUiV2 = true;
jest.mock('@/hooks/useUiVersion', () => ({ useUiV2: () => mockUiV2 }));
jest.mock('@/hooks/useNavCounts', () => ({ useNavCounts: () => ({ expiringSoonCount: 0, shoppingOpenCount: 0 }) }));
jest.mock('../RoutineHeader', () => ({ __esModule: true, default: ({ hidden }: { hidden?: boolean }) => <header hidden={hidden}>Barre du haut</header> }));
jest.mock('../MobileNavigation', () => ({ __esModule: true, default: () => <nav aria-label="Navigation actuelle" /> }));
jest.mock('@/components/kitchen-ui/KitchenTabBar', () => ({ KitchenTabBar: () => <nav aria-label="Onglets" /> }));

const user = { id: 'owner-a' } as User;
const shell = (path: string) => render(<MemoryRouter initialEntries={[path]}><AppNavigation user={user}><p>Contenu</p></AppNavigation></MemoryRouter>);

// Refonte 2026-12-10 : le mode cuisine de la nouvelle interface prend tout l'écran ; l'interface actuelle ne change pas.
describe('la coquille autour du mode cuisine', () => {
  beforeEach(() => { mockUiV2 = true; });

  test('nouvelle interface, en cuisine : ni barre du haut ni barre d’onglets', async () => {
    const { container } = shell('/kitchen/cooking/session-a');
    expect(container.querySelector('header')).toHaveAttribute('hidden');
    expect(screen.queryByRole('navigation', { name: 'Onglets' })).toBeNull();
    expect(screen.getByText('Contenu')).toBeTruthy();
  });

  test('nouvelle interface, ailleurs : les deux barres restent', async () => {
    const { container } = shell('/kitchen/recipes/abc');
    expect(container.querySelector('header')).not.toHaveAttribute('hidden');
    expect(await screen.findByRole('navigation', { name: 'Onglets' })).toBeTruthy();
  });

  test('interface actuelle, en cuisine : la barre du haut et sa navigation restent', () => {
    mockUiV2 = false;
    const { container } = shell('/kitchen/cooking/session-a');
    expect(container.querySelector('header')).not.toHaveAttribute('hidden');
    expect(screen.getByRole('navigation', { name: 'Navigation actuelle' })).toBeTruthy();
  });
});
