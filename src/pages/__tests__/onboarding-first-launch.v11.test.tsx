import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import OnboardingPage from '../OnboardingPage';

// La page /onboarding de la nouvelle interface : elle attend la session, puis ouvre l'accueil du bon compte.
let mockSession: { user: { id: string } | null; isLoading: boolean } = { user: null, isLoading: true };
jest.mock('@/hooks/useUiVersion', () => ({ useUiV2: () => true }));
jest.mock('@/hooks/useAuthenticatedUser', () => ({ useAuthSessionOptional: () => mockSession }));
jest.mock('@/integrations/supabase/client', () => ({ supabase: { auth: {} } }));
// L'ancien parcours n'est pas rendu ici.
jest.mock('@/hooks/useOnboarding', () => ({ useOnboarding: () => ({ state: {}, startOnboarding: jest.fn() }) }));
jest.mock('@/components/onboarding', () => ({ OnboardingFlow: () => null }));
jest.mock('@/components/kitchen-ui/onboarding/OnboardingScreen', () => ({
  OnboardingScreen: ({ owner }: { owner: string }) => <p>Accueil de {owner}</p>,
}));

function Auth() {
  const location = useLocation();
  return <p>Connexion {location.search}</p>;
}
const show = () => render(<MemoryRouter initialEntries={['/onboarding']}><Routes>
  <Route path="/onboarding" element={<OnboardingPage />} />
  <Route path="/auth" element={<Auth />} />
</Routes></MemoryRouter>);

test('pendant la lecture de la session, rien ne s’ouvre', () => {
  mockSession = { user: null, isLoading: true };
  show();
  expect(screen.queryByText(/Accueil de/)).toBeNull();
  expect(screen.queryByText(/Connexion/)).toBeNull();
});

test('sans compte, la connexion s’ouvre et revient ensuite à l’accueil', () => {
  mockSession = { user: null, isLoading: false };
  show();
  expect(screen.getByText('Connexion ?returnTo=%2Fonboarding')).toBeInTheDocument();
});

test('avec un compte, l’accueil s’ouvre pour ce compte', () => {
  mockSession = { user: { id: 'A' }, isLoading: false };
  show();
  expect(screen.getByText('Accueil de A')).toBeInTheDocument();
});
