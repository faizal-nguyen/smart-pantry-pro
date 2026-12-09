import type { ReactNode } from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { toast } from 'sonner';
import { fireRecipeAssistantAction } from '@/lib/recipeActions';
import { startCookingSession } from '@/services/cookingSessions';
import TodayScreen from '../TodayScreen';

// Refonte 2026-12-09 : « Aujourd'hui » de la nouvelle interface, sur les données de l'accueil actuel.
const OWNER = '00000000-0000-4000-8000-000000000001';
const RECIPE = 'r-couscous';
const MEAL = '90000000-0000-4000-8000-000000000001';

const lot = (id: string, name: string, quantity: number, expiry: string | null) => ({
  id, product_id: `p-${id}`, quantity, unit: 'pièce', expiry_date: expiry, location: 'Réfrigérateur', stock_version: 1,
  created_at: '2026-11-01T00:00:00Z', updated_at: '2026-11-01T00:00:00Z', product: { id: `p-${id}`, name, category: 'legumes', unit_type: 'pièce' },
});
const entry = (id: string, day: number, name: string, extra: Record<string, unknown> = {}) => ({
  id, day_of_week: day, meal_type: 'dinner', recipe_id: RECIPE, recipe_reference: { id: RECIPE, source: 'recipes' }, recipe_name: name,
  servings: 4, prep_time: 10, cook_time: 15, version: 3, cooked_command_id: null, leftover_of: null, ...extra,
});
const idea = (id: string, name: string, missing: string[] = []) => ({
  id, name, reference: { id, source: 'recipes_catalog' }, servings: 2, duration_minutes: 20, image_url: null, score_total: 10,
  availability: {
    status: missing.length ? 'missing' : 'available', uncertainties: [], excluded_lots: [],
    allocations: [{ ingredient_index: 0, inventory_id: 'i', quantity: 1, unit: 'pièce', expected_version: 1 }],
    missing: missing.map((name, index) => ({ ingredient_index: index + 1, ingredient_name: name, quantity: 1, unit: 'pièce', reason: 'NOT_IN_STOCK', is_essential: true })),
  },
});

const state = {
  inventory: [lot('epinards', 'Épinards', 1, '2026-12-09'), lot('courgettes', 'Courgettes', 2, '2026-12-11'), lot('riz', 'Riz', 1, '2027-03-01')],
  menu: { data: { meal_plan_id: 'plan', week_start_date: '2026-12-07', entries: [entry(MEAL, 2, 'Couscous de légumes'), entry('m2', 4, 'Soupe de saison')] } as unknown, isLoading: false, isError: false },
  ideas: { cookable_now: [idea('i1', 'Curry de légumes'), idea('i2', 'Gratin de pâtes')], almost_cookable: [] as ReturnType<typeof idea>[], daily_pick: null as ReturnType<typeof idea> | null },
  missing: [{ ingredient_index: 3, ingredient_name: 'échalotes', quantity: 3, unit: 'pièce', reason: 'NOT_IN_STOCK', is_essential: true }],
  shoppingList: [] as unknown[],
  purchased: 0,
  baseServings: 4 as number | null,
  meal: { cooked: false, recipe_id: 'r-couscous' },
  mealError: false,
};
const mealRefetch = jest.fn();
const menuRefetch = jest.fn(), stockRefetch = jest.fn().mockResolvedValue(undefined), shoppingRefetch = jest.fn().mockResolvedValue(undefined);

jest.mock('sonner', () => ({ toast: Object.assign(jest.fn(), { error: jest.fn() }) }));
jest.mock('motion-plus/react', () => ({
  AnimateNumber: ({ children }: { children: ReactNode }) => <span>{children}</span>,
  Carousel: ({ items }: { items: ReactNode[] }) => <div>{items}</div>,
}));
jest.mock('@/hooks/useAuthenticatedUser', () => ({ useAuthenticatedUser: () => ({ id: '00000000-0000-4000-8000-000000000001' }) }));
jest.mock('@/hooks/useCalendarNow', () => ({ useCalendarNow: () => new Date('2026-12-09T10:00:00+01:00') }));
jest.mock('@/hooks/useInventory', () => ({ useInventory: () => ({ inventory: state.inventory, loading: false, error: null, refetch: stockRefetch }) }));
jest.mock('@/hooks/useShoppingList', () => ({
  useShoppingList: () => ({ shoppingList: state.shoppingList, getPurchasedCount: () => state.purchased, pendingTransfer: null, error: null, refetch: shoppingRefetch }),
}));
jest.mock('@/hooks/useRoutinePreferences', () => ({ useRoutinePreferences: () => ({ data: { introduction: 'done' }, update: jest.fn() }) }));
jest.mock('@/hooks/useNutritionProfile', () => ({ useNutritionProfile: () => ({ data: { profile: { version: 1, settings: {} } }, error: null }) }));
jest.mock('@/hooks/useDayMealContext', () => ({ useDayMealContext: () => [{ minutes: '', query: '', occasion: 'dinner', servings: '', craving: 'any' }, jest.fn()] }));
jest.mock('@/hooks/useWeeklyMenu', () => ({
  useWeeklyMenu: () => ({ ...state.menu, refetch: menuRefetch }),
  useWeeklyMenuRead: () => ({ data: undefined, isLoading: false, isError: false }),
}));
jest.mock('@/hooks/useRoutineMealIdeas', () => ({
  useRoutineMealIdeas: () => ({ data: state.ideas, isLoading: false, isError: false, refetch: jest.fn(), owner: '00000000-0000-4000-8000-000000000001' }),
}));
jest.mock('@/hooks/useRecipeDetails', () => ({
  useRecipeDetails: (_owner: string, reference?: { id: string }) => ({
    data: reference ? { recipe: { id: reference.id, source: 'recipes', name: 'Couscous de légumes rôtis', servings: state.baseServings, image_url: null, canonicalId: reference.id }, ingredients: [], instructions: ['Couper.', 'Cuire.'] } : undefined,
    isError: false, error: null, isFetching: false, fetchStatus: 'idle', refetch: jest.fn(),
  }),
}));
jest.mock('@/hooks/useRecipeEvaluation', () => ({
  useRecipeEvaluation: (reference?: unknown) => ({
    data: reference ? { availability: { status: 'missing', uncertainties: [], excluded_lots: [], missing: state.missing,
      allocations: [0, 1, 2].map(index => ({ ingredient_index: index, inventory_id: 'i', quantity: 1, unit: 'pièce', expected_version: 1 })) } } : undefined,
    error: null, isFetching: false,
  }),
}));
jest.mock('@/hooks/usePlannedMeal', () => ({
  usePlannedMeal: (_owner: string, id: string | null) => ({ data: id && !state.mealError ? { id, version: 3, ...state.meal } : undefined, isLoading: false, isFetching: false, isError: !!id && state.mealError, refetch: mealRefetch }),
}));
jest.mock('@/hooks/useRecipeLifecycle', () => ({ useRecipeExposure: () => ({ current: null }) }));
jest.mock('@/hooks/useRememberDailyPick', () => ({ useRememberDailyPick: jest.fn() }));
jest.mock('@/hooks/useStorageLocations', () => ({ useStorageLocations: () => ({ custom: [], available: true, create: jest.fn() }) }));
jest.mock('@/hooks/useConservationSettings', () => ({ useConservationSettings: () => ({ ready: true, settings: new Map() }) }));
jest.mock('@/lib/ownedStorage', () => ({ useOwnedValue: () => [[], jest.fn(), null], readOwnedValue: () => null }));
jest.mock('@/lib/recipeActions', () => ({ recipeActionToastTitle: () => 'Ingrédients ajoutés aux courses', fireRecipeAssistantAction: jest.fn() }));
jest.mock('@/services/cookingSessions', () => ({
  CookingSessionSchema: { safeParse: () => ({ success: false }) }, abandonCookingSession: jest.fn(), restoreCookingSession: jest.fn(), startCookingSession: jest.fn(),
}));
jest.mock('@/services/shareCaptures', () => ({ readShareCapture: () => null }));
jest.mock('@/components/recipes/MealContextPanel', () => ({ MealContextSheet: () => null }));
jest.mock('@/components/recipes/DailyFoodGuidance', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/inventory/QuickStockDialog', () => ({ __esModule: true, default: () => null }));

function Where() {
  const location = useLocation();
  return <p>Page : {location.pathname}</p>;
}
const renderScreen = () => render(
  <MemoryRouter initialEntries={['/kitchen']}>
    <Routes>
      <Route path="/kitchen" element={<TodayScreen />} />
      <Route path="*" element={<Where />} />
    </Routes>
  </MemoryRouter>,
);
const hero = () => screen.getByRole('article');

beforeAll(() => {
  window.scrollTo = jest.fn() as unknown as typeof window.scrollTo;
  Element.prototype.scrollIntoView = jest.fn();
});
beforeEach(() => {
  jest.clearAllMocks();
  state.menu = { data: { meal_plan_id: 'plan', week_start_date: '2026-12-07', entries: [entry(MEAL, 2, 'Couscous de légumes'), entry('m2', 4, 'Soupe de saison')] }, isLoading: false, isError: false };
  state.ideas = { cookable_now: [idea('i1', 'Curry de légumes'), idea('i2', 'Gratin de pâtes')], almost_cookable: [], daily_pick: null };
  state.missing = [{ ingredient_index: 3, ingredient_name: 'échalotes', quantity: 3, unit: 'pièce', reason: 'NOT_IN_STOCK', is_essential: true }];
  state.shoppingList = [];
  state.purchased = 0;
  state.baseServings = 4;
  state.meal = { cooked: false, recipe_id: 'r-couscous' };
  state.mealError = false;
});

test('le repas prévu ce soir mène la page, avec la part de la recette que le stock couvre', () => {
  renderScreen();
  expect(within(hero()).getByText('Prévu dans tes menus')).toBeTruthy();
  const name = within(hero()).getByRole('link', { name: 'Couscous de légumes' });
  expect(name.getAttribute('href')).toBe(`/kitchen/recipes/${RECIPE}?source=recipes&servings=4&meal=${MEAL}`);
  expect(within(hero()).getByText('25 min')).toBeTruthy();
  expect(within(hero()).getByText('3 ingrédients sur 4 en stock')).toBeTruthy();
  expect(screen.getByText('Il manque : échalotes')).toBeTruthy();
});

test('« Cuisiner » commence la cuisine du repas prévu, liée à ce repas, sans passer par la recette', async () => {
  (startCookingSession as jest.Mock).mockResolvedValue({ id: 's-1' });
  renderScreen();
  fireEvent.click(within(hero()).getByRole('button', { name: /Cuisiner/ }));
  await screen.findByText('Page : /kitchen/cooking/s-1');
  expect(startCookingSession).toHaveBeenCalledWith(OWNER, { id: RECIPE, source: 'recipes' }, ['Couper.', 'Cuire.'], 4, { id: MEAL, version: 3 });
});

test('un repas déjà cuisiné ne propose plus que sa recette', () => {
  state.menu = { ...state.menu, data: { meal_plan_id: 'plan', week_start_date: '2026-12-07', entries: [entry(MEAL, 2, 'Couscous de légumes', { cooked_command_id: 'c-1' })] } };
  renderScreen();
  expect(within(hero()).getByText('Déjà cuisiné.')).toBeTruthy();
  expect(within(hero()).queryByRole('button', { name: /Cuisiner/ })).toBeNull();
  expect(within(hero()).getByRole('link', { name: 'Voir la recette' })).toBeTruthy();
  expect(screen.queryByText(/Il manque/)).toBeNull();
});

test('« Ajouter » met les manquants aux courses par la commande de la recette, puis la carte le dit', async () => {
  (fireRecipeAssistantAction as jest.Mock).mockResolvedValue('Ingrédients ajoutés aux courses');
  renderScreen();
  fireEvent.click(screen.getByRole('button', { name: 'Ajouter aux courses' }));
  await screen.findByText('Échalotes dans tes courses');
  expect(fireRecipeAssistantAction).toHaveBeenCalledWith({ id: RECIPE, source: 'recipes', name: 'Couscous de légumes rôtis', servings: 4 }, 'add_missing');
  expect(toast).toHaveBeenCalledWith('Ingrédients ajoutés aux courses');
  expect(shoppingRefetch).toHaveBeenCalled();
  expect(screen.getByText('Tout sera prêt pour ce soir')).toBeTruthy();
});

test('un ajout refusé le dit et laisse le bouton', async () => {
  (fireRecipeAssistantAction as jest.Mock).mockRejectedValue(new Error('Réseau indisponible'));
  renderScreen();
  fireEvent.click(screen.getByRole('button', { name: 'Ajouter aux courses' }));
  await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Ajout non confirmé', { description: 'Réseau indisponible' }));
  expect(screen.getByRole('button', { name: 'Ajouter aux courses' })).toBeTruthy();
});

test('ce qui est déjà sur la liste de courses n’est pas proposé une seconde fois', () => {
  state.shoppingList = [{ id: 's', is_purchased: false, product: { id: 'p', name: 'Échalote', category: null, unit_type: null } }];
  renderScreen();
  expect(screen.getByText('Échalotes dans tes courses')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Ajouter aux courses' })).toBeNull();
});

test('sans repas prévu, l’idée du jour prend la place et sort du carrousel', () => {
  state.menu = { ...state.menu, data: { meal_plan_id: null, week_start_date: '2026-12-07', entries: [] } };
  state.ideas = { ...state.ideas, daily_pick: idea('i2', 'Gratin de pâtes') };
  renderScreen();
  expect(within(hero()).getByText('Idée du jour · tout est dans ton stock')).toBeTruthy();
  expect(within(hero()).getByRole('link', { name: 'Gratin de pâtes' })).toBeTruthy();
  const ideas = screen.getByRole('region', { name: 'Avec ce que tu as' });
  expect(within(ideas).getByText('Curry de légumes')).toBeTruthy();
  expect(within(ideas).queryByText('Gratin de pâtes')).toBeNull();
});

test('quand toutes les idées demandent un achat, le carrousel ne promet pas « avec ce que tu as »', () => {
  state.menu = { ...state.menu, data: { meal_plan_id: null, week_start_date: '2026-12-07', entries: [] } };
  state.ideas = { cookable_now: [idea('i4', 'Riz cantonais', ['œufs'])], almost_cookable: [idea('i3', 'Sauce tomate', ['huile d’olive'])], daily_pick: null };
  renderScreen();
  // Sans idée du jour du serveur, la carte ne prétend pas en être une.
  expect(within(hero()).getByText('Suggestion')).toBeTruthy();
  expect(within(hero()).getByRole('link', { name: 'Riz cantonais' })).toBeTruthy();
  const ideas = screen.getByRole('region', { name: 'Presque prêt' });
  expect(within(ideas).getByText('Manque : huile d’olive')).toBeTruthy();
});

test('« À sauver cette semaine » compte les produits à utiliser vite ; chacun ouvre sa fiche dans le stock', () => {
  renderScreen();
  const save = screen.getByRole('region', { name: 'À sauver cette semaine' });
  // VoiceOver lit la phrase écrite, pas le chiffre animé.
  expect(within(save).getByText(/produits à utiliser/).textContent).toBe('2 produits à utiliserdans les 7 jours');
  expect(within(save).getByRole('link', { name: /Épinards/ }).getAttribute('href')).toBe('/pantry/inventory?product=epinards');
  expect(within(save).getByRole('link', { name: /Courgettes/ })).toBeTruthy();
  expect(within(save).queryByRole('link', { name: /Riz/ })).toBeNull();
  expect(within(save).getByText('1 frais')).toBeTruthy();
});

test('rien ne presse : la carte le dit au lieu d’un zéro', () => {
  state.inventory = [lot('riz', 'Riz', 1, '2027-03-01')];
  renderScreen();
  const save = screen.getByRole('region', { name: 'À sauver cette semaine' });
  expect(within(save).getByText('Rien ne presse')).toBeTruthy();
});

test('les prochains jours : un repas prévu ouvre sa recette, un jour vide ouvre ce jour des menus', () => {
  renderScreen();
  const days = screen.getByRole('region', { name: 'Les prochains jours' });
  expect(within(days).getByRole('link', { name: 'Vendredi, Soupe de saison' }).getAttribute('href')).toBe(`/kitchen/recipes/${RECIPE}?source=recipes&servings=4&meal=m2`);
  expect(within(days).getByRole('link', { name: 'Demain, rien de prévu, choisir un repas' }).getAttribute('href'))
    .toBe('/kitchen/meal-planning?week=2026-12-07&day=2026-12-10');
});

test('des achats cochés à ranger passent en tête de page', () => {
  state.purchased = 2;
  renderScreen();
  const banner = screen.getByRole('link', { name: /Tes achats attendent leur rangement/ });
  expect(banner.getAttribute('href')).toBe('/shopping/list');
  expect(within(banner).getByText('2 produits cochés.')).toBeTruthy();
});

test('pendant la lecture des menus, la place du repas attend', () => {
  state.menu = { data: undefined, isLoading: true, isError: false };
  renderScreen();
  expect(screen.getByText('Chargement de ton repas…')).toBeTruthy();
  expect(screen.queryByRole('article')).toBeNull();
});

test('le repas du menu illisible : la cuisine attend, et « Relire le repas » le relit', () => {
  state.mealError = true;
  renderScreen();
  expect(within(hero()).getByRole('alert').textContent).toMatch(/n’a pas pu être relu/);
  fireEvent.click(within(hero()).getByRole('button', { name: 'Relire le repas' }));
  expect(mealRefetch).toHaveBeenCalled();
  expect(within(hero()).queryByRole('button', { name: /Cuisiner/ })).toBeNull();
});

test('un repas déjà cuisiné sur un autre appareil : « Cuisiner » prévient que le menu ne changera pas', async () => {
  state.meal = { cooked: true, recipe_id: 'r-couscous' };
  (startCookingSession as jest.Mock).mockResolvedValue({ id: 's-2' });
  renderScreen();
  expect(within(hero()).getByText(/Cuisiner à nouveau retirera le stock sans changer le menu/)).toBeTruthy();
  fireEvent.click(within(hero()).getByRole('button', { name: /Cuisiner/ }));
  await screen.findByText('Page : /kitchen/cooking/s-2');
  expect(startCookingSession).toHaveBeenCalledWith(OWNER, { id: RECIPE, source: 'recipes' }, ['Couper.', 'Cuire.'], 4, null);
});

test('sans portions de base, ni couverture ni ajout aux courses : la recette décide', () => {
  state.baseServings = null;
  renderScreen();
  expect(within(hero()).getByText(/portions de base ne sont pas renseignées/)).toBeTruthy();
  expect(within(hero()).queryByText(/en stock/)).toBeNull();
  expect(screen.queryByRole('button', { name: 'Ajouter aux courses' })).toBeNull();
  expect(within(hero()).getByRole('link', { name: 'Voir la recette' })).toBeTruthy();
});

test('un ajout partiel (des ingrédients à ajouter à la main) ne dit pas « tout sera prêt »', async () => {
  (fireRecipeAssistantAction as jest.Mock).mockResolvedValue('Ingrédients ajoutés aux courses · à ajouter à la main : persil');
  renderScreen();
  fireEvent.click(screen.getByRole('button', { name: 'Ajouter aux courses' }));
  await waitFor(() => expect(toast).toHaveBeenCalledWith('Ingrédients ajoutés aux courses · à ajouter à la main : persil'));
  expect(screen.queryByText('Tout sera prêt pour ce soir')).toBeNull();
  expect(screen.getByRole('button', { name: 'Ajouter aux courses' })).toBeTruthy();
});

test('quand l’idée affichée change, la carte des manquants repart de zéro', async () => {
  state.menu = { ...state.menu, data: { meal_plan_id: null, week_start_date: '2026-12-07', entries: [] } };
  state.ideas = { cookable_now: [], almost_cookable: [], daily_pick: idea('i5', 'Tarte aux poireaux', ['pâte brisée']) };
  (fireRecipeAssistantAction as jest.Mock).mockResolvedValue('Ingrédients ajoutés aux courses');
  const view = renderScreen();
  fireEvent.click(screen.getByRole('button', { name: 'Ajouter aux courses' }));
  await screen.findByText('Tout sera prêt pour ce soir');
  state.ideas = { cookable_now: [], almost_cookable: [], daily_pick: idea('i6', 'Quiche', ['crème']) };
  view.rerender(
    <MemoryRouter initialEntries={['/kitchen']}>
      <Routes>
        <Route path="/kitchen" element={<TodayScreen />} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );
  expect(within(hero()).getByRole('link', { name: 'Quiche' })).toBeTruthy();
  expect(screen.queryByText('Tout sera prêt pour ce soir')).toBeNull();
  expect(screen.getByRole('button', { name: 'Ajouter aux courses' })).toBeTruthy();
});
