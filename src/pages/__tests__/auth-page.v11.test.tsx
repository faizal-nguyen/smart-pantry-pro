import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Auth from '../Auth';

// La page /auth choisit l'écran selon l'interface : la nouvelle par défaut, l'actuelle tant qu'elle est choisie.
let mockV2 = true;
jest.mock('@/hooks/useUiVersion', () => ({ useUiV2: () => mockV2 }));
jest.mock('@/integrations/supabase/client', () => ({ supabase: { auth: {} } }));
jest.mock('@/hooks/useAuthenticatedUser', () => ({ useAuthSessionOptional: () => ({ user: null, isLoading: false }) }));

const show = (address = '/auth') => render(<MemoryRouter initialEntries={[address]}><Auth /></MemoryRouter>);

test('la nouvelle interface ouvre la nouvelle connexion', () => {
  mockV2 = true;
  show();
  expect(screen.getByRole('heading', { level: 1, name: 'Bon retour en cuisine.' })).toBeInTheDocument();
});

test('l’ancienne interface garde l’écran actuel', () => {
  mockV2 = false;
  show();
  expect(screen.getByLabelText('Email')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Se connecter' })).toBeInTheDocument();
  expect(screen.queryByRole('heading', { level: 1, name: 'Bon retour en cuisine.' })).toBeNull();
});

test('une nouvelle demande de lien ouvre la nouvelle connexion, même dans l’ancienne interface', () => {
  mockV2 = false;
  show('/auth?oubli=1');
  expect(screen.getByRole('heading', { level: 1, name: 'Mot de passe oublié ?' })).toBeInTheDocument();
});
