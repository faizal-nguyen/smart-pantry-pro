import { Fragment } from 'react';
import { act, configure, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { NewPasswordScreen } from '../NewPasswordScreen';
import { isRecoveryPending, noteRecoveryFromUrl } from '../recoveryFlag';

// Un titre change après l'animation de sortie du précédent : sous la charge de la suite complète, plus d'une seconde.
configure({ asyncUtilTimeout: 4000 });

// Le nouveau mot de passe, depuis le lien reçu par e-mail.
const mockUpdate = jest.fn();
const mockSignOut = jest.fn();
let mockSession: { user: { id: string; email: string } | null; isLoading: boolean } = { user: null, isLoading: false };
jest.mock('@/integrations/supabase/client', () => ({
  supabase: { auth: {
    updateUser: (attributes: unknown) => mockUpdate(attributes),
    signOut: (options: unknown) => mockSignOut(options),
  } },
}));
jest.mock('@/hooks/useAuthenticatedUser', () => ({ useAuthSessionOptional: () => mockSession }));

const LINK = '#access_token=jeton&refresh_token=suite&expires_in=3600&type=recovery';
const ME = { id: 'A', email: 'moi@exemple.fr' };

function Where() {
  const location = useLocation();
  return <p>Arrivée sur {location.pathname}{location.search}</p>;
}
/** `account` imite le fournisseur de session, qui remonte tout l'écran quand l'utilisateur change. */
const tree = (account = 'signed-out') => (
  <Fragment key={account}>
    <MemoryRouter initialEntries={['/auth/nouveau-mot-de-passe']}><Routes>
      <Route path="/auth/nouveau-mot-de-passe" element={<NewPasswordScreen />} />
      <Route path="*" element={<Where />} />
    </Routes></MemoryRouter>
  </Fragment>
);
/** Ouvert par un lien valide, la session déjà lue par le client (qui a effacé les jetons de l'adresse). */
const showFromLink = () => {
  noteRecoveryFromUrl(LINK);
  mockSession = { user: ME, isLoading: false };
  return render(tree('A'));
};
const field = () => screen.getByLabelText('Nouveau mot de passe');
const atAddress = (address: string) => window.history.replaceState(null, '', address);

beforeEach(() => {
  jest.clearAllMocks();
  sessionStorage.clear();
  atAddress('/auth/nouveau-mot-de-passe');
  mockSession = { user: null, isLoading: false };
  mockUpdate.mockResolvedValue({ data: {}, error: null });
  mockSignOut.mockResolvedValue({ error: null });
});

test('le lien est lu, la session arrive : le formulaire s’affiche et son titre est annoncé', () => {
  atAddress(`/auth/nouveau-mot-de-passe${LINK}`);
  noteRecoveryFromUrl(window.location.hash);
  mockSession = { user: null, isLoading: true };
  const view = render(tree());
  expect(screen.getByRole('heading', { level: 1, name: 'Un instant…' })).toBeInTheDocument();
  expect(screen.queryByLabelText('Nouveau mot de passe')).toBeNull();
  // Le client a lu les jetons, effacé l'adresse, ouvert la session : le fournisseur remonte l'écran.
  atAddress('/auth/nouveau-mot-de-passe');
  mockSession = { user: ME, isLoading: false };
  view.rerender(tree('A'));
  const title = screen.getByRole('heading', { level: 1, name: 'Nouveau mot de passe.' });
  expect(title).toHaveFocus();
  expect(screen.getByText('Choisis-en un nouveau pour moi@exemple.fr.')).toBeInTheDocument();
  expect(field()).toHaveAttribute('autocomplete', 'new-password');
  expect(document.querySelector('input[autocomplete="username"]')).toHaveValue('moi@exemple.fr');
});

test('le nouveau mot de passe s’enregistre, la récupération est close, puis la cuisine s’ouvre', async () => {
  showFromLink();
  fireEvent.change(field(), { target: { value: 'nouveau1' } });
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' })); });
  expect(mockUpdate).toHaveBeenCalledWith({ password: 'nouveau1' });
  expect(await screen.findByRole('heading', { level: 1, name: 'C’est fait.' })).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 2, name: 'Mot de passe enregistré pour moi@exemple.fr' })).toHaveFocus();
  expect(isRecoveryPending()).toBe(false);
  fireEvent.click(screen.getByRole('button', { name: 'Ouvrir ma cuisine' }));
  expect(screen.getByText('Arrivée sur /kitchen')).toBeInTheDocument();
});

test('un mot de passe trop court ou identique à l’ancien est refusé avec son explication', async () => {
  showFromLink();
  fireEvent.change(field(), { target: { value: 'abc' } });
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' })); });
  expect(mockUpdate).not.toHaveBeenCalled();
  expect(field()).toHaveFocus();
  expect(field()).toHaveAccessibleDescription('Le mot de passe doit contenir au moins 6 caractères.');
  mockUpdate.mockResolvedValueOnce({ data: {}, error: { code: 'same_password', message: 'New password should be different from the old password.' } });
  fireEvent.change(field(), { target: { value: 'ancien12' } });
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' })); });
  expect(screen.getByRole('alert')).toHaveTextContent('Choisis un mot de passe différent de l’ancien.');
  expect(isRecoveryPending()).toBe(true);
});

test('une session ordinaire, sans lien (adresse tapée, retour arrière), ne voit pas le formulaire', () => {
  mockSession = { user: ME, isLoading: false };
  render(tree('A'));
  expect(screen.getByText('Arrivée sur /kitchen')).toBeInTheDocument();
});

test('un lien expiré le dit, annonce son titre et propose d’en recevoir un nouveau', () => {
  atAddress('/auth/nouveau-mot-de-passe#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired');
  render(tree());
  expect(screen.getByRole('heading', { level: 1, name: 'Ce lien a expiré.' })).toHaveFocus();
  expect(screen.queryByLabelText('Nouveau mot de passe')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Recevoir un nouveau lien' }));
  expect(screen.getByText('Arrivée sur /auth?oubli=1')).toBeInTheDocument();
});

test('sans session ni jetons (lien déjà servi), la page propose un nouveau lien', () => {
  render(tree());
  expect(screen.getByRole('heading', { level: 1, name: 'Ce lien ne fonctionne plus.' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Recevoir un nouveau lien' })).toBeInTheDocument();
});

test('les jetons encore dans l’adresse sans session : le réseau a manqué, on peut réessayer', () => {
  atAddress(`/auth/nouveau-mot-de-passe${LINK}`);
  render(tree());
  expect(screen.getByRole('heading', { level: 1, name: 'Pas de réseau.' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Réessayer' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Recevoir un nouveau lien' })).toBeNull();
});

test('une session perdue en route mène à l’écran du lien expiré, avec sa sortie', async () => {
  mockUpdate.mockResolvedValueOnce({ data: {}, error: { name: 'AuthSessionMissingError', message: 'Auth session missing!' } });
  showFromLink();
  fireEvent.change(field(), { target: { value: 'nouveau1' } });
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' })); });
  expect(await screen.findByRole('heading', { level: 1, name: 'Ce lien a expiré.' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Recevoir un nouveau lien' })).toBeInTheDocument();
});

test('« Annuler et me déconnecter » ferme la session sur cet appareil ; hors ligne, rien n’est perdu', async () => {
  showFromLink();
  mockSignOut.mockResolvedValueOnce({ error: { name: 'AuthRetryableFetchError', message: 'Failed to fetch' } });
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Annuler et me déconnecter' })); });
  expect(mockSignOut).toHaveBeenCalledWith({ scope: 'local' });
  expect(screen.getByRole('alert')).toHaveTextContent('Hors ligne');
  expect(isRecoveryPending()).toBe(true);
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Annuler et me déconnecter' })); });
  expect(screen.getByText('Arrivée sur /auth')).toBeInTheDocument();
  expect(isRecoveryPending()).toBe(false);
});
