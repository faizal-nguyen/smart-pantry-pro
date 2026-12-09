import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import KitchenDashboard from '../kitchen/KitchenDashboard';
import type { MenuEntryView } from '@/hooks/useWeeklyMenu';
import { MENU_WAIT_MS } from '@/components/kitchen/today/TonightBlock';

const OWNER = '00000000-0000-4000-8000-000000000001';
const RECIPE = '30000000-0000-4000-8000-000000000001';
let nowValue = new Date('2026-11-25T10:00:00+01:00'); // Wednesday: day 2

interface MenuState { data?: { meal_plan_id: string | null; week_start_date: string; entries: MenuEntryView[] }; isLoading: boolean; isError: boolean }
const menu: MenuState = { isLoading: false, isError: false };
const menuRefetch = jest.fn();
const menuWeeks: string[] = [];
interface DetailsState { data?: { recipe: { name: string; image_url: string | null } }; isLoading: boolean; isError: boolean; error: unknown; isFetching?: boolean; fetchStatus?: 'idle' | 'fetching' | 'paused' }
let details: DetailsState = { isLoading: false, isError: false, error: null };
const detailsRefetch = jest.fn();
const detailsCalls: unknown[] = [];
const detailsOwners: string[] = [];
const stock = { inventory: [] as unknown[], loading: false, error: null as Error | null, refetch: jest.fn() };
const shopping = { getPurchasedCount: () => 0, pendingTransfer: null as unknown, error: null as Error | null, refetch: jest.fn().mockResolvedValue(undefined) };
let share: unknown = null;

// Ce test couvre l'ancienne interface : la nouvelle est celle par défaut depuis le 2026-12-09.
jest.mock('@/hooks/useUiVersion', () => ({ useUiV2: () => false }));
jest.mock('@/hooks/useAuthenticatedUser', () => ({ useAuthenticatedUser: () => ({ id: '00000000-0000-4000-8000-000000000001' }) }));
jest.mock('@/hooks/useInventory', () => ({ useInventory: () => stock }));
jest.mock('@/hooks/useShoppingList', () => ({ useShoppingList: () => shopping }));
jest.mock('@/hooks/useRoutinePreferences', () => ({ useRoutinePreferences: () => ({ data: { introduction: 'done' }, update: jest.fn() }) }));
jest.mock('@/hooks/useCalendarNow', () => ({ useCalendarNow: () => nowValue }));
jest.mock('@/hooks/useNutritionProfile', () => ({ useNutritionProfile: () => ({ data: null, error: null }) }));
const nextReads: Array<[string, boolean]> = [];
jest.mock('@/hooks/useWeeklyMenu', () => ({
  useWeeklyMenu: (week: string) => { menuWeeks.push(week); return { ...menu, refetch: menuRefetch }; },
  useWeeklyMenuRead: (week: string, enabled = true) => { nextReads.push([week, enabled]); return enabled ? { data: { meal_plan_id: null, week_start_date: week, entries: [] }, isLoading: false, isError: false } : { data: undefined, isLoading: false, isError: false }; },
}));
jest.mock('@/hooks/useRecipeDetails', () => ({ useRecipeDetails: (owner: string, reference: unknown) => { detailsOwners.push(owner); detailsCalls.push(reference); return { ...details, refetch: detailsRefetch }; } }));
jest.mock('@/services/shareCaptures', () => ({ readShareCapture: () => share }));
// The real module pulls the Supabase and API clients; its rules are tested on their own
// (cookingSessions.v10.test.ts). Here, the cookings kept on the device, read and written as it does.
jest.mock('@/services/cookingSessions', () => {
  const storage = jest.requireActual<typeof import('@/lib/ownedStorage')>('@/lib/ownedStorage');
  const read = (owner: string) => storage.readOwnedValue<Array<Record<string, unknown>>>(owner, 'cooking-sessions', []);
  return {
    CookingSessionSchema: { safeParse: (item: { id?: unknown }) => (typeof item?.id === 'string' ? { success: true, data: item } : { success: false }) },
    abandonCookingSession: (owner: string, id: string) => {
      const all = read(owner);
      storage.writeOwnedValue(owner, 'cooking-sessions', all.map(item => (item.id === id ? { ...item, state: 'abandoned' } : item)));
      return all.find(item => item.id === id);
    },
    restoreCookingSession: (owner: string, session: Record<string, unknown>) => {
      storage.writeOwnedValue(owner, 'cooking-sessions', read(owner).map(item => (item.id === session.id ? session : item)));
      return session;
    },
  };
});
jest.mock('@/components/recipes/PersonalizedRecipeSuggestions', () => ({ __esModule: true, default: ({ featured, quiet }: { featured?: boolean; quiet?: boolean }) => <div data-testid="suggestions">{featured ? 'Suggestion mise en avant' : 'Liste des suggestions'}{quiet ? ', sans bouton plein' : ''}</div> }));
jest.mock('@/components/recipes/DailyFoodGuidance', () => ({ __esModule: true, default: ({ heading }: { heading?: boolean }) => <div>Contenu du conseil {heading === false ? 'sans titre' : 'avec titre'}</div> }));
let mockSheetMounts = 0;
// The line of the meal settings moves with the ideas it changes; its sheet stays at one place.
jest.mock('@/components/recipes/MealContextPanel', () => {
  const { forwardRef, useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    __esModule: true,
    MealContextPrompt: forwardRef<HTMLButtonElement>(function Prompt(_props, ref) { return <button ref={ref}>Réglage du repas</button>; }),
    MealContextSheet: function Sheet({ value, onChange }: { value: Record<string, unknown>; onChange: (value: Record<string, unknown>) => void }) {
      useEffect(() => { mockSheetMounts += 1; }, []);
      return <>
        <button onClick={() => onChange({ ...value, occasion: 'lunch' })}>Régler sur midi</button>
        <button onClick={() => onChange({ ...value, occasion: 'snack' })}>Régler sur la pause</button>
      </>;
    },
  };
});
jest.mock('@/components/inventory/QuickStockDialog', () => ({ __esModule: true, default: () => null }));
jest.mock('@smart/shared', () => ({ ...jest.requireActual('@smart/shared'), produceReview: (lot: { id: string }) => (lot.id.startsWith('produce') ? { days: 4, interval: 3 } : null) }));

const entry = (id: string, day: number, meal_type: MenuEntryView['meal_type'], patch: Partial<MenuEntryView> = {}): MenuEntryView => ({
  id, day_of_week: day, meal_type, recipe_id: RECIPE, recipe_reference: { id: RECIPE, source: 'recipes' }, recipe_name: 'Couscous de légumes',
  servings: 4, prep_time: 10, cook_time: 15, version: 0, cooked_command_id: null, leftover_of: null, ...patch,
});
const planned = (...entries: MenuEntryView[]) => Object.assign(menu, { isLoading: false, isError: false, data: { meal_plan_id: 'plan', week_start_date: '2026-11-23', entries } });
const resolved = () => { details = { isLoading: false, isError: false, error: null, data: { recipe: { name: 'Couscous de légumes', image_url: 'https://example.test/couscous.jpg' } } }; };
const tonight = () => screen.getByRole('region', { name: /^Ton repas|^Ta pause|^Idée pour ton repas/ });
const toggle = (summary: string) => {
  const fold = screen.getByText(summary).closest('details')!;
  fold.open = true;
  fireEvent(fold, new Event('toggle'));
};
const renderHome = () => render(<MemoryRouter><KitchenDashboard /></MemoryRouter>);
const COOKING = '50000000-0000-4000-8000-000000000001';
const cooking = (patch: Record<string, unknown> = {}) => ({ id: COOKING, owner: OWNER, name: 'Pain maison', state: 'in_progress', step: 0, servings: 4, timers: [], created_at: '2026-11-25T08:00:00+01:00', updated_at: '2026-11-25T09:30:00+01:00', ...patch });
const keepCookings = (...sessions: Array<Record<string, unknown>>) => localStorage.setItem(`v10-routine:${OWNER}:cooking-sessions`, JSON.stringify(sessions));
const keptCooking = () => JSON.parse(localStorage.getItem(`v10-routine:${OWNER}:cooking-sessions`)!)[0];
const LEFT_ALONE = { created_at: '2026-10-11T09:00:00+02:00', updated_at: '2026-10-11T11:00:00+02:00' };
const keepMeal = (value: Record<string, string>) => localStorage.setItem(`v10-routine:${OWNER}:meal-context`, JSON.stringify({ day: '2026-11-25', value: { minutes: '', query: '', occasion: 'dinner', servings: '', craving: 'any', ...value } }));

beforeEach(() => {
  localStorage.clear();
  Object.assign(menu, { isLoading: false, isError: false, data: { meal_plan_id: null, week_start_date: '2026-11-23', entries: [] } });
  details = { isLoading: false, isError: false, error: null };
  detailsCalls.length = 0;
  detailsOwners.length = 0;
  menuWeeks.length = 0;
  nextReads.length = 0;
  Object.assign(stock, { inventory: [], loading: false, error: null });
  Object.assign(shopping, { getPurchasedCount: () => 0, pendingTransfer: null, error: null });
  share = null;
  nowValue = new Date('2026-11-25T10:00:00+01:00');
  jest.clearAllMocks();
});

describe('home: a cooking in progress', () => {
  test('it leads, dated, and resuming it is the only filled action of the screen', () => {
    keepCookings(cooking());
    planned(entry('dinner', 2, 'dinner'));
    resolved();
    renderHome();
    expect(screen.getByRole('heading', { name: 'Reprendre Pain maison' })).toBeInTheDocument();
    expect(screen.getByText('Étape 1 · 4 portions · commencée aujourd’hui à 08:00')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Reprendre ma cuisine' })).toHaveClass('bg-primary');
    expect(screen.getByRole('link', { name: 'Voir la recette de ce soir' })).not.toHaveClass('bg-primary');
  });

  test('without a planned meal, the suggestion is asked for without a filled button', () => {
    keepCookings(cooking());
    renderHome();
    expect(screen.getByTestId('suggestions')).toHaveTextContent('Suggestion mise en avant, sans bouton plein');
  });

  test('left alone for a day, it leaves the lead for the things to check, and tonight leads again', () => {
    keepCookings(cooking(LEFT_ALONE));
    planned(entry('dinner', 2, 'dinner'));
    resolved();
    renderHome();
    expect(screen.queryByRole('heading', { name: 'Reprendre Pain maison' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'À vérifier (1)' })).toBeInTheDocument();
    expect(screen.getByText('Cuisine « Pain maison » commencée le 11 octobre : la reprendre ou l’abandonner ?')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Reprendre Pain maison' })).toHaveAttribute('href', `/kitchen/cooking/${COOKING}`);
    expect(screen.getByRole('link', { name: 'Voir la recette de ce soir' })).toHaveClass('bg-primary');
  });

  test('abandoning it says what it changes and can be undone, putting it back as it was', () => {
    keepCookings(cooking(LEFT_ALONE));
    renderHome();
    fireEvent.click(screen.getByRole('button', { name: 'Abandonner Pain maison' }));
    const notice = screen.getByText('La cuisine « Pain maison » est abandonnée. Aucun ingrédient n’a été déduit.').closest('.kitchen-notice')!;
    expect(notice).toHaveFocus();
    expect(keptCooking().state).toBe('abandoned');
    expect(screen.getByRole('heading', { name: 'À vérifier' })).toBeInTheDocument(); // the fold stays while the undo is offered
    fireEvent.click(screen.getByRole('button', { name: 'Annuler l’abandon' }));
    expect(keptCooking()).toEqual(cooking(LEFT_ALONE));
    expect(screen.getByText('Cuisine « Pain maison » commencée le 11 octobre : la reprendre ou l’abandonner ?').closest('.kitchen-notice')).toHaveFocus();
    expect(screen.queryByRole('heading', { name: 'Reprendre Pain maison' })).not.toBeInTheDocument();
  });

  test('a confirmation to check keeps the lead however old, and is never offered to abandon', () => {
    keepCookings(cooking({ ...LEFT_ALONE, state: 'pending' }));
    renderHome();
    expect(screen.getByRole('heading', { name: 'Reprendre Pain maison' })).toBeInTheDocument();
    expect(screen.getByText('Une confirmation reste à vérifier · commencée le 11 octobre')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Abandonner/ })).not.toBeInTheDocument();
  });
});

describe('home: the meal settings', () => {
  test('without a planned meal, they sit right above the suggestion they change, before the folded advice', () => {
    renderHome();
    const settings = screen.getByRole('button', { name: 'Réglage du repas' });
    expect(settings.compareDocumentPosition(tonight()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(settings.compareDocumentPosition(screen.getByText('Mieux manger aujourd’hui')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  test('under a planned meal, they head « Autres idées », never stated above the planned portions', () => {
    planned(entry('dinner', 2, 'dinner'));
    resolved();
    renderHome();
    expect(screen.queryByRole('button', { name: 'Réglage du repas' })).not.toBeInTheDocument();
    toggle('Autres idées');
    const fold = screen.getByText('Autres idées').closest('details')!;
    const settings = within(fold).getByRole('button', { name: 'Réglage du repas' });
    expect(settings.compareDocumentPosition(within(fold).getByTestId('suggestions')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  test('while the menus are read, they wait with the ideas instead of jumping once the menu is known', () => {
    Object.assign(menu, { isLoading: true, data: undefined });
    renderHome();
    expect(screen.queryByRole('button', { name: 'Réglage du repas' })).not.toBeInTheDocument();
  });

  test('their sheet stays open while a changed meal moves the line into « Autres idées »', () => {
    planned(entry('lunch', 2, 'lunch', { recipe_name: 'Salade de lentilles' }));
    resolved();
    renderHome();
    expect(screen.getByRole('button', { name: 'Réglage du repas' })).toBeInTheDocument(); // nothing planned tonight
    const mounts = mockSheetMounts;
    fireEvent.click(screen.getByRole('button', { name: 'Régler sur midi' })); // the lunch is planned
    expect(screen.queryByRole('button', { name: 'Réglage du repas' })).not.toBeInTheDocument(); // in the closed fold
    expect(mockSheetMounts).toBe(mounts);
    expect(tonight()).toHaveAttribute('tabindex', '-1'); // where the sheet gives the focus back
  });

  test('they stay for the day after leaving the page, and the next day starts afresh', () => {
    const first = renderHome();
    fireEvent.click(screen.getByRole('button', { name: 'Régler sur midi' }));
    first.unmount();
    const back = renderHome();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Qu’est-ce qu’on cuisine ce midi ?');
    back.unmount();
    nowValue = new Date('2026-11-26T10:00:00+01:00');
    renderHome();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Qu’est-ce qu’on cuisine ce soir ?');
  });

  test('they stay with their account', () => {
    renderHome();
    fireEvent.click(screen.getByRole('button', { name: 'Régler sur midi' }));
    expect(JSON.parse(localStorage.getItem(`v10-routine:${OWNER}:meal-context`)!)).toMatchObject({ day: '2026-11-25', value: { occasion: 'lunch' } });
  });
});

describe('home: the planned meal of today', () => {
  test('a planned and resolved dinner leads, with its photo and a link keeping source, servings and meal', () => {
    planned(entry('dinner', 2, 'dinner'), entry('tomorrow', 3, 'dinner'));
    resolved();
    renderHome();
    const card = tonight();
    expect(card).toHaveAccessibleName('Ton repas de ce soir');
    expect(within(card).getByText('Prévu dans tes menus · 25 min · 4 personnes')).toBeInTheDocument(); // after its name, no label above it
    const href = `/kitchen/recipes/${RECIPE}?source=recipes&servings=4&meal=dinner`;
    expect(within(card).getByRole('link', { name: 'Couscous de légumes' })).toHaveAttribute('href', href);
    expect(within(card).getByRole('link', { name: 'Voir la recette de ce soir' })).toHaveAttribute('href', href);
    expect(within(card).getByRole('link', { name: 'Voir Couscous de légumes' })).toHaveAttribute('href', href);
    expect(detailsCalls[0]).toEqual({ id: RECIPE, source: 'recipes' });
    expect(detailsOwners[0]).toBe(OWNER); // read by the same authorised reader as the recipe page, for this account
    expect(new Set(menuWeeks)).toEqual(new Set(['2026-11-23'])); // the Paris week, read once for the whole home
    expect(screen.queryByText('Suggestion mise en avant')).not.toBeInTheDocument();
  });

  test('other ideas are folded and read only once opened', () => {
    planned(entry('dinner', 2, 'dinner'));
    resolved();
    renderHome();
    expect(screen.queryByTestId('suggestions')).not.toBeInTheDocument();
    toggle('Autres idées');
    expect(screen.getByTestId('suggestions')).toHaveTextContent('Liste des suggestions');
  });

  test('while the recipe is checked, the title shows without photo nor link', () => {
    planned(entry('dinner', 2, 'dinner'));
    details = { isLoading: true, isError: false, error: null };
    renderHome();
    const card = tonight();
    expect(within(card).getByRole('heading', { name: 'Couscous de légumes' })).toBeInTheDocument();
    expect(within(card).getByRole('status')).toHaveTextContent('Vérification de la recette…');
    expect(within(card).queryByRole('link', { name: /Couscous|Voir la recette/ })).not.toBeInTheDocument();
    expect(within(card).queryByRole('img')).not.toBeInTheDocument();
  });

  test('a recipe no longer reachable keeps its title without link and offers to change the meal', () => {
    planned(entry('dinner', 2, 'dinner'));
    details = { isLoading: false, isError: true, error: Object.assign(new Error('absente'), { code: 'RECIPE_NOT_FOUND' }) };
    renderHome();
    const card = tonight();
    expect(within(card).getByText('Cette recette n’est plus accessible.')).toBeInTheDocument();
    expect(within(card).queryByRole('link', { name: /Voir/ })).not.toBeInTheDocument();
    expect(within(card).getByRole('link', { name: 'Changer le repas' })).toHaveAttribute('href', '/kitchen/meal-planning');
  });

  test('a recipe that cannot be read now offers a retry and to change the meal', () => {
    planned(entry('dinner', 2, 'dinner'));
    details = { isLoading: false, isError: true, error: Object.assign(new Error('indisponible'), { code: 'RECIPE_DETAILS_UNAVAILABLE' }) };
    renderHome();
    const card = tonight();
    expect(within(card).getByText('La recette ne peut pas être relue pour le moment.')).toBeInTheDocument();
    fireEvent.click(within(card).getByRole('button', { name: 'Réessayer' }));
    expect(detailsRefetch).toHaveBeenCalled();
    expect(within(card).getByRole('link', { name: 'Changer le repas' })).toBeInTheDocument();
  });

  test('a meal without a recipe keeps its title and offers to change it, reading nothing', () => {
    planned(entry('dinner', 2, 'dinner', { recipe_id: null, recipe_reference: null, recipe_name: 'Pizza du vendredi' }));
    renderHome();
    const card = tonight();
    expect(within(card).getByRole('heading', { name: 'Pizza du vendredi' })).toBeInTheDocument();
    expect(within(card).getByText('Ce repas n’est relié à aucune recette.')).toBeInTheDocument();
    expect(within(card).getByRole('link', { name: 'Changer le repas' })).toBeInTheDocument();
    expect(detailsCalls.every(call => call === undefined)).toBe(true);
  });

  test('a leftover opens the recipe of its meal, without a meal to mark as cooked', () => {
    planned(entry('origin', 1, 'dinner'), entry('left', 2, 'dinner', { recipe_id: null, recipe_reference: null, recipe_name: 'Reste : Couscous de légumes', servings: 2, leftover_of: 'origin' }));
    resolved();
    renderHome();
    const card = tonight();
    expect(within(card).getByText('Reste de Couscous de légumes')).toBeInTheDocument();
    expect(within(card).getByRole('link', { name: 'Voir la recette de ce soir' })).toHaveAttribute('href', `/kitchen/recipes/${RECIPE}?source=recipes&servings=2`);
  });

  test('a meal already cooked says so', () => {
    planned(entry('dinner', 2, 'dinner', { cooked_command_id: 'cooked' }));
    resolved();
    renderHome();
    expect(within(tonight()).getByText('Déjà cuisiné.')).toBeInTheDocument();
  });

  test('set on lunch, the lunch slot of today is the meal', () => {
    planned(entry('dinner', 2, 'dinner'), entry('lunch', 2, 'lunch', { recipe_name: 'Salade de lentilles' }));
    resolved();
    renderHome();
    fireEvent.click(screen.getByRole('button', { name: 'Régler sur midi' }));
    const card = tonight();
    expect(card).toHaveAccessibleName('Ton repas de ce midi');
    expect(within(card).getByRole('heading', { name: /Salade de lentilles/ })).toBeInTheDocument();
    expect(within(card).getByRole('link', { name: 'Voir la recette de ce midi' })).toBeInTheDocument();
  });

  test('set on a pause, the wording names the pause, never « repas de pour la pause »', () => {
    planned(entry('pause', 2, 'snack', { recipe_name: 'Compote maison' }));
    resolved();
    const { container } = renderHome();
    fireEvent.click(screen.getByRole('button', { name: 'Régler sur la pause' }));
    const card = tonight();
    expect(card).toHaveAccessibleName('Ta pause');
    expect(within(card).getByText(/^Prévu dans tes menus · /)).toBeInTheDocument();
    expect(within(card).getByRole('link', { name: 'Voir la recette de la pause' })).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/de pour la pause/);
  });

  test('while the menus are read for a pause, the status names it correctly', () => {
    Object.assign(menu, { isLoading: true, data: undefined });
    keepMeal({ occasion: 'snack' }); // the pause chosen earlier today
    renderHome();
    expect(within(tonight()).getByRole('status')).toHaveTextContent('Chargement de ta pause…');
  });

  test('offline, the card says the recipe will be checked when the network returns', () => {
    planned(entry('dinner', 2, 'dinner'));
    details = { isLoading: false, isError: false, error: null, fetchStatus: 'paused' };
    renderHome();
    const card = tonight();
    expect(within(card).getByRole('status')).toHaveTextContent('Hors ligne : la recette sera vérifiée au retour du réseau.');
    expect(within(card).getByRole('link', { name: 'Changer le repas' })).toBeInTheDocument();
  });

  test('while a retry reads again, the button says so and cannot be pressed twice', () => {
    planned(entry('dinner', 2, 'dinner'));
    details = { isLoading: false, isError: true, isFetching: true, error: Object.assign(new Error('indisponible'), { code: 'RECIPE_DETAILS_UNAVAILABLE' }) };
    renderHome();
    expect(within(tonight()).getByRole('button', { name: 'Nouvelle lecture…' })).toBeDisabled();
  });

  test('a recipe already read stays shown when a background read fails, unless it is now inaccessible', () => {
    planned(entry('dinner', 2, 'dinner'));
    details = { isLoading: false, isError: true, error: Object.assign(new Error('réseau'), { code: 'RECIPE_DETAILS_UNAVAILABLE' }), data: { recipe: { name: 'Couscous de légumes', image_url: null } } };
    const view = renderHome();
    expect(within(tonight()).getByRole('link', { name: 'Voir la recette de ce soir' })).toBeInTheDocument();
    details = { ...details, error: Object.assign(new Error('absente'), { code: 'RECIPE_NOT_FOUND' }) };
    view.rerender(<MemoryRouter><KitchenDashboard /></MemoryRouter>);
    expect(within(tonight()).queryByRole('link', { name: 'Voir la recette de ce soir' })).not.toBeInTheDocument();
    expect(within(tonight()).getByText('Cette recette n’est plus accessible.')).toBeInTheDocument();
  });

  test('a leftover of a meal from another week says so, rather than « no recipe »', () => {
    planned(entry('left', 2, 'dinner', { recipe_id: null, recipe_reference: null, recipe_name: 'Reste : Gratin', leftover_of: 'last-week' }));
    renderHome();
    expect(within(tonight()).getByText('Reste d’un repas d’une autre semaine : ouvre-le depuis tes menus.')).toBeInTheDocument();
  });

  test('a meal without a name keeps a readable title', () => {
    planned(entry('dinner', 2, 'dinner', { recipe_id: null, recipe_reference: null, recipe_name: '' }));
    renderHome();
    expect(within(tonight()).getByRole('heading', { name: 'Repas sans nom' })).toBeInTheDocument();
  });

  test('without a planned meal, the suggestion leads as before', () => {
    renderHome();
    expect(tonight()).toHaveAccessibleName('Idée pour ton repas');
    expect(screen.getByTestId('suggestions')).toHaveTextContent('Suggestion mise en avant');
  });

  test('next week is read only once the days to come reach it', () => {
    renderHome(); // Wednesday: tomorrow to Sunday
    expect(nextReads.every(([, enabled]) => !enabled)).toBe(true);
    nextReads.length = 0;
    nowValue = new Date('2026-11-27T10:00:00+01:00'); // Friday: Saturday to Tuesday
    renderHome();
    expect(nextReads).toContainEqual(['2026-11-30', true]);
    expect(screen.getByRole('link', { name: 'Lundi, Choisir un repas' })).toHaveAttribute('href', '/kitchen/meal-planning?week=2026-11-30&day=2026-11-30');
  });

  test('the menus are read once for the Paris week, even when UTC is still Sunday', () => {
    nowValue = new Date('2026-11-08T23:30:00Z'); // Monday 00:30 in Paris
    renderHome();
    expect(new Set(menuWeeks)).toEqual(new Set(['2026-11-09']));
  });

  test('menus slow to answer do not hold the suggestion back for long', () => {
    jest.useFakeTimers();
    try {
      Object.assign(menu, { isLoading: true, data: undefined });
      renderHome();
      expect(screen.queryByTestId('suggestions')).not.toBeInTheDocument();
      act(() => { jest.advanceTimersByTime(MENU_WAIT_MS); });
      expect(screen.getByTestId('suggestions')).toHaveTextContent('Suggestion mise en avant');
    } finally {
      jest.useRealTimers();
    }
  });

  test('while the menus are read, a status shows and no suggestion is mounted yet', () => {
    Object.assign(menu, { isLoading: true, data: undefined });
    renderHome();
    expect(within(tonight()).getByRole('status')).toHaveTextContent('Chargement de ton repas de ce soir…');
    expect(screen.queryByTestId('suggestions')).not.toBeInTheDocument();
  });
});

describe('home: one alert, then the rest in order', () => {
  test('failed menus are said once at the top, the suggestion stays, the week holds no alert', () => {
    Object.assign(menu, { isError: true, data: undefined });
    renderHome();
    const alerts = screen.getAllByRole('alert');
    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toHaveTextContent('Certaines données n’ont pas pu être lues : tes menus.');
    expect(screen.getByTestId('suggestions')).toHaveTextContent('Suggestion mise en avant');
    expect(within(screen.getByRole('complementary', { name: 'Les prochains jours' })).queryByRole('alert')).not.toBeInTheDocument();
  });

  test('menus and stock failing make one alert naming both, whose retry reads menus, stock and shopping', () => {
    Object.assign(menu, { isError: true, data: undefined });
    stock.error = new Error('stock');
    renderHome();
    const alerts = screen.getAllByRole('alert');
    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toHaveTextContent('Certaines données n’ont pas pu être lues : tes menus et ton stock.');
    fireEvent.click(within(alerts[0]).getByRole('button', { name: 'Réessayer' }));
    expect(menuRefetch).toHaveBeenCalled();
    expect(stock.refetch).toHaveBeenCalled();
    expect(shopping.refetch).toHaveBeenCalled();
  });

  test('a failure nothing can read again is said, without a useless retry', () => {
    localStorage.setItem(`v10-routine:${OWNER}:cooking-sessions`, '{not json');
    renderHome();
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Certaines données n’ont pas pu être lues : tes cuisines en cours.');
    expect(within(alert).queryByRole('button', { name: 'Réessayer' })).not.toBeInTheDocument();
  });

  test('things to check are folded with their count, after the stock to use soon', () => {
    share = { status: 'pending' };
    stock.inventory = [{ id: 'produce-1', quantity: 1, expiry_date: null, product: { name: 'Salade' } }];
    renderHome();
    expect(screen.getByRole('heading', { level: 2, name: 'À vérifier (2)' })).toBeInTheDocument();
    const fold = screen.getByText('À vérifier (2)').closest('details')!;
    expect(fold).not.toHaveAttribute('open');
    expect(within(fold).getByRole('link', { name: 'Reprendre le partage' })).toBeInTheDocument();
    expect(within(fold).getByRole('link', { name: 'Vérifier mon stock' })).toBeInTheDocument();
  });

  test('the daily advice is folded under its title and read only once opened', () => {
    renderHome();
    expect(screen.queryByText(/Contenu du conseil/)).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Mieux manger aujourd’hui' })).toBeInTheDocument();
    toggle('Mieux manger aujourd’hui');
    expect(screen.getByText('Contenu du conseil sans titre')).toBeInTheDocument();
  });

  test('blocks follow the order: resume, alert, tonight, stock to use, things to check, advice', () => {
    Object.assign(shopping, { getPurchasedCount: () => 2 });
    Object.assign(menu, { isError: true, data: undefined });
    share = { status: 'pending' };
    renderHome();
    const order = [
      screen.getByRole('heading', { name: 'Tes achats attendent leur rangement' }),
      screen.getByRole('alert'),
      tonight(),
      screen.getByRole('heading', { name: 'À utiliser bientôt' }),
      screen.getByText('À vérifier (1)'),
      screen.getByText('Mieux manger aujourd’hui'),
    ];
    for (let index = 1; index < order.length; index += 1) {
      expect(order[index - 1].compareDocumentPosition(order[index]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
  });
});
