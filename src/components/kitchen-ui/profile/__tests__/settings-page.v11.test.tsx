import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import SettingsPage from '@/pages/Settings';

// La page /settings choisit son interface : le Profil (chargé à la demande) ou les Réglages actuels.
let mockUiV2 = true;
jest.mock('@/hooks/useUiVersion', () => ({ useUiV2: () => mockUiV2 }));
jest.mock('@/hooks/useAuthenticatedUser', () => ({ useAuthenticatedUser: () => ({ id: 'A', email: 'a@example.invalid' }) }));
jest.mock('@/components/kitchen-ui/profile/ProfileScreen', () => ({ __esModule: true, default: ({ user }: { user: { id: string } }) => <h1>Profil de {user.id}</h1> }));
jest.mock('@/components/settings/SettingsShell', () => ({ __esModule: true, default: () => <p>Réglages actuels</p> }));
jest.mock('@/components/layout/KitchenPageHeader', () => ({ __esModule: true, default: ({ title }: { title: string }) => <h1>{title}</h1> }));

beforeAll(() => import('@/components/kitchen-ui/profile/ProfileScreen'), 30_000);

test('nouvelle interface : le Profil, avec le compte connecté', async () => {
  mockUiV2 = true;
  render(<MemoryRouter><SettingsPage /></MemoryRouter>);
  expect(await screen.findByRole('heading', { name: 'Profil de A' })).toBeInTheDocument();
  expect(screen.queryByText('Réglages actuels')).toBeNull();
});

test('interface actuelle : les Réglages, inchangés', () => {
  mockUiV2 = false;
  render(<MemoryRouter><SettingsPage /></MemoryRouter>);
  expect(screen.getByRole('heading', { name: 'Paramètres' })).toBeInTheDocument();
  expect(screen.getByText('Réglages actuels')).toBeInTheDocument();
});
