import type { ReactNode } from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { User } from '@supabase/supabase-js';
import { emptyNutritionProfile } from '@smart/shared';
import ProfileScreen from '../ProfileScreen';

// Refonte 2026-12-10, phase 4 : le Profil dans la nouvelle interface, sur les données des Réglages actuels.
const mockSignOut = jest.fn();
const mockClearPreferences = jest.fn();
let mockProfile: unknown = null;
let mockNotifications = { enabled: false, expiryReminders: true, shoppingReminders: true, permission: 'default' as NotificationPermission };

jest.mock('../../KitchenSheet', () => {
  const { useEffect, useRef } = jest.requireActual<typeof import('react')>('react');
  return {
    KitchenSheet: ({ open, title, children, onOpenChange, onCloseAutoFocus }:
      { open: boolean; title: string; children: ReactNode; onOpenChange: (open: boolean) => void; onCloseAutoFocus?: (event: Event) => void }) => {
      const was = useRef(open);
      useEffect(() => {
        if (was.current && !open) onCloseAutoFocus?.(new Event('focus', { cancelable: true }));
        was.current = open;
      });
      return open ? <div role="dialog" aria-label={title} onKeyDown={event => { if (event.key === 'Escape') onOpenChange(false); }}>{children}</div> : null;
    },
  };
});
// « Ma cuisine » passe par le service du profil : le client d'API (import.meta) reste hors des tests.
jest.mock('@/lib/api', () => ({ ApiError: jest.requireActual('@/lib/apiError').ApiError, apiGet: jest.fn(), apiPost: jest.fn() }));
jest.mock('@/integrations/supabase/client', () => ({ supabase: { auth: { signOut: () => mockSignOut() } } }));
jest.mock('@/hooks/usePersonalization', () => ({ usePersonalization: () => ({ clearPersonalizationData: mockClearPreferences }) }));
jest.mock('@/hooks/useNutritionProfile', () => ({ useNutritionProfile: () => ({ data: mockProfile ? { profile: mockProfile } : undefined }) }));
jest.mock('@/store/appStore', () => ({ useAppStore: (pick: (state: unknown) => unknown) => pick({ notificationSettings: mockNotifications }) }));
// Les rubriques gardent leur contenu actuel : seul le cadre de la nouvelle interface est vérifié ici.
jest.mock('@/components/settings/SettingsShell', () => ({ SettingsSectionContent: ({ section }: { section: string }) => <p>Contenu de la rubrique {section}</p> }));

const user = { id: 'A', email: 'faizel@example.invalid', user_metadata: { full_name: 'Faizel' } } as unknown as User;

beforeEach(() => {
  jest.clearAllMocks(); localStorage.clear();
  mockProfile = { user_id: 'A', version: 0, schema_version: 1, settings: emptyNutritionProfile(), origin: 'empty', updated_at: null };
  mockNotifications = { enabled: false, expiryReminders: true, shoppingReminders: true, permission: 'default' };
});

function Address() {
  const { search } = useLocation();
  return <output aria-label="Adresse">{search}</output>;
}

function show(path = '/settings') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/settings" element={<><ProfileScreen user={user} /><Address /></>} />
        <Route path="/auth" element={<p>Page de connexion</p>} />
        <Route path="/onboarding" element={<p>Premier lancement</p>} />
      </Routes>
    </MemoryRouter>,
  );
}
const link = (name: string | RegExp) => screen.getByRole('link', { name });

describe('accueil du Profil', () => {
  test('dit qui tu es et l’état réel de chaque rubrique, sans statistiques inventées', () => {
    show();
    expect(screen.getByRole('heading', { level: 1, name: 'Profil' })).toBeInTheDocument();
    expect(link(/^Compte : Faizel/)).toHaveAttribute('href', '/settings?section=account');
    expect(screen.getByText('faizel@example.invalid')).toBeInTheDocument();
    expect(link(/Profil alimentaire/)).toHaveTextContent('À compléter');
    expect(link(/Notifications/)).toHaveTextContent('Désactivées');
    expect(screen.queryByText(/repas cuisinés|kg sauvés/)).toBeNull();
    for (const name of ['Emplacements du stock', 'Mémoire de l’assistant', 'Modèles de l’assistant', 'Apparence', 'Données et confidentialité']) {
      expect(link(new RegExp(name))).toBeInTheDocument();
    }
    // « Mes analyses » n'a plus d'entrée dans le stock : on y vient d'ici.
    expect(link('Mes analyses')).toHaveAttribute('href', '/insights');
  });

  test('un profil confirmé montre ses portions habituelles ; des notifications refusées par l’appareil le disent', () => {
    mockProfile = { user_id: 'A', version: 3, schema_version: 1, settings: { ...emptyNutritionProfile(), consent: true, usualServings: 4 }, origin: 'explicit', updated_at: null };
    mockNotifications = { ...mockNotifications, enabled: true, permission: 'denied' };
    show();
    expect(link(/Profil alimentaire/)).toHaveTextContent('4 portions');
    expect(link(/Notifications/)).toHaveTextContent('Refusées');
  });

  test('sans nom choisi, la carte dit « Ton compte » et l’initiale vient de l’adresse', () => {
    const anonymous = { id: 'A', email: 'zoe@example.invalid', user_metadata: {} } as unknown as User;
    render(<MemoryRouter initialEntries={['/settings']}><Routes><Route path="/settings" element={<ProfileScreen user={anonymous} />} /></Routes></MemoryRouter>);
    const card = link(/^Compte : Ton compte/);
    expect(within(card).getByText('Z')).toBeInTheDocument();
  });
});

describe('rubriques', () => {
  test('une rubrique s’ouvre dans son cadre : son titre prend le focus, le retour le rend à sa ligne', async () => {
    show();
    fireEvent.click(link(/Notifications/));
    const title = screen.getByRole('heading', { level: 1, name: 'Notifications' });
    await waitFor(() => expect(title).toHaveFocus());
    expect(screen.getByText('Contenu de la rubrique notifications')).toBeInTheDocument();
    fireEvent.click(link('Profil'));
    await waitFor(() => expect(link(/Notifications/)).toHaveFocus());
  });

  test('une ancienne adresse (« nutrition ») ouvre toujours le profil alimentaire, sous sa nouvelle adresse', async () => {
    show('/settings?section=nutrition&from=today');
    expect(screen.getByRole('heading', { level: 1, name: 'Profil alimentaire' })).toBeInTheDocument();
    expect(screen.getByText('Contenu de la rubrique cooking')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText('Adresse')).toHaveTextContent('?section=cooking&from=today'));
  });

  test('une rubrique inconnue ramène à l’accueil du Profil', () => {
    show('/settings?section=inconnue');
    expect(screen.getByRole('heading', { level: 1, name: 'Profil' })).toBeInTheDocument();
    expect(screen.queryByText(/Contenu de la rubrique/)).toBeNull();
  });
});

describe('compte', () => {
  test('la déconnexion confirmée mène à la connexion', async () => {
    mockSignOut.mockResolvedValueOnce({ error: null });
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Se déconnecter' }));
    const sheet = screen.getByRole('dialog', { name: 'Se déconnecter ?' });
    expect(sheet).toHaveTextContent('Tes brouillons et tes actions en attente restent sur cet appareil.');
    fireEvent.click(within(sheet).getByRole('button', { name: 'Se déconnecter' }));
    expect(await screen.findByText('Page de connexion')).toBeInTheDocument();
    expect(mockSignOut).toHaveBeenCalledTimes(1);
  });

  test('une déconnexion refusée reste affichée dans la feuille ; « Annuler » rend le focus au bouton', async () => {
    localStorage.setItem('v10-command:A:transfer', 'pending');
    mockSignOut.mockResolvedValueOnce({ error: new Error('Refused') });
    show('/settings?section=account');
    fireEvent.click(screen.getByRole('button', { name: 'Se déconnecter' }));
    const sheet = screen.getByRole('dialog', { name: 'Se déconnecter ?' });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Se déconnecter' }));
    expect(await within(sheet).findByRole('alert')).toHaveTextContent('Impossible de se déconnecter. Réessaie.');
    expect(screen.queryByText('Page de connexion')).toBeNull();
    expect(localStorage.getItem('v10-command:A:transfer')).toBe('pending');
    fireEvent.click(within(sheet).getByRole('button', { name: 'Annuler' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Se déconnecter' })).toHaveFocus());
    // Rouverte, la feuille repart sans l'erreur précédente.
    fireEvent.click(screen.getByRole('button', { name: 'Se déconnecter' }));
    expect(within(screen.getByRole('dialog')).queryByRole('alert')).toBeNull();
  });

  test('pendant l’envoi, la feuille reste ouverte et un second appui n’envoie rien', async () => {
    let finish: (value: { error: null }) => void = () => undefined;
    mockSignOut.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
    show('/settings?section=account');
    fireEvent.click(screen.getByRole('button', { name: 'Se déconnecter' }));
    const sheet = screen.getByRole('dialog', { name: 'Se déconnecter ?' });
    const confirm = within(sheet).getByRole('button', { name: 'Se déconnecter' });
    fireEvent.click(confirm);
    fireEvent.click(confirm);
    const pending = await within(sheet).findByRole('button', { name: 'Déconnexion…' });
    // Toujours focalisable : après un échec, le clavier repart de lui.
    expect(pending).toHaveAttribute('aria-disabled', 'true');
    expect(pending).not.toBeDisabled();
    fireEvent.click(pending);
    fireEvent.keyDown(sheet, { key: 'Escape' });
    expect(screen.getByRole('dialog', { name: 'Se déconnecter ?' })).toBeInTheDocument();
    expect(mockSignOut).toHaveBeenCalledTimes(1);
    finish({ error: null });
    expect(await screen.findByText('Page de connexion')).toBeInTheDocument();
  });

  test('si l’effacement échoue, la feuille le dit et l’accueil ne repart pas', () => {
    mockClearPreferences.mockImplementationOnce(() => { throw new Error('quota'); });
    show('/settings?section=account');
    fireEvent.click(screen.getByRole('button', { name: /Recommencer l’accueil/ }));
    const sheet = screen.getByRole('dialog', { name: 'Recommencer l’accueil ?' });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Recommencer' }));
    expect(within(sheet).getByRole('alert')).toHaveTextContent('Impossible de réinitialiser les préférences sur cet appareil. Réessaie.');
    expect(screen.queryByText('Premier lancement')).toBeNull();
  });

  test('« Recommencer l’accueil » efface seulement les réponses de cet appareil, puis relance l’accueil', () => {
    localStorage.setItem('v10-draft:A:onboarding', 'answers');
    localStorage.setItem('v10-command:A:transfer', 'pending');
    show('/settings?section=account');
    expect(screen.getByRole('heading', { level: 1, name: 'Compte' })).toBeInTheDocument();
    expect(screen.getByText('faizel@example.invalid')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Recommencer l’accueil/ }));
    const sheet = screen.getByRole('dialog', { name: 'Recommencer l’accueil ?' });
    expect(sheet).toHaveTextContent('même celles pas encore reprises dans ton profil. Ton profil alimentaire enregistré ne change pas.');
    fireEvent.click(within(sheet).getByRole('button', { name: 'Recommencer' }));
    expect(mockClearPreferences).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('v10-draft:A:onboarding')).toBeNull();
    expect(localStorage.getItem('v10-command:A:transfer')).toBe('pending');
    expect(screen.getByText('Premier lancement')).toBeInTheDocument();
  });
});
