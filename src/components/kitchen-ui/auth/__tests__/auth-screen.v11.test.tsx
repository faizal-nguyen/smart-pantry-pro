import { act, configure, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AuthScreen } from '../AuthScreen';

// Un titre change après l'animation de sortie du précédent : sous la charge de la suite complète, plus d'une seconde.
configure({ asyncUtilTimeout: 4000 });

// La connexion de la nouvelle interface : même serveur et même adresse de retour que l'écran actuel.
const mockSignIn = jest.fn();
const mockSignUp = jest.fn();
const mockReset = jest.fn();
let mockUser: { id: string } | null = null;
jest.mock('@/integrations/supabase/client', () => ({
  supabase: { auth: {
    signInWithPassword: (credentials: unknown) => mockSignIn(credentials),
    signUp: (credentials: unknown) => mockSignUp(credentials),
    resetPasswordForEmail: (address: string, options: unknown) => mockReset(address, options),
  } },
}));
jest.mock('@/hooks/useAuthenticatedUser', () => ({ useAuthSessionOptional: () => ({ user: mockUser, isLoading: false }) }));

function Where() {
  const location = useLocation();
  return <p>Arrivée sur {location.pathname}</p>;
}
const show = (path = '/auth?returnTo=%2Fkitchen%2Frecipes%2Fr1') => render(
  <MemoryRouter initialEntries={[path]}><Routes>
    <Route path="/auth" element={<AuthScreen />} />
    <Route path="*" element={<Where />} />
  </Routes></MemoryRouter>,
);
const email = () => screen.getByLabelText('E-mail');
const password = () => screen.getByLabelText('Mot de passe');
const fill = (address: string, secret: string) => {
  fireEvent.change(email(), { target: { value: address } });
  fireEvent.change(password(), { target: { value: secret } });
};

beforeEach(() => {
  jest.clearAllMocks();
  mockUser = null;
  mockSignIn.mockResolvedValue({ data: {}, error: null });
  mockSignUp.mockResolvedValue({ data: { user: { id: 'n' }, session: null }, error: null });
  mockReset.mockResolvedValue({ data: {}, error: null });
});

test('la connexion envoie l’e-mail sans espaces et ouvre l’adresse demandée', async () => {
  show();
  expect(screen.getByRole('heading', { level: 1, name: 'Bon retour en cuisine.' })).toBeInTheDocument();
  expect(email()).toHaveAttribute('autocomplete', 'username');
  expect(email()).toHaveAttribute('inputmode', 'email');
  expect(password()).toHaveAttribute('autocomplete', 'current-password');
  fill(' moi@exemple.fr ', 'secret1');
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Se connecter' })); });
  expect(mockSignIn).toHaveBeenCalledWith({ email: 'moi@exemple.fr', password: 'secret1' });
  expect(screen.getByText('Arrivée sur /kitchen/recipes/r1')).toBeInTheDocument();
});

test('un refus du serveur s’affiche en français et garde la saisie', async () => {
  mockSignIn.mockResolvedValueOnce({ data: {}, error: { message: 'Invalid login credentials' } });
  show();
  fill('moi@exemple.fr', 'mauvais');
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Se connecter' })); });
  expect(screen.getByRole('alert')).toHaveTextContent('E-mail ou mot de passe incorrect.');
  expect(screen.queryByText(/Invalid login/)).toBeNull();
  expect(email()).toHaveValue('moi@exemple.fr');
});

test('un réseau coupé donne un message clair, que le client rende l’erreur ou la lève', async () => {
  mockSignIn.mockResolvedValueOnce({ data: {}, error: { name: 'AuthRetryableFetchError', message: 'Load failed', status: 0 } });
  show();
  fill('moi@exemple.fr', 'secret1');
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Se connecter' })); });
  expect(screen.getByRole('alert')).toHaveTextContent('Hors ligne : vérifie ton réseau, puis réessaie.');
  mockSignIn.mockRejectedValueOnce(new TypeError('Failed to fetch'));
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Se connecter' })); });
  expect(screen.getByRole('alert')).toHaveTextContent('Hors ligne : vérifie ton réseau, puis réessaie.');
});

test('un champ à corriger est signalé sous lui et reçoit le focus, sans rien envoyer', async () => {
  show();
  fill('pas-une-adresse', 'secret1');
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Se connecter' })); });
  expect(mockSignIn).not.toHaveBeenCalled();
  expect(email()).toHaveAttribute('aria-invalid', 'true');
  expect(email()).toHaveAccessibleDescription('Cette adresse e-mail n’est pas valide.');
  expect(email()).toHaveFocus();
  fireEvent.change(email(), { target: { value: 'moi@exemple.fr' } });
  expect(email()).not.toHaveAttribute('aria-invalid');
});

test('l’erreur d’un champ qui a déjà le focus est annoncée', async () => {
  show();
  fill('moi@exemple.fr', 'abc');
  password().focus();
  await act(async () => { fireEvent.submit(password().closest('form')!); });
  expect(password()).toHaveFocus();
  expect(screen.getByText('Le mot de passe doit contenir au moins 6 caractères.', { selector: '[aria-live="polite"]' })).toBeInTheDocument();
});

test('« Suivant » sur l’e-mail passe au mot de passe sans rien signaler', () => {
  show();
  fireEvent.change(email(), { target: { value: 'moi@exemple.fr' } });
  fireEvent.keyDown(email(), { key: 'Enter' });
  expect(password()).toHaveFocus();
  expect(password()).not.toHaveAttribute('aria-invalid');
  expect(mockSignIn).not.toHaveBeenCalled();
});

test('deux appuis rapides n’envoient qu’une connexion', async () => {
  let resolve: (value: unknown) => void = () => undefined;
  mockSignIn.mockImplementationOnce(() => new Promise(done => { resolve = done; }));
  show();
  fill('moi@exemple.fr', 'secret1');
  const button = screen.getByRole('button', { name: 'Se connecter' });
  fireEvent.click(button);
  fireEvent.click(screen.getByRole('button', { name: 'Connexion…' }));
  expect(screen.getByRole('button', { name: 'Connexion…' })).toHaveAttribute('aria-busy', 'true');
  await act(async () => { resolve({ data: {}, error: null }); });
  expect(mockSignIn).toHaveBeenCalledTimes(1);
});

test('l’inscription envoie le lien de confirmation, puis ramène à la connexion avec l’adresse', async () => {
  show();
  fireEvent.click(screen.getByRole('button', { name: 'Inscription' }));
  expect(screen.getByRole('button', { name: 'Inscription' })).toHaveAttribute('aria-pressed', 'true');
  expect(password()).toHaveAttribute('autocomplete', 'new-password');
  expect(password()).toHaveAccessibleDescription('6 caractères minimum.');
  fill('nouveau@exemple.fr', 'secret1');
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Créer mon compte' })); });
  expect(mockSignUp).toHaveBeenCalledWith({
    email: 'nouveau@exemple.fr',
    password: 'secret1',
    options: { emailRedirectTo: `${window.location.origin}/auth?returnTo=%2Fkitchen%2Frecipes%2Fr1` },
  });
  const sent = screen.getByRole('heading', { level: 2, name: 'Lien envoyé à nouveau@exemple.fr' });
  expect(sent).toHaveFocus();
  expect(screen.queryByLabelText('Mot de passe')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'J’ai confirmé, me connecter' }));
  // Le titre change après une courte animation de sortie.
  expect(await screen.findByRole('heading', { level: 1, name: 'Bon retour en cuisine.' })).toBeInTheDocument();
  expect(email()).toHaveValue('nouveau@exemple.fr');
  expect(password()).toHaveValue('');
  expect(password()).toHaveFocus();
  expect(password()).toHaveAttribute('type', 'password');
});

test('les inscriptions fermées le disent', async () => {
  mockSignUp.mockResolvedValueOnce({ data: {}, error: { message: 'Signups not allowed for this instance' } });
  show();
  fireEvent.click(screen.getByRole('button', { name: 'Inscription' }));
  fill('nouveau@exemple.fr', 'secret1');
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Créer mon compte' })); });
  expect(screen.getByRole('alert')).toHaveTextContent('Les inscriptions sont fermées pour le moment.');
});

test('le mot de passe peut s’afficher', () => {
  show();
  const toggle = screen.getByRole('button', { name: 'Afficher le mot de passe' });
  expect(password()).toHaveAttribute('type', 'password');
  fireEvent.click(toggle);
  expect(toggle).toHaveAttribute('aria-pressed', 'true');
  expect(password()).toHaveAttribute('type', 'text');
});

test('le mot de passe affiché repart masqué à l’envoi, pour le trousseau', async () => {
  show();
  fill('moi@exemple.fr', 'secret1');
  fireEvent.click(screen.getByRole('button', { name: 'Afficher le mot de passe' }));
  let typeAtSend = '';
  mockSignIn.mockImplementationOnce(async () => { typeAtSend = password().getAttribute('type') ?? ''; return { data: {}, error: { message: 'Invalid login credentials' } }; });
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Se connecter' })); });
  expect(typeAtSend).toBe('password');
  expect(password()).toHaveAttribute('type', 'password');
});

test('le mot de passe affiché repart masqué au changement d’onglet', () => {
  show();
  fireEvent.click(screen.getByRole('button', { name: 'Afficher le mot de passe' }));
  fireEvent.click(screen.getByRole('button', { name: 'Inscription' }));
  expect(password()).toHaveAttribute('type', 'password');
});

test.each([
  ['/auth?returnTo=%2Fshopping%2Flist', '/shopping/list'],
  ['/auth?returnTo=https%3A%2F%2Fexemple.org', '/kitchen'],
  ['/auth?returnTo=%2F%2Fexemple.org', '/kitchen'],
  ['/auth', '/kitchen'],
])('une session déjà ouverte sur %s part vers %s', (path, arrival) => {
  mockUser = { id: 'A' };
  show(path);
  expect(screen.getByText(`Arrivée sur ${arrival}`)).toBeInTheDocument();
});

test('la politique de confidentialité reste accessible', () => {
  show();
  expect(screen.getByRole('link', { name: 'politique de confidentialité' })).toHaveAttribute('href', '/confidentialite');
});

test('« Mot de passe oublié ? » envoie un lien vers la page du nouveau mot de passe, puis ramène à la connexion', async () => {
  show();
  fireEvent.change(email(), { target: { value: 'moi@exemple.fr' } });
  fireEvent.click(screen.getByRole('button', { name: 'Mot de passe oublié ?' }));
  // Le titre prend le focus : VoiceOver annonce le changement d'écran, l'adresse déjà saisie reste.
  expect(await screen.findByRole('heading', { level: 1, name: 'Mot de passe oublié ?' })).toHaveFocus();
  expect(email()).toHaveValue('moi@exemple.fr');
  expect(screen.queryByLabelText('Mot de passe')).toBeNull();
  expect(screen.queryByRole('group', { name: 'Connexion ou inscription' })).toBeNull();
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Envoyer le lien' })); });
  expect(mockReset).toHaveBeenCalledWith('moi@exemple.fr', { redirectTo: `${window.location.origin}/auth/nouveau-mot-de-passe` });
  const sent = screen.getByRole('heading', { level: 2, name: 'Lien demandé pour moi@exemple.fr' });
  expect(sent).toHaveFocus();
  expect(screen.getByText(/Si un compte existe avec cette adresse/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Retour à la connexion' }));
  expect(await screen.findByRole('heading', { level: 1, name: 'Bon retour en cuisine.' })).toBeInTheDocument();
  expect(password()).toHaveFocus();
});

test('la demande de lien vérifie l’e-mail et traduit les refus', async () => {
  show('/auth?oubli=1');
  expect(screen.getByRole('heading', { level: 1, name: 'Mot de passe oublié ?' })).toBeInTheDocument();
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Envoyer le lien' })); });
  expect(mockReset).not.toHaveBeenCalled();
  expect(email()).toHaveAccessibleDescription('Indique ton e-mail.');
  mockReset.mockResolvedValueOnce({ data: {}, error: { code: 'over_request_rate_limit', message: 'Request rate limit reached' } });
  fireEvent.change(email(), { target: { value: 'moi@exemple.fr' } });
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Envoyer le lien' })); });
  expect(screen.getByRole('alert')).toHaveTextContent(/Trop de tentatives/);
  fireEvent.click(screen.getByRole('button', { name: 'Retour à la connexion' }));
  expect(await screen.findByRole('heading', { level: 1, name: 'Bon retour en cuisine.' })).toBeInTheDocument();
});

test('« Mot de passe oublié ? » n’est proposé qu’à la connexion', () => {
  show();
  fireEvent.click(screen.getByRole('button', { name: 'Inscription' }));
  expect(screen.queryByRole('button', { name: 'Mot de passe oublié ?' })).toBeNull();
});

test('une demande répétée pour la même adresse répond comme un envoi : le message ne dit pas si le compte existe', async () => {
  show('/auth?oubli=1');
  expect(screen.getByRole('heading', { level: 1, name: 'Mot de passe oublié ?' })).not.toHaveFocus();
  mockReset.mockResolvedValueOnce({ data: {}, error: { code: 'over_email_send_rate_limit', message: 'For security purposes, you can only request this after 42 seconds.' } });
  fireEvent.change(email(), { target: { value: 'moi@exemple.fr' } });
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Envoyer le lien' })); });
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.getByRole('heading', { level: 2, name: 'Lien demandé pour moi@exemple.fr' })).toHaveFocus();
});

test('la demande de lien ne rappelle pas la politique d’inscription ; la connexion, si', async () => {
  show('/auth?oubli=1');
  expect(screen.queryByRole('link', { name: 'politique de confidentialité' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Retour à la connexion' }));
  expect(await screen.findByRole('link', { name: 'politique de confidentialité' })).toBeInTheDocument();
});
