import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Auth from '../Auth';

// La page /auth : la connexion, et sous `?oubli=1` une nouvelle demande de lien.
jest.mock('@/integrations/supabase/client', () => ({ supabase: { auth: {} } }));
jest.mock('@/hooks/useAuthenticatedUser', () => ({ useAuthSessionOptional: () => ({ user: null, isLoading: false }) }));

const show = (address = '/auth') => render(<MemoryRouter initialEntries={[address]}><Auth /></MemoryRouter>);

test('la page ouvre la connexion', () => {
  show();
  expect(screen.getByRole('heading', { level: 1, name: 'Bon retour en cuisine.' })).toBeInTheDocument();
});

test('une nouvelle demande de lien ouvre « Mot de passe oublié ? »', () => {
  show('/auth?oubli=1');
  expect(screen.getByRole('heading', { level: 1, name: 'Mot de passe oublié ?' })).toBeInTheDocument();
});
