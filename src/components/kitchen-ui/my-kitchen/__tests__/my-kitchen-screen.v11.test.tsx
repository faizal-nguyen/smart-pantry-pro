import type { ReactNode } from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { User } from '@supabase/supabase-js';
import { toast } from 'sonner';
import { emptyNutritionProfile, type NutritionProfileSettings } from '@smart/shared';
import { ApiError } from '@/lib/apiError';
import ProfileScreen from '../../profile/ProfileScreen';

// PRP V11-08 E1 : « Ma cuisine » dans le Profil de la nouvelle interface.
const mockSave = jest.fn();
const mockRefetch = jest.fn();
let mockRead: { profile: unknown; legacyServerPresent: boolean } | undefined;

jest.mock('../../KitchenSheet', () => ({
  KitchenSheet: ({ open, title, children }: { open: boolean; title: string; children: ReactNode }) =>
    open ? <div role="dialog" aria-label={title}>{children}</div> : null,
}));
jest.mock('sonner', () => ({ toast: Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn() }) }));
jest.mock('@/lib/api', () => ({ ApiError: jest.requireActual('@/lib/apiError').ApiError, apiGet: jest.fn(), apiPost: jest.fn() }));
jest.mock('@/integrations/supabase/client', () => ({ supabase: { auth: { signOut: jest.fn() } } }));
jest.mock('@/hooks/usePersonalization', () => ({ usePersonalization: () => ({ clearPersonalizationData: jest.fn() }) }));
jest.mock('@/hooks/useNutritionProfile', () => ({
  useNutritionProfile: () => ({ owner: 'A', data: mockRead, isLoading: false, error: null, save: mockSave, refetch: mockRefetch }),
}));
jest.mock('@/store/appStore', () => ({
  useAppStore: (pick: (state: unknown) => unknown) => pick({ notificationSettings: { enabled: false, expiryReminders: true, shoppingReminders: true, permission: 'default' } }),
}));
jest.mock('@/components/settings/SettingsShell', () => ({ SettingsSectionContent: ({ section }: { section: string }) => <p>Contenu de la rubrique {section}</p> }));

const user = { id: 'A', email: 'faizel@example.invalid', user_metadata: {} } as unknown as User;
const BASES = ['Plaque de cuisson', 'Four', 'Casserole', 'Poêle', 'Sauteuse', 'Saladier'];

function profile(equipment: string[], version = 3, consent = true, origin = 'explicit') {
  return { user_id: 'A', version, schema_version: 1, settings: { ...emptyNutritionProfile(), equipment, consent }, origin, updated_at: null };
}
function saved(settings: NutritionProfileSettings, version: number) {
  return { applied_version: version, profile: { ...profile(settings.equipment, version), settings } };
}

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  mockRead = { profile: profile([], 0, false, 'empty'), legacyServerPresent: false };
  mockSave.mockImplementation(async (settings: NutritionProfileSettings, version: number) => saved(settings, version + 1));
});

function show(path = '/settings?section=kitchen') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes><Route path="/settings" element={<ProfileScreen user={user} />} /></Routes>
    </MemoryRouter>,
  );
}
const tile = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name}$`) });

test('la ligne « Ma cuisine » du Profil dit l’état et ouvre la rubrique', () => {
  show('/settings');
  const row = screen.getByRole('link', { name: /Ma cuisine/ });
  expect(row).toHaveTextContent('À renseigner');
  expect(row).toHaveAttribute('href', '/settings?section=kitchen');
});

test('un profil jamais confirmé : cocher, puis enregistrer après consentement écrit les bases et l’appareil', async () => {
  show();
  expect(screen.getByRole('heading', { level: 1, name: 'Ma cuisine' })).toHaveFocus();
  expect(screen.getByText('Ta cuisine n’est pas encore renseignée')).toBeInTheDocument();
  expect(tile('Rice cooker')).toHaveAttribute('aria-pressed', 'false');
  // Sans rien cocher, on peut déjà enregistrer « les bases » : la cuisine devient renseignée.
  expect(screen.getByText('Seulement les bases ?')).toBeInTheDocument();
  // Les ustensiles de base ne sont pas des tuiles.
  expect(screen.queryByRole('button', { name: /^Four$/ })).toBeNull();

  fireEvent.click(tile('Rice cooker'));
  expect(tile('Rice cooker')).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
  const sheet = screen.getByRole('dialog', { name: 'Enregistrer ta cuisine ?' });
  expect(mockSave).not.toHaveBeenCalled();
  fireEvent.click(within(sheet).getByRole('button', { name: 'Enregistrer' }));

  await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));
  const [settings, version, operation, origin] = mockSave.mock.calls[0];
  expect(settings.equipment).toEqual([...BASES, 'Rice cooker']);
  expect(settings.consent).toBe(true);
  expect([version, operation, origin]).toEqual([0, 'save', 'explicit']);
  await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Ta cuisine est enregistrée.'));
});

test('un profil confirmé : la sélection relue, « Annuler » revient en arrière, l’enregistrement part sans feuille', async () => {
  mockRead = { profile: profile(['Four', 'plaques', 'wok', 'Déshydrateur']), legacyServerPresent: false };
  show();
  expect(tile('Wok')).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByText('Déshydrateur')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Enregistrer' })).toBeNull();

  fireEvent.click(tile('Wok'));
  expect(screen.getByText('À enregistrer')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));
  expect(tile('Wok')).toHaveAttribute('aria-pressed', 'true');
  expect(screen.queryByRole('button', { name: 'Enregistrer' })).toBeNull();

  fireEvent.click(tile('Air fryer'));
  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));
  expect(mockSave.mock.calls[0][0].equipment).toEqual([...BASES, 'Air fryer', 'Wok', 'Déshydrateur']);
  expect(mockSave.mock.calls[0][1]).toBe(3);
});

test('« Autre appareil » coche un appareil connu, garde un terme libre, et la recherche filtre les tuiles', async () => {
  show();
  fireEvent.change(screen.getByRole('searchbox', { name: 'Chercher un appareil' }), { target: { value: 'vitaliseur' } });
  expect(screen.getAllByRole('button', { pressed: false }).map(button => button.textContent)).toEqual(['Cuiseur vapeur']);
  fireEvent.click(screen.getByRole('button', { name: 'Effacer la recherche' }));

  fireEvent.click(screen.getByRole('button', { name: /Autre appareil/ }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Nom de l’appareil' }), { target: { value: 'Vitaliseur de Marion' } });
  fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }));
  expect(tile('Cuiseur vapeur')).toHaveAttribute('aria-pressed', 'true');

  fireEvent.click(screen.getByRole('button', { name: /Autre appareil/ }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Nom de l’appareil' }), { target: { value: 'Déshydrateur' } });
  fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }));
  expect(screen.getByText('Déshydrateur')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Retirer Déshydrateur' }));
  // La puce part avec une courte animation de sortie.
  await waitFor(() => expect(screen.queryByText('Déshydrateur')).toBeNull());
});

test('un conflit de version garde la sélection, prévient et relit le profil', async () => {
  mockRead = { profile: profile(['Four']), legacyServerPresent: false };
  mockSave.mockRejectedValue(new ApiError('Conflit', { status: 409, code: 'PROFILE_VERSION_CONFLICT' }));
  show();
  fireEvent.click(tile('Wok'));
  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Ton profil a changé entre-temps');
  expect(tile('Wok')).toHaveAttribute('aria-pressed', 'true');
  expect(mockRefetch).toHaveBeenCalled();
});

test('d’anciennes contraintes serveur se vérifient d’abord dans le profil alimentaire', () => {
  mockRead = { profile: profile(['four'], 2, true, 'legacy_server'), legacyServerPresent: true };
  show();
  expect(screen.queryByRole('button', { name: /^Wok$/ })).toBeNull();
  expect(screen.getByRole('link', { name: 'Ouvrir mon profil alimentaire' })).toHaveAttribute('href', '/settings?section=cooking');
});

test('une sauvegarde restée sans réponse se renvoie à l’identique, sans nouvel enregistrement possible avant', async () => {
  mockRead = { profile: profile(['Four']), legacyServerPresent: false };
  const command = { command_id: '00000000-0000-4000-8000-000000000001', expected_version: 3, operation: 'save', origin: 'explicit',
    settings: { ...emptyNutritionProfile(), equipment: ['Four', 'Wok'], consent: true } };
  localStorage.setItem('v10-routine:A:nutrition-profile-write', JSON.stringify(command));
  show();
  fireEvent.click(tile('Air fryer'));
  expect(screen.queryByRole('button', { name: 'Enregistrer' })).toBeNull();
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Reprendre l’envoi' })); });
  expect(mockSave).toHaveBeenCalledWith(command.settings, 3, 'save', 'explicit');
  expect(toast.success).toHaveBeenCalledWith('Ton profil est enregistré.');
});

const DRAFT = 'v10-routine:A:kitchen-equipment-draft';

test('un matériel modifié ailleurs depuis le brouillon est signalé avant tout enregistrement', async () => {
  mockRead = { profile: profile(['Four', 'Air fryer']), legacyServerPresent: false };
  localStorage.setItem(DRAFT, JSON.stringify({ ids: ['wok'], custom: [], base: ['Four'] }));
  show();
  expect(screen.getByText('Ton matériel a changé ailleurs depuis ta sélection en cours.')).toBeInTheDocument();
  expect(tile('Wok')).toHaveAttribute('aria-pressed', 'true');
  expect(screen.queryByRole('button', { name: 'Enregistrer' })).toBeNull();

  fireEvent.click(screen.getByRole('button', { name: 'Garder ma sélection' }));
  expect(screen.queryByText('Ton matériel a changé ailleurs depuis ta sélection en cours.')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
  await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));
  expect(mockSave.mock.calls[0][0].equipment).toEqual([...BASES, 'Wok']);
});

test('« Repartir du profil » abandonne le brouillon et réaffiche le matériel enregistré', () => {
  mockRead = { profile: profile(['Four', 'Air fryer']), legacyServerPresent: false };
  localStorage.setItem(DRAFT, JSON.stringify({ ids: ['wok'], custom: [], base: ['Four'] }));
  show();
  fireEvent.click(screen.getByRole('button', { name: 'Repartir du profil' }));
  expect(tile('Air fryer')).toHaveAttribute('aria-pressed', 'true');
  expect(tile('Wok')).toHaveAttribute('aria-pressed', 'false');
  // Le stockage par compte écrit `null` : il n'y a plus de brouillon.
  expect(JSON.parse(localStorage.getItem(DRAFT) ?? 'null')).toBeNull();
});

test('un brouillon illisible se signale et s’écarte d’un toucher', () => {
  mockRead = { profile: profile(['Four', 'wok']), legacyServerPresent: false };
  localStorage.setItem(DRAFT, '{illisible');
  show();
  expect(screen.getByRole('alert')).toHaveTextContent('Ta sélection en cours, gardée sur cet appareil, est illisible.');
  fireEvent.click(screen.getByRole('button', { name: 'Repartir du profil enregistré' }));
  expect(screen.queryByRole('alert')).toBeNull();
  expect(tile('Wok')).toHaveAttribute('aria-pressed', 'true');
});

test('un effacement du profil en attente ne se renvoie pas d’ici : il renvoie vers le profil alimentaire', () => {
  mockRead = { profile: profile(['Four']), legacyServerPresent: false };
  localStorage.setItem('v10-routine:A:nutrition-profile-write', JSON.stringify({ command_id: '00000000-0000-4000-8000-000000000002',
    expected_version: 3, operation: 'clear', origin: 'explicit', settings: emptyNutritionProfile() }));
  show();
  expect(screen.queryByRole('button', { name: 'Reprendre l’envoi' })).toBeNull();
  expect(screen.getByRole('link', { name: 'Ouvrir mon profil alimentaire' })).toHaveAttribute('href', '/settings?section=cooking');
});

test('après un ajout ou un retrait, le focus revient au bouton « Autre appareil »', async () => {
  show();
  fireEvent.click(screen.getByRole('button', { name: /Autre appareil/ }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Nom de l’appareil' }), { target: { value: 'Déshydrateur' } });
  fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }));
  await waitFor(() => expect(screen.getByRole('button', { name: /Autre appareil/ })).toHaveFocus());
  screen.getByRole('button', { name: 'Retirer Déshydrateur' }).focus();
  fireEvent.click(screen.getByRole('button', { name: 'Retirer Déshydrateur' }));
  await waitFor(() => expect(screen.getByRole('button', { name: /Autre appareil/ })).toHaveFocus());
});
