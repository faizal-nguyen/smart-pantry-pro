import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import SettingsPage from '@/pages/Settings';

// La page /settings ouvre le Profil, avec le compte connecté.
jest.mock('@/hooks/useAuthenticatedUser', () => ({ useAuthenticatedUser: () => ({ id: 'A', email: 'a@example.invalid' }) }));
jest.mock('@/components/kitchen-ui/profile/ProfileScreen', () => ({ __esModule: true, default: ({ user }: { user: { id: string } }) => <h1>Profil de {user.id}</h1> }));

test('le Profil, avec le compte connecté', () => {
  render(<MemoryRouter><SettingsPage /></MemoryRouter>);
  expect(screen.getByRole('heading', { name: 'Profil de A' })).toBeInTheDocument();
});
