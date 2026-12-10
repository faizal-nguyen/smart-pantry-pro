import type { ReactNode } from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import RecipesScreen from '../RecipesScreen';

// Refonte 2026-12-09, phase 2 : Recettes dans la nouvelle interface, sur les données de la page actuelle.
const OWNER = '00000000-0000-4000-8000-000000000001';

const item = (id: string, name: string, extra: Record<string, unknown> = {}) => ({
  reference: { id, source: 'recipes' }, name, image: null, image_origin: null, duration_minutes: 25, servings: 4, origin: 'mine', can_save: false, ...extra,
});
const page = (items: ReturnType<typeof item>[], extra: Record<string, unknown> = {}) => ({
  items, total: items.length, next_cursor: null, cuisines: [{ key: 'italienne', label: 'Italienne' }], calculated_at: '2026-12-09T10:00:00Z', ...extra,
});
const idea = (id: string, name: string) => ({
  id, name, reference: { id, source: 'recipes_catalog' }, servings: 2, duration_minutes: 20, image_url: null, score_total: 10,
  availability: { status: 'available', uncertainties: [], excluded_lots: [], missing: [], allocations: [] },
});

const state = {
  pages: [page([item('r1', 'Soupe de saison'), item('r2', 'Pain maison', { origin: 'catalog' }), item('r3', 'Riz express', { origin: 'public' })])] as ReturnType<typeof page>[],
  isPending: false,
  isError: false,
  error: null as unknown,
  hasNextPage: false,
  disabled: false,
  draftTotal: 2 as number | undefined,
  pendingImports: 0,
  ideas: { cookable_now: [idea('i1', 'Curry de légumes')], almost_cookable: [] as ReturnType<typeof idea>[], daily_pick: null },
  queued: [] as { recipe: { id: string; source: string }; queued_at: string }[],
  recipes: [] as { id: string; source: string; name: string; image_url: null; prep_time: number; cook_time: number; rest_time: number }[],
};
const filtersSeen: Record<string, unknown>[] = [];
const refetch = jest.fn(), fetchNextPage = jest.fn(), savePosition = jest.fn(), lifeSave = jest.fn().mockResolvedValue(undefined), addMutate = jest.fn();

jest.mock('motion-plus/react', () => ({
  AnimateNumber: ({ children }: { children: ReactNode }) => <span>{children}</span>,
  Carousel: ({ items }: { items: ReactNode[] }) => <div>{items}</div>,
}));
jest.mock('sonner', () => ({ toast: Object.assign(jest.fn(), { error: jest.fn() }) }));
// Comme les autres écrans : la feuille de vaul garde son animation de fermeture dans jsdom.
jest.mock('../../KitchenSheet', () => ({
  KitchenSheet: ({ open, title, children }: { open: boolean; title: string; children: ReactNode }) =>
    open ? <div role="dialog" aria-label={title}>{children}</div> : null,
}));
jest.mock('@/hooks/useAuthenticatedUser', () => ({ useAuthenticatedUser: () => ({ id: '00000000-0000-4000-8000-000000000001' }) }));
jest.mock('@/hooks/useCalendarNow', () => ({ useCalendarNow: () => new Date('2026-12-09T10:00:00+01:00') }));
jest.mock('@/hooks/useDayMealContext', () => ({ useDayMealContext: () => [{ minutes: '', query: '', occasion: 'dinner', servings: '', craving: 'any' }, jest.fn()] }));
jest.mock('@/hooks/useRoutineMealIdeas', () => ({
  useRoutineMealIdeas: () => ({ data: state.ideas, isLoading: false, isError: false, refetch: jest.fn(), owner: '00000000-0000-4000-8000-000000000001' }),
}));
jest.mock('@/hooks/useRecipeLibrary', () => ({
  recipeLibraryErrorCode: () => undefined,
  useRecipeLibrary: (filters: Record<string, unknown>) => {
    filtersSeen.push(filters);
    return {
      data: state.isPending ? undefined : { pages: state.pages }, isPending: state.isPending, isError: state.isError, error: state.error, isPlaceholderData: false,
      hasNextPage: state.hasNextPage, isFetchingNextPage: false, isFetchNextPageError: false, fetchNextPage, refetch, stale: false, disabled: state.disabled,
    };
  },
  useRecipeLibraryCount: () => state.draftTotal,
}));
jest.mock('@/hooks/useRecipeListReturn', () => ({ useRecipeListReturn: () => savePosition }));
jest.mock('@/hooks/useSocialRecipeImports', () => ({ useSocialRecipeImports: () => ({ pendingCount: state.pendingImports }) }));
jest.mock('@/hooks/useAddCatalogRecipe', () => ({ useAddCatalogRecipe: () => ({ mutate: addMutate, isPending: false }) }));
jest.mock('@/hooks/useRecipes', () => ({ useRecipes: () => ({ recipes: state.recipes, loading: false, error: null, fetchRecipes: jest.fn() }) }));
jest.mock('@/hooks/useCatalogRecipes', () => ({ useCatalogRecipes: () => ({ data: [] }) }));
jest.mock('@/hooks/useRecipeLifecycle', () => ({
  useRecipeExposure: () => null,
  useRecipeLifecycle: () => ({
    data: { recipes: state.queued, eligibility: [] }, isLoading: false, isError: false, refetch: jest.fn(), save: lifeSave,
    stateFor: (ref: { id: string; source: string }) => state.queued.find(entry => entry.recipe.id === ref.id && entry.recipe.source === ref.source),
  }),
}));
jest.mock('@/lib/recipeRediscovery', () => ({ selectRecipeShelves: () => ({ rediscover: [], weekend: [] }) }));
jest.mock('@/components/recipes/RecipePendingChoice', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/recipes/RoutineRecipeLibraryLegacy', () => ({ __esModule: true, default: () => <div>Ancienne bibliothèque</div> }));
jest.mock('@/components/recipes/tabs/RecipeImportTab', () => ({ __esModule: true, default: () => <div>Import monté</div> }));
jest.mock('@/components/recipes/discovery/RecipeDiscovery', () => ({ __esModule: true, default: () => <div>Découverte montée</div> }));
jest.mock('@/components/recipes/discovery/DiscoveryDraftEditor', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/recipes/AddRecipeDialog', () => ({ __esModule: true, default: () => <div>Formulaire d’écriture</div> }));

let location = '';
function Where() {
  const current = useLocation();
  location = current.pathname + current.search;
  return null;
}
const renderAt = (url = '/kitchen/recipes') => render(
  <MemoryRouter initialEntries={[url]}>
    <Routes><Route path="/kitchen/recipes" element={<><RecipesScreen /><Where /></>} /></Routes>
  </MemoryRouter>,
);
const lastFilters = () => filtersSeen[filtersSeen.length - 1];

beforeEach(() => {
  jest.clearAllMocks();
  filtersSeen.length = 0;
  Object.assign(state, {
    pages: [page([item('r1', 'Soupe de saison'), item('r2', 'Pain maison', { origin: 'catalog' }), item('r3', 'Riz express', { origin: 'public' })])],
    isPending: false, isError: false, error: null, hasNextPage: false, disabled: false, draftTotal: 2, pendingImports: 0, queued: [], recipes: [],
  });
});

describe('Recettes, nouvelle interface', () => {
  it('montre les idées, les envies et toute la bibliothèque quand on parcourt', () => {
    state.queued = [{ recipe: { id: 'r9', source: 'recipes' }, queued_at: '2026-12-08T10:00:00Z' }];
    state.recipes = [{ id: 'r9', source: 'recipes', name: 'Gratin dauphinois', image_url: null, prep_time: 20, cook_time: 50, rest_time: 0 }];
    renderAt();
    expect(screen.getByRole('heading', { level: 1, name: 'Recettes' })).toBeInTheDocument();
    expect(screen.getByText('3 recettes dans ton carnet')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Avec ce que tu as' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Curry de légumes/ })).toBeInTheDocument();
    const soon = screen.getByRole('region', { name: 'À cuisiner bientôt' });
    expect(within(soon).getByRole('link', { name: /Gratin dauphinois/ })).toHaveAttribute('href', '/kitchen/recipes/r9?source=recipes');
    const library = screen.getByRole('list', { name: 'Bibliothèque de recettes' });
    expect(within(library).getAllByRole('link')).toHaveLength(3);
    expect(within(library).getByRole('link', { name: /Pain maison.*Catalogue/ })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Toutes tes recettes' })).toBeInTheDocument();
    // Les menus vivent sous Recettes : le sélecteur y mène.
    expect(screen.getByRole('link', { name: 'Menus' })).toHaveAttribute('href', '/kitchen/meal-planning');
  });

  it('cherche après la pause et cache les étagères pendant la recherche', async () => {
    renderAt();
    fireEvent.change(screen.getByRole('searchbox', { name: 'Rechercher parmi toutes les recettes' }), { target: { value: 'soupe' } });
    expect(screen.queryByRole('heading', { name: 'Avec ce que tu as' })).not.toBeInTheDocument();
    await waitFor(() => expect(lastFilters()).toMatchObject({ q: 'soupe' }));
    expect(location).toBe('/kitchen/recipes?search=soupe');
    expect(screen.getByRole('heading', { name: 'Résultats' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Effacer la recherche' }));
    await waitFor(() => expect(location).toBe('/kitchen/recipes'));
    expect(screen.getByRole('searchbox')).toHaveFocus();
  });

  it('demande trois lettres avant de chercher', async () => {
    renderAt('/kitchen/recipes?search=so');
    expect(await screen.findByText('Tape au moins 3 lettres pour chercher.')).toBeInTheDocument();
    expect(lastFilters()).not.toHaveProperty('q');
  });

  it('filtre par origine depuis les puces', () => {
    renderAt();
    fireEvent.click(screen.getByRole('button', { name: 'Mes recettes' }));
    expect(location).toBe('/kitchen/recipes?filter=personal');
    expect(lastFilters()).toMatchObject({ origin: 'personal' });
    expect(screen.getByRole('button', { name: 'Mes recettes' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('heading', { name: 'Mes recettes' })).toBeInTheDocument();
  });

  it('applique les filtres de la feuille seulement avec « Voir », puis les retire un par un', async () => {
    renderAt();
    fireEvent.click(screen.getByRole('button', { name: 'Filtres' }));
    const sheet = await screen.findByRole('dialog');
    fireEvent.click(within(sheet).getByRole('button', { name: 'Facile' }));
    expect(within(sheet).getByRole('button', { name: 'Facile' })).toHaveAttribute('aria-pressed', 'true');
    expect(location).toBe('/kitchen/recipes');
    fireEvent.click(within(sheet).getByRole('button', { name: 'Voir 2 recettes' }));
    await waitFor(() => expect(location).toBe('/kitchen/recipes?difficulty=easy'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(lastFilters()).toMatchObject({ difficulty: 'easy' });
    expect(screen.getByRole('button', { name: 'Filtres, 1 actif' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Retirer le filtre/ }));
    expect(location).toBe('/kitchen/recipes');
  });

  it('propose de retirer la recherche quand elle ne trouve rien', async () => {
    state.pages = [page([])];
    renderAt('/kitchen/recipes?search=introuvable');
    expect(await screen.findByText('Aucune recette pour cette recherche.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retirer la recherche' }));
    await waitFor(() => expect(location).toBe('/kitchen/recipes'));
  });

  it('dit quand la bibliothèque ne peut pas être lue et propose de réessayer', () => {
    state.isError = true;
    state.pages = [];
    renderAt();
    expect(screen.getByRole('alert')).toHaveTextContent('Tes recettes ne peuvent pas être lues.');
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(refetch).toHaveBeenCalled();
  });

  it('montre les recettes masquées faute d’information', () => {
    state.pages = [page([item('r1', 'Soupe de saison')], { hidden_unknown: { count: 2, by_facet: { time: 2 } } })];
    renderAt('/kitchen/recipes?time=30');
    fireEvent.click(screen.getByRole('button', { name: 'Les afficher' }));
    expect(location).toBe('/kitchen/recipes?time=30&unknown=show');
  });

  it('charge les recettes suivantes et garde la position avant d’ouvrir une recette', () => {
    state.hasNextPage = true;
    renderAt();
    fireEvent.click(screen.getByRole('button', { name: 'Voir plus de recettes' }));
    expect(fetchNextPage).toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole('list', { name: 'Bibliothèque de recettes' })).getByRole('link', { name: /Soupe de saison/ }));
    expect(savePosition).toHaveBeenCalledWith('recipe-card-recipes-r1');
  });

  it('revient à l’ancienne liste quand le serveur ne lit plus la bibliothèque', () => {
    state.disabled = true;
    renderAt();
    expect(screen.getByText('Ancienne bibliothèque')).toBeInTheDocument();
  });

  it('ajoute par un seul « + » : importer ouvre l’import sous la nouvelle interface', async () => {
    state.pendingImports = 2;
    renderAt();
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter une recette, 2 imports à vérifier' }));
    const sheet = await screen.findByRole('dialog');
    fireEvent.click(within(sheet).getByRole('button', { name: 'Importer une recette, 2 à vérifier' }));
    await waitFor(() => expect(location).toBe('/kitchen/recipes?tab=import'));
    expect(await screen.findByText('Import monté')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Importer' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: 'Recettes' }));
    await waitFor(() => expect(location).toBe('/kitchen/recipes'));
  });

  it('écrire une recette ouvre le formulaire', async () => {
    renderAt();
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter une recette' }));
    const sheet = await screen.findByRole('dialog');
    await act(async () => { fireEvent.click(within(sheet).getByRole('button', { name: 'Écrire une recette' })); });
    expect(await screen.findByText('Formulaire d’écriture')).toBeInTheDocument();
  });

  it('montre la découverte sous la nouvelle interface', async () => {
    renderAt('/kitchen/recipes?tab=discover');
    expect(await screen.findByText('Découverte montée')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Découvrir' })).toBeInTheDocument();
    expect(OWNER).toHaveLength(36);
  });
  it('garde une recette pour bientôt depuis sa carte', async () => {
    state.queued = [{ recipe: { id: 'r3', source: 'recipes' }, queued_at: '2026-12-08T10:00:00Z' }];
    renderAt('/kitchen/recipes?filter=personal');
    const library = screen.getByRole('list', { name: 'Bibliothèque de recettes' });
    fireEvent.click(within(library).getByRole('button', { name: 'Ajouter à À cuisiner bientôt : Soupe de saison' }));
    await waitFor(() => expect(lifeSave).toHaveBeenCalledWith({ id: 'r1', source: 'recipes' }, 'queue'));
    const queued = within(library).getByRole('button', { name: 'Retirer de À cuisiner bientôt : Riz express' });
    expect(queued).toHaveAttribute('aria-pressed', 'true');
    expect(within(library).queryByRole('button', { name: /Enregistrer dans mes recettes : Soupe/ })).toBeNull();
  });

  it('enregistre une recette du catalogue que le serveur dit enregistrable', () => {
    state.pages = [page([item('c1', 'Taboulé', { origin: 'catalog', can_save: true, reference: { id: 'c1', source: 'recipes_catalog' } })])];
    renderAt('/kitchen/recipes?filter=favorites');
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer dans mes recettes : Taboulé' }));
    expect(addMutate).toHaveBeenCalledWith({ catalogRecipeId: 'c1' }, expect.anything());
  });

  it('signale les ingrédients à vérifier pour un régime et ce qui manque à la carte', () => {
    state.pages = [page([item('r1', 'Soupe de saison', { diet_status: 'verify', duration_minutes: null, servings: null })])];
    renderAt('/kitchen/recipes?diet=vegan');
    const card = within(screen.getByRole('list', { name: 'Bibliothèque de recettes' })).getByRole('link', { name: /Soupe de saison/ });
    expect(card).toHaveTextContent('Ingrédients à vérifier pour ce régime');
    expect(card).toHaveTextContent('Portions à vérifier · Durée à vérifier');
  });

  it('garde une envie qui ne peut plus être relue : sa carte ouvre la fiche pour la retirer', () => {
    state.queued = [{ recipe: { id: 'gone', source: 'recipes' }, queued_at: '2026-12-08T10:00:00Z' }];
    renderAt();
    const soon = screen.getByRole('region', { name: 'À cuisiner bientôt' });
    expect(within(soon).getByRole('link', { name: /Recette gardée/ })).toHaveAttribute('href', '/kitchen/recipes/gone?source=recipes');
  });

  it('garde l’ancienne liste toute la visite une fois la bibliothèque coupée', () => {
    state.disabled = true;
    const view = renderAt();
    expect(screen.getByText('Ancienne bibliothèque')).toBeInTheDocument();
    state.disabled = false;
    view.rerender(<MemoryRouter initialEntries={['/kitchen/recipes']}><Routes><Route path="/kitchen/recipes" element={<RecipesScreen />} /></Routes></MemoryRouter>);
    expect(screen.getByText('Ancienne bibliothèque')).toBeInTheDocument();
  });

  it('nomme le champ de recherche sans le bouton qui l’efface', () => {
    renderAt('/kitchen/recipes?search=soupe');
    expect(screen.getByRole('searchbox', { name: 'Rechercher parmi toutes les recettes' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Effacer la recherche' })).toBeInTheDocument();
  });
});
