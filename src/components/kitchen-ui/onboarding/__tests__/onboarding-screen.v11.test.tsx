import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { emptyNutritionProfile, type NutritionProfileSettings } from '@smart/shared';
import { ApiError } from '@/lib/apiError';
import { OnboardingScreen } from '../OnboardingScreen';
import { FirstLaunchGate } from '../FirstLaunchGate';
import { forgetFirstLaunch, ONBOARDING_KEY } from '../firstLaunchStorage';

// PRP V11-08 D7 et décisions du 2026-12-10 : premier lancement, accord et aiguillage des comptes neufs.
const mockSave = jest.fn();
const mockRefetch = jest.fn();
const mockAbandon = jest.fn();
const mockPending = jest.fn();
let mockRead: { profile: unknown; legacyServerPresent: boolean } | undefined;
let mockIsError = false;
let mockV2 = true;

jest.mock('@/services/nutritionProfile', () => ({
  abandonConflictedProfileWrite: (owner: string) => mockAbandon(owner),
  pendingProfileWrite: (owner: string) => mockPending(owner),
}));
jest.mock('@/hooks/useNutritionProfile', () => ({
  useNutritionProfile: () => ({ owner: 'A', data: mockRead, isError: mockIsError, isFetching: false, save: mockSave, refetch: mockRefetch }),
}));
jest.mock('@/hooks/useUiVersion', () => ({ useUiV2: () => mockV2 }));
jest.mock('@/integrations/supabase/client', () => ({ supabase: { auth: {} } }));

function profile(origin = 'empty', version = 0, settings: NutritionProfileSettings = emptyNutritionProfile()) {
  return { user_id: 'A', version, schema_version: 1, settings, origin, updated_at: null };
}
const KEY = `v10-routine:A:${ONBOARDING_KEY}`;
const stored = () => JSON.parse(localStorage.getItem(KEY) ?? 'null');
const keep = (value: unknown) => localStorage.setItem(KEY, JSON.stringify(value));
const atLastStep = (answers: Record<string, unknown> = {}) =>
  keep({ status: 'in_progress', step: 'first-stock', answers: { people: 2, tastes: [], devices: [], ...answers } });

beforeEach(() => {
  jest.clearAllMocks();
  jest.restoreAllMocks();
  forgetFirstLaunch('A');
  localStorage.clear();
  mockIsError = false;
  mockV2 = true;
  mockPending.mockReturnValue(null);
  mockRead = { profile: profile(), legacyServerPresent: false };
  mockSave.mockImplementation(async (settings: NutritionProfileSettings, version: number) =>
    ({ applied_version: version + 1, profile: profile('explicit', version + 1, settings) }));
});

const routes = (
  <Routes>
    <Route path="/onboarding" element={<OnboardingScreen owner="A" />} />
    <Route path="/kitchen" element={<><FirstLaunchGate owner="A" /><p>Aujourd’hui</p></>} />
    <Route path="/kitchen/recipes/:id" element={<><FirstLaunchGate owner="A" /><p>Fiche recette</p></>} />
    <Route path="/shopping/ticket" element={<p>Scan du ticket</p>} />
  </Routes>
);
const show = (path = '/onboarding') => render(<MemoryRouter initialEntries={[path]}>{routes}</MemoryRouter>);
const next = (name: RegExp | string = /^(C’est parti|Continuer)$/) => fireEvent.click(screen.getByRole('button', { name }));
const saveLater = () => fireEvent.click(screen.getByRole('button', { name: 'Enregistrer, je scannerai plus tard' }));

test('le parcours avance étape par étape, donne le focus au titre, garde chaque réponse et la reprend à son étape', () => {
  const view = show();
  expect(screen.getByRole('heading', { level: 1, name: /Ta cuisine/ })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Étape précédente' })).toBeNull();
  next();
  const household = screen.getByRole('heading', { level: 1, name: 'Combien êtes-vous à la maison ?' });
  expect(household).toHaveFocus();
  expect(screen.getByText('Étape 2 sur 5')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Étape précédente' })).toBeEnabled();
  fireEvent.click(screen.getByRole('button', { name: 'Une personne de plus' }));
  expect(screen.getByText('3 personnes')).toBeInTheDocument();
  next();
  fireEvent.click(screen.getByRole('button', { name: 'Sans porc' }));
  expect(screen.getByRole('button', { name: 'Sans porc' })).toHaveAttribute('aria-pressed', 'true');
  next();
  expect(screen.getByRole('button', { name: 'Passer cette étape' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /^Wok$/ }));
  expect(screen.getByRole('button', { name: 'Continuer avec 1 appareil' })).toBeInTheDocument();
  expect(stored()).toEqual({ status: 'in_progress', step: 'kitchen', answers: { people: 3, tastes: ['no-pork'], devices: ['wok'] } });

  // Fermé puis rouvert : l'accueil reprend à « Ta cuisine », pas au début.
  view.unmount();
  show();
  expect(screen.getByRole('heading', { level: 1, name: 'Qu’est-ce qu’il y a dans ta cuisine ?' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /^Wok$/ })).toHaveAttribute('aria-pressed', 'true');
});

test('le nombre de personnes part du profil, garde le focus à sa borne et s’enregistre même sans y toucher', async () => {
  mockRead = { profile: profile('explicit', 3, { ...emptyNutritionProfile(), consent: true, usualServings: 8 }), legacyServerPresent: false };
  keep({ status: 'in_progress', step: 'household', answers: { people: null, tastes: [], devices: [] } });
  show();
  expect(screen.getByText('8 personnes')).toBeInTheDocument();
  const more = screen.getByRole('button', { name: 'Une personne de plus' });
  more.focus();
  fireEvent.click(more);
  expect(more).toHaveAttribute('aria-disabled', 'true');
  expect(more).toHaveFocus();
  expect(screen.getByText('8 personnes')).toBeInTheDocument();
  next();
  fireEvent.click(screen.getByRole('button', { name: 'Rapide en semaine' }));
  next();
  next('Passer cette étape');
  expect(screen.getByRole('region', { name: 'J’enregistre dans ton profil' })).toHaveTextContent('Portions pour 8 personnes');
  saveLater();
  await screen.findByText('Aujourd’hui');
  expect(mockSave.mock.calls[0][0]).toMatchObject({ usualServings: 8, goals: ['quick'] });
});

test('sans nouvelle réponse, le profil déjà enregistré n’est pas réécrit', async () => {
  mockRead = { profile: profile('explicit', 3, { ...emptyNutritionProfile(), consent: true, usualServings: 4 }), legacyServerPresent: false };
  keep({ status: 'in_progress', step: 'first-stock', answers: { people: null, tastes: [], devices: [] } });
  show();
  saveLater();
  expect(await screen.findByText('Aujourd’hui')).toBeInTheDocument();
  expect(mockSave).not.toHaveBeenCalled();
  expect(stored().status).toBe('completed');
});

test('« Passer l’accueil » quitte sans toucher au profil et ne le propose plus', () => {
  show();
  fireEvent.click(screen.getByRole('button', { name: 'Passer l’accueil' }));
  expect(screen.getByText('Aujourd’hui')).toBeInTheDocument();
  expect(mockSave).not.toHaveBeenCalled();
  expect(stored().status).toBe('skipped');
});

test('un appareil qui refuse d’enregistrer ne fait pas tourner l’accueil en boucle', () => {
  jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('plein'); });
  show();
  next();
  expect(screen.getByText(/Cet appareil ne garde pas ta progression/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Passer l’accueil' }));
  // L'aiguillage d'Aujourd'hui relit le statut gardé pour cette visite : il ne renvoie pas vers l'accueil.
  expect(screen.getByText('Aujourd’hui')).toBeInTheDocument();
});

test('un compte neuf arrivé par un lien y revient après l’accueil', async () => {
  show('/kitchen/recipes/r1');
  await screen.findByRole('heading', { level: 1, name: /Ta cuisine/ });
  fireEvent.click(screen.getByRole('button', { name: 'Passer l’accueil' }));
  expect(screen.getByText('Fiche recette')).toBeInTheDocument();
});

test('la dernière étape dit ce qui est enregistré, l’ajoute au profil puis ouvre le scan du ticket', async () => {
  atLastStep({ people: 4, tastes: ['quick'], devices: ['rice_cooker'] });
  show();
  const summary = screen.getByRole('region', { name: 'J’enregistre dans ton profil' });
  expect(summary).toHaveTextContent('Portions pour 4 personnes');
  expect(summary).toHaveTextContent('Tes envies : Rapide en semaine');
  expect(summary).toHaveTextContent('Ton matériel : Rice cooker');
  fireEvent.click(screen.getByRole('button', { name: /Enregistrer et scanner mon ticket/ }));
  expect(await screen.findByText('Scan du ticket')).toBeInTheDocument();
  const [settings, version, operation, origin] = mockSave.mock.calls[0];
  expect([version, operation, origin]).toEqual([0, 'save', 'explicit']);
  expect(settings).toMatchObject({ consent: true, usualServings: 4, goals: ['quick'] });
  expect(settings.equipment).toContain('Rice cooker');
  expect(stored().status).toBe('completed');
});

test('sans appareil coché, le matériel reste non renseigné', async () => {
  atLastStep();
  show();
  expect(screen.getByRole('region', { name: 'J’enregistre dans ton profil' })).toHaveTextContent('Matériel à renseigner plus tard');
  saveLater();
  expect(await screen.findByText('Aujourd’hui')).toBeInTheDocument();
  expect(mockSave.mock.calls[0][0].equipment).toEqual([]);
});

test('pendant l’enregistrement, ni « Passer » ni le retour en arrière ne partent', async () => {
  atLastStep({ tastes: ['quick'] });
  let resolve: (value: unknown) => void = () => undefined;
  mockSave.mockImplementationOnce(() => new Promise(done => { resolve = done; }));
  show();
  saveLater();
  const skip = screen.getByRole('button', { name: 'Passer l’accueil' });
  expect(skip).toHaveAttribute('aria-disabled', 'true');
  fireEvent.click(skip);
  fireEvent.click(screen.getByRole('button', { name: 'Étape précédente' }));
  expect(screen.getByRole('heading', { level: 1, name: 'Ton stock en 30 secondes.' })).toBeInTheDocument();
  await act(async () => { resolve({ applied_version: 1, profile: profile('explicit', 1) }); });
  expect(await screen.findByText('Aujourd’hui')).toBeInTheDocument();
  expect(stored().status).toBe('completed');
  expect(mockSave).toHaveBeenCalledTimes(1);
});

test('un envoi resté sans réponse repart tel quel, puis les réponses s’ajoutent au profil relu', async () => {
  atLastStep({ tastes: ['quick', 'no-pork'] });
  const sent = { ...emptyNutritionProfile(), consent: true, usualServings: 2, goals: ['quick' as const] };
  mockPending.mockReturnValue({ command_id: 'c1', expected_version: 0, operation: 'save', settings: sent, origin: 'explicit' });
  show();
  saveLater();
  expect(await screen.findByText('Aujourd’hui')).toBeInTheDocument();
  expect(mockSave.mock.calls[0]).toEqual([sent, 0, 'save', 'explicit']);
  expect(mockSave.mock.calls[1][1]).toBe(1);
  expect(mockSave.mock.calls[1][0]).toMatchObject({ goals: ['quick'], diets: ['no_pork'] });
});

test('une autre modification du profil en attente renvoie vers l’éditeur, sans rien envoyer', () => {
  atLastStep();
  mockPending.mockReturnValue({ command_id: 'c1', expected_version: 0, operation: 'clear', settings: emptyNutritionProfile(), origin: 'explicit' });
  show();
  saveLater();
  expect(screen.getByRole('alert')).toHaveTextContent('Une autre modification de ton profil attend d’être vérifiée');
  expect(mockSave).not.toHaveBeenCalled();
});

test('un profil modifié entre-temps : les réponses restent, le renvoi part de la version relue', async () => {
  atLastStep({ tastes: ['quick'] });
  mockSave.mockRejectedValueOnce(new ApiError('conflit', { status: 409, code: 'PROFILE_VERSION_CONFLICT' }));
  const view = show();
  saveLater();
  expect(await screen.findByRole('alert')).toHaveTextContent('Ton profil a changé entre-temps');
  expect(mockAbandon).toHaveBeenCalledWith('A');
  expect(mockRefetch).toHaveBeenCalled();
  expect(stored().status).toBe('in_progress');
  mockRead = { profile: profile('explicit', 5, { ...emptyNutritionProfile(), consent: true, cuisines: ['Italienne'] }), legacyServerPresent: false };
  // Le profil relu arrive : l'écran rouvert part de sa version, avec les réponses gardées.
  view.unmount();
  show();
  saveLater();
  expect(await screen.findByText('Aujourd’hui')).toBeInTheDocument();
  expect(mockSave.mock.calls[1][1]).toBe(5);
  expect(mockSave.mock.calls[1][0]).toMatchObject({ cuisines: ['Italienne'], goals: ['quick'] });
});

test('un profil aux préférences jamais confirmées n’est pas validé d’ici : l’écran renvoie vers l’éditeur', () => {
  atLastStep();
  mockRead = { profile: profile('legacy_server', 0, { ...emptyNutritionProfile(), allergies: ['arachide'] }), legacyServerPresent: true };
  show();
  expect(screen.getByRole('link', { name: 'Ouvrir mon profil alimentaire' })).toHaveAttribute('href', '/settings?section=cooking');
  const save = screen.getByRole('button', { name: 'Enregistrer, je scannerai plus tard' });
  expect(save).toHaveAttribute('aria-disabled', 'true');
  saveLater();
  expect(mockSave).not.toHaveBeenCalled();
});

test('un profil illisible bloque l’enregistrement et propose de réessayer', () => {
  atLastStep();
  mockRead = undefined;
  mockIsError = true;
  show();
  expect(screen.getByRole('alert')).toHaveTextContent('Ton profil n’a pas pu être lu');
  expect(screen.getByRole('button', { name: /Enregistrer et scanner mon ticket/ })).toHaveAttribute('aria-disabled', 'true');
  fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
  expect(mockRefetch).toHaveBeenCalled();
});

test('un compte neuf est envoyé au premier lancement une fois son profil lu', async () => {
  show('/kitchen');
  await waitFor(() => expect(screen.getByRole('heading', { level: 1, name: /Ta cuisine/ })).toBeInTheDocument());
});

test('« Recommencer l’accueil » efface aussi un état gardé pour la seule visite', async () => {
  const refuse = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('plein'); });
  const view = show();
  fireEvent.click(screen.getByRole('button', { name: 'Passer l’accueil' }));
  expect(screen.getByText('Aujourd’hui')).toBeInTheDocument();
  view.unmount();
  refuse.mockRestore();
  forgetFirstLaunch('A');
  show('/kitchen');
  await waitFor(() => expect(screen.getByRole('heading', { level: 1, name: /Ta cuisine/ })).toBeInTheDocument());
});

test.each([
  ['un profil déjà enregistré', () => { mockRead = { profile: profile('explicit', 2), legacyServerPresent: false }; }],
  ['un accueil passé', () => keep({ status: 'skipped', step: 'tastes', answers: { people: 2, tastes: [], devices: [] } })],
  ['un accueil terminé', () => keep({ status: 'completed', step: 'first-stock', answers: { people: 2, tastes: [], devices: [] } })],
  ['un profil pas encore lu', () => { mockRead = undefined; }],
  ['le profil d’un autre compte', () => { mockRead = { profile: { ...profile(), user_id: 'B' }, legacyServerPresent: false }; }],
  ['l’ancienne interface', () => { mockV2 = false; }],
])('pas d’envoi au premier lancement avec %s', (_label, arrange) => {
  arrange();
  show('/kitchen');
  expect(screen.getByText('Aujourd’hui')).toBeInTheDocument();
  expect(screen.queryByRole('heading', { level: 1, name: /Ta cuisine/ })).toBeNull();
});
