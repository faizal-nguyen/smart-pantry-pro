import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { User } from '@supabase/supabase-js';
import { emptyNutritionProfile } from '@smart/shared';
import { SETTINGS_ROWS } from '@/components/settings/settingsRows';
import ProfileScreen from '../ProfileScreen';

// Une rubrique du Profil a un seul titre : le grand titre du cadre. Son contenu ne le répète pas
// (« Apparence » sous « Apparence », 2026-12-12) et ses sous-titres suivent sans sauter de niveau.
// Les rubriques vérifiées sont rendues pour de vrai ; seules leurs sources de données sont simulées.
// Mémoire, modèles et données passent par le client de l'assistant (import.meta) : elles restent à leurs
// propres suites, et leurs sous-titres (« Ce que l'assistant retient », « Mes données »…) sont distincts.
jest.mock('@/components/settings/AssistantMemorySection', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/settings/AssistantModelsSection', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/settings/DataPrivacySection', () => ({ __esModule: true, default: () => null }));
jest.mock('sonner', () => ({ toast: jest.fn() }));
jest.mock('@/lib/api', () => ({ ApiError: jest.requireActual('@/lib/apiError').ApiError, apiGet: jest.fn(), apiPost: jest.fn() }));
jest.mock('@/integrations/supabase/client', () => ({ supabase: { auth: { signOut: jest.fn(), getSession: jest.fn() } } }));
jest.mock('@/hooks/useAccessibility', () => ({
  useAccessibility: () => ({ settings: { reducedMotion: false, highContrast: false, largeText: false, forcedColors: false } }),
}));
jest.mock('@/store/appStore', () => ({
  useAppStore: (pick: (state: unknown) => unknown) => pick({
    notificationSettings: { enabled: false, expiryReminders: true, shoppingReminders: true, permission: 'default' },
    updateNotificationSettings: jest.fn(),
    requestNotificationPermission: jest.fn(),
  }),
}));
jest.mock('@/hooks/useNutritionProfile', () => ({
  useNutritionProfile: () => ({
    owner: 'A', isLoading: false, error: null, save: jest.fn(), refetch: jest.fn(),
    data: { profile: { user_id: 'A', version: 1, schema_version: 1, origin: 'explicit', updated_at: null, settings: emptyNutritionProfile() } },
  }),
}));
jest.mock('@/hooks/usePersonalization', () => ({ usePersonalization: () => ({ personalizationData: null, clearPersonalizationData: jest.fn() }) }));
jest.mock('@/hooks/useAssistantMemories', () => ({ useAssistantMemories: () => ({ memories: [], error: null }) }));
jest.mock('@/hooks/useStorageLocations', () => ({
  useStorageLocations: () => ({ custom: [], available: true, isLoading: false, isError: false, refetch: jest.fn(), create: jest.fn(), remove: jest.fn() }),
}));

const user = { id: 'A', email: 'a@example.invalid', user_metadata: {} } as unknown as User;
const level = (heading: HTMLElement) => Number(heading.getAttribute('aria-level') ?? heading.tagName.slice(1));
const words = (text: string | null) => (text ?? '').trim().toLocaleLowerCase('fr');

function open(section: string) {
  render(
    <MemoryRouter initialEntries={[`/settings?section=${section}`]}>
      <Routes><Route path="/settings" element={<ProfileScreen user={user} />} /></Routes>
    </MemoryRouter>,
  );
}

// Les rubriques dont le contenu portait un titre de carte ; Compte est la référence du Profil (ProfileAccount).
const SECTIONS = ['appearance', 'notifications', 'cooking', 'storage', 'account'] as const;

describe.each(SECTIONS)('rubrique %s', section => {
  const title = SETTINGS_ROWS.find(row => row.id === section)!.label;

  test('le grand titre est le seul à porter le nom de la rubrique', () => {
    open(section);
    const [first, ...others] = screen.getAllByRole('heading');
    expect(first).toHaveAccessibleName(title);
    expect(level(first)).toBe(1);
    expect(others.filter(heading => words(heading.textContent).includes(words(title))).map(heading => heading.textContent)).toEqual([]);
  });

  test('un seul h1, puis des sous-titres sans saut de niveau', () => {
    open(section);
    const levels = screen.getAllByRole('heading').map(level);
    expect(levels.filter(value => value === 1)).toHaveLength(1);
    levels.slice(1).forEach((value, index) => expect(value).toBeLessThanOrEqual(levels[index] + 1));
  });
});
