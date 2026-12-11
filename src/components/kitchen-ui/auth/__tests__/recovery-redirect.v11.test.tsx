import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { useRecoveryRedirect } from '../useRecoveryRedirect';
import { isRecoveryPending, noteRecoveryFromUrl } from '../recoveryFlag';

// L'onglet ouvert par un lien de réinitialisation reste sur la page du nouveau mot de passe ; les autres non.
let mockSession: { user: { id: string } | null; isLoading: boolean } = { user: null, isLoading: false };
jest.mock('@/hooks/useAuthenticatedUser', () => ({ useAuthSessionOptional: () => mockSession }));

function Page({ name }: { name: string }) {
  const location = useLocation();
  // La clé change à chaque navigation, même vers la même adresse.
  return <p>{name} · {location.key}</p>;
}
function Root() {
  useRecoveryRedirect();
  return (
    <Routes>
      <Route path="/kitchen" element={<Page name="Aujourd’hui" />} />
      <Route path="/auth/nouveau-mot-de-passe" element={<Page name="Nouveau mot de passe" />} />
    </Routes>
  );
}
const show = (address: string) => render(<MemoryRouter initialEntries={[address]}><Root /></MemoryRouter>);

beforeEach(() => {
  sessionStorage.clear();
  mockSession = { user: { id: 'A' }, isLoading: false };
});

test('un onglet ouvert par le lien, renvoyé ailleurs par le serveur, revient à la page du nouveau mot de passe', () => {
  noteRecoveryFromUrl('#access_token=jeton&type=recovery');
  show('/kitchen');
  expect(screen.getByText(/^Nouveau mot de passe ·/)).toBeInTheDocument();
});

test('déjà sur la page : aucune navigation', () => {
  noteRecoveryFromUrl('#access_token=jeton&type=recovery');
  show('/auth/nouveau-mot-de-passe');
  expect(screen.getByText('Nouveau mot de passe · default')).toBeInTheDocument();
});

test('un autre onglet, sans lien, reste où il est', () => {
  show('/kitchen');
  expect(screen.getByText('Aujourd’hui · default')).toBeInTheDocument();
});

test('sans session une fois la lecture finie, l’indicateur est effacé ; pendant la lecture, il est gardé', () => {
  noteRecoveryFromUrl('#access_token=jeton&type=recovery');
  mockSession = { user: null, isLoading: true };
  const view = show('/kitchen');
  expect(isRecoveryPending()).toBe(true);
  view.unmount();
  mockSession = { user: null, isLoading: false };
  show('/kitchen');
  expect(isRecoveryPending()).toBe(false);
});
