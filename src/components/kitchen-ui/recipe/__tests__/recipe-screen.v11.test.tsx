import type { ReactNode } from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import RecipeScreen from '../RecipeScreen';
import { startCookingSession } from '@/services/cookingSessions';
import { fireRecipeAssistantAction } from '@/lib/recipeActions';
import { useRecipeEvaluation } from '@/hooks/useRecipeEvaluation';
import { difficultyLabel, ingredientStates, scaledQuantity } from '../recipeLook';

jest.mock('motion-plus/react', () => ({ AnimateNumber: ({ children }: { children: ReactNode }) => <span>{children}</span> }));
jest.mock('sonner', () => ({ toast: Object.assign(jest.fn(), { error: jest.fn() }) }));
// Comme les autres écrans : la feuille de vaul garde son animation de fermeture dans jsdom.
// Comme la vraie, elle rend le focus (onCloseAutoFocus) une fois fermée.
jest.mock('../../KitchenSheet', () => {
  const { useEffect, useRef } = jest.requireActual<typeof import('react')>('react');
  function KitchenSheet({ open, title, children, onCloseAutoFocus }: { open: boolean; title: string; children: ReactNode; onCloseAutoFocus?: (event: Event) => void }) {
    const wasOpen = useRef(open);
    useEffect(() => {
      if (wasOpen.current && !open) onCloseAutoFocus?.(new Event('focus', { cancelable: true }));
      wasOpen.current = open;
    }, [open, onCloseAutoFocus]);
    return open ? <div role="dialog" aria-label={title}>{children}</div> : null;
  }
  return { KitchenSheet };
});
jest.mock('@/components/recipes/RecipePendingChoice', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/recipes/RecipeLibraryActions', () => ({ __esModule: true, default: () => <p>Actions de bibliothèque</p> }));
jest.mock('@/components/recipes/RecipeSourcePreview', () => ({ __esModule: true, default: () => null }));
jest.mock('@/hooks/useRecipeLifecycle', () => ({ useRecipeExposure: () => ({ current: null }) }));

const OWNER = '00000000-0000-4000-8000-000000000001';
const ID = '10000000-0000-4000-8000-000000000001';
let mockBase: number | null = 4;
let mockEquipment: string[] | undefined;
let mockMeal: { data?: unknown; isLoading: boolean; isError: boolean; isFetching?: boolean } = { isLoading: false, isError: false };
const mockDelete = jest.fn();
jest.mock('@/hooks/useAuthenticatedUser', () => ({ useAuthenticatedUser: () => ({ id: OWNER }) }));
jest.mock('@/hooks/useRecipeDetails', () => ({ useRecipeDetails: (_owner: string, ref: { id: string; source: string }) => ({
  data: {
    recipe: { ...ref, canonicalId: ref.id, user_id: OWNER, name: 'Riz cantonais', description: 'Un riz sauté aux légumes.', servings: mockBase,
      prep_time: 10, cook_time: 15, rest_time: null, difficulty: 2, cuisine_category: 'Asiatique', image_url: '/riz.jpg', instructions: 'Cuire.\nSauter.',
      required_equipment: mockEquipment },
    ingredients: [
      { id: 'a', ingredient_name: 'Riz', quantity: 200, unit: 'g', is_essential: true },
      { id: 'b', ingredient_name: 'Œufs', quantity: 2, unit: 'pièces', is_essential: true },
      { id: 'c', ingredient_name: 'Sel', quantity: 1, unit: 'pincée', is_essential: true },
      { id: 'd', ingredient_name: 'Coriandre', quantity: null, unit: null, is_essential: false },
    ],
    instructions: ['Cuire le riz.', 'Sauter avec les œufs.'],
  },
  isFetching: false, error: null, refetch: jest.fn(),
}) }));
jest.mock('@/hooks/useRecipeEvaluation', () => ({ useRecipeEvaluation: jest.fn((ref: { id: string; source: string }, servings: number) => ({
  data: { reference: ref, servings, base_servings: mockBase, profile_version: 3, calculated_at: '2026-12-10T12:00:00Z',
    constraints: { status: 'compatible', findings: [], limitations: [] },
    availability: { status: 'missing',
      allocations: [{ ingredient_index: 0, quantity: 200, unit: 'g' }, { ingredient_index: 2, quantity: 1, unit: 'pincée' }],
      missing: [{ ingredient_index: 1, ingredient_name: 'Oeuf', quantity: 2, unit: 'pièces', reason: 'NOT_IN_STOCK', is_essential: true },
        { ingredient_index: 2, ingredient_name: 'Sel', quantity: 1, unit: 'pincée', reason: 'UNIT_INCOMPATIBLE', is_essential: true }],
      uncertainties: [], excluded_lots: [] },
    nutrition: { status: 'unavailable', known_ingredients: 0, total_ingredients: 4, per_serving: {}, sources: [], limitations: [] } },
  isLoading: false, isFetching: false, error: null, validServings: servings > 0 && servings <= 100, refetch: jest.fn(),
})) }));
jest.mock('@/hooks/useRecipes', () => ({ useRecipes: () => ({ deleteRecipe: mockDelete, fetchRecipes: jest.fn() }) }));
jest.mock('@/hooks/useRecipeFavorites', () => ({ useRecipeFavorites: () => ({ isFavorite: () => false, toggle: jest.fn(async () => undefined), isLoading: false, isError: false }) }));
jest.mock('@/lib/photoUpload', () => ({ uploadRecipePhoto: jest.fn() }));
jest.mock('@/services/recipeDetails', () => ({ saveRecipePhoto: jest.fn() }));
jest.mock('@/services/cookingSessions', () => ({ startCookingSession: jest.fn(async () => ({ id: 'session' })) }));
jest.mock('@/lib/recipeActions', () => ({ fireRecipeAssistantAction: jest.fn(async () => '1 ingrédient ajouté aux courses') }));
jest.mock('@/integrations/supabase/client', () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { user: { id: OWNER } } } }) },
  from: () => ({ insert: async () => ({ error: null }) }) } }));
jest.mock('@/lib/api', () => ({ ApiError: class extends Error { status: number; constructor(message: string, options: { status: number }) { super(message); this.status = options.status; } } }));
const mockMealRefetch = jest.fn();
jest.mock('@/hooks/usePlannedMeal', () => ({ ...jest.requireActual('@/hooks/usePlannedMeal'),
  usePlannedMeal: (_owner: string, id: string | null) => ({ ...(id ? mockMeal : { isLoading: false, isError: false }), refetch: mockMealRefetch }) }));

function show(query = '?source=user_recipes&servings=2') {
  return render(
    <MemoryRouter initialEntries={[`/kitchen/recipes/${ID}${query}`]}>
      <Routes>
        <Route path="/kitchen/recipes/:id" element={<RecipeScreen id={ID} />} />
        <Route path="/kitchen/recipes" element={<p>Liste des recettes</p>} />
        <Route path="/kitchen/cooking/:id" element={<p>Session ouverte</p>} />
      </Routes>
    </MemoryRouter>,
  );
}
beforeEach(() => { jest.clearAllMocks(); mockBase = 4; mockEquipment = undefined; mockMeal = { isLoading: false, isError: false }; });

test('la fiche montre le titre, les portions choisies, ce que couvre le stock et les quantités mises à l’échelle', () => {
  show();
  expect(screen.getByRole('heading', { level: 1, name: 'Riz cantonais' })).toBeVisible();
  expect(screen.getByText('25 min')).toBeVisible();
  expect(screen.getByText('Facile')).toBeVisible();
  expect(screen.getByText('2 sur 3 en stock')).toBeVisible();
  expect(screen.getByText('Manque : Oeuf')).toBeVisible();
  // 200 g pour 4 personnes, 100 g pour 2.
  const list = within(screen.getByRole('region', { name: 'Ingrédients' }));
  expect(within(list.getByText('Riz').closest('li')!).getByText('100')).toBeVisible();
  expect(within(list.getByText('Œufs').closest('li')!).getByText('Manque')).toBeVisible();
  expect(within(list.getByText('Sel').closest('li')!).getByText('En stock, quantité à vérifier')).toBeVisible();
  expect(within(list.getByText('Coriandre').closest('li')!).getByText('Quantité à vérifier')).toBeVisible();
  expect(screen.getByText('Cuire le riz.')).toBeVisible();
  expect(screen.getByText('Actions de bibliothèque')).toBeInTheDocument();
});

test('les portions suivent le stepper, de 1 à 100, et relancent la vérification', () => {
  show('?source=user_recipes&servings=1');
  expect(screen.getByRole('button', { name: 'Une portion de moins' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Une portion de plus' }));
  expect(useRecipeEvaluation).toHaveBeenLastCalledWith({ id: ID, source: 'user_recipes' }, 2, expect.any(String), ID);
  expect(screen.getByRole('button', { name: 'Une portion de moins' })).toBeEnabled();
});

test('« Ajouter » envoie les manquants aux courses puis le confirme sur la carte', async () => {
  show();
  fireEvent.click(screen.getByRole('button', { name: 'Ajouter 1 ingrédient manquant aux courses' }));
  expect(fireRecipeAssistantAction).toHaveBeenCalledWith({ id: ID, source: 'user_recipes', name: 'Riz cantonais', servings: 2 }, 'add_missing');
  expect(await screen.findByText('Oeuf dans tes courses')).toBeVisible();
  // Pour d'autres portions, l'ajout n'est plus confirmé : les quantités ont changé.
  fireEvent.click(screen.getByRole('button', { name: 'Une portion de plus' }));
  expect(screen.queryByText('Oeuf dans tes courses')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Une portion de moins' }));
  expect(screen.getByText('Oeuf dans tes courses')).toBeVisible();
  // Le bouton sort en s'animant : il quitte la page une fois l'animation finie.
  await waitFor(() => expect(screen.queryByRole('button', { name: /manquant aux courses/ })).not.toBeInTheDocument());
});

test('« Cuisiner » ouvre la cuisine pour les portions choisies, avec le repas du menu quand il est lisible', async () => {
  mockMeal = { data: { id: '20000000-0000-4000-8000-000000000001', version: 3, cooked: false, recipe_id: ID }, isLoading: false, isError: false };
  show(`?source=user_recipes&servings=2&meal=20000000-0000-4000-8000-000000000001`);
  expect(screen.getByText('Repas du menu : il sera marqué cuisiné quand tu confirmeras la fin de la cuisine.')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Cuisiner' }));
  expect(startCookingSession).toHaveBeenCalledWith(OWNER, { id: ID, source: 'user_recipes' }, ['Cuire le riz.', 'Sauter avec les œufs.'], 2,
    { id: '20000000-0000-4000-8000-000000000001', version: 3 });
  expect(await screen.findByText('Session ouverte')).toBeVisible();
});

test('tant que le repas du menu n’est pas relu, la cuisine attend ; un échec propose de le relire', () => {
  mockMeal = { isLoading: false, isError: true };
  show(`?source=user_recipes&servings=2&meal=20000000-0000-4000-8000-000000000001`);
  expect(screen.getByRole('button', { name: 'Cuisiner' })).toBeDisabled();
  expect(screen.getByText('Lecture du repas du menu…')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Relire le repas' }));
  expect(mockMealRefetch).toHaveBeenCalled();
});

test('sans portions de base, la fiche le dit et la cuisine reste fermée', () => {
  mockBase = null;
  show('?source=user_recipes');
  expect(screen.getByText(/Les portions de base ne sont pas renseignées/)).toBeVisible();
  expect(screen.getByRole('button', { name: 'Cuisiner' })).toBeDisabled();
  expect(screen.getByText('Portions de base à renseigner')).toBeVisible();
});

test('« … » range partager, modifier, la photo et la suppression ; supprimer demande une confirmation', async () => {
  show('?source=recipes&servings=2');
  fireEvent.click(screen.getByRole('button', { name: 'Plus d’actions' }));
  const sheet = screen.getByRole('dialog', { name: 'Plus d’actions : Riz cantonais' });
  expect(within(sheet).getByRole('button', { name: 'Modifier la recette' })).toBeVisible();
  expect(within(sheet).getByRole('button', { name: 'Changer la photo' })).toBeVisible();
  fireEvent.click(within(sheet).getByRole('button', { name: 'Supprimer la recette' }));
  // La feuille « … » se ferme et rend le focus à son bouton avant que la suppression s'ouvre.
  expect(screen.queryByRole('dialog', { name: 'Plus d’actions : Riz cantonais' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Plus d’actions' })).toHaveFocus();
  const confirm = screen.getByRole('dialog', { name: 'Supprimer cette recette ?' });
  fireEvent.click(within(confirm).getByRole('button', { name: 'Supprimer' }));
  await waitFor(() => expect(mockDelete).toHaveBeenCalledWith(ID, 'recipes'));
  expect(await screen.findByText('Liste des recettes')).toBeVisible();
});

test('la rangée « Matériel » n’apparaît que si la recette déclare son matériel', () => {
  const { unmount } = show();
  expect(screen.queryByRole('heading', { name: 'Matériel' })).not.toBeInTheDocument();
  unmount();
  mockEquipment = ['rice cooker', ' wok ', 'wok'];
  show();
  expect(screen.getByRole('heading', { name: 'Matériel' })).toBeVisible();
  expect(screen.getByText('Rice cooker')).toBeVisible();
  expect(screen.getAllByText('Wok')).toHaveLength(1);
});

describe('recipeLook', () => {
  test('la difficulté se lit en mots', () => {
    expect([1, 2, 3, 4, 5].map(difficultyLabel)).toEqual(['Facile', 'Facile', 'Moyen', 'Difficile', 'Difficile']);
  });
  test('le manquant désigne sa ligne par sa position quand le nom concorde, sinon par le nom mot à mot', () => {
    const lines = [{ id: 'a', ingredient_name: 'Sel' }, { id: 'b', ingredient_name: 'Tomates concassées' }, { id: 'c', ingredient_name: 'Sel' }];
    const byIndex = ingredientStates(lines, [{ ingredient_index: 2, ingredient_name: 'sel', quantity: 1, unit: 'g', reason: 'NOT_IN_STOCK', is_essential: true }] as never);
    expect([...byIndex.keys()]).toEqual(['c']);
    const byName = ingredientStates(lines, [{ ingredient_index: 0, ingredient_name: 'tomate concassee', quantity: 1, unit: 'g', reason: 'NOT_IN_STOCK', is_essential: true }] as never);
    expect([...byName.keys()]).toEqual(['b']);
  });
  test('un manquant à acheter l’emporte sur un doute pour le même ingrédient', () => {
    const states = ingredientStates([{ id: 'x', ingredient_name: 'Tomates' }], [
      { ingredient_index: 0, ingredient_name: 'tomate', quantity: 1, unit: 'kg', reason: 'UNIT_INCOMPATIBLE', is_essential: true },
      { ingredient_index: 0, ingredient_name: 'Tomate', quantity: 1, unit: 'kg', reason: 'INSUFFICIENT_QUANTITY', is_essential: true },
    ] as never);
    expect(states.get('x')).toBe('buy');
  });
  test('les quantités suivent les portions, sans bruit de virgule', () => {
    expect(scaledQuantity(100, 1 / 3)).toBe(33.33);
    expect(scaledQuantity(null, 2)).toBeNull();
    expect(scaledQuantity(150, null)).toBe(150);
    expect(scaledQuantity(0.004, 1)).toBe(0.004);
    expect(scaledQuantity(1, 1 / 3)).toBe(0.333);
  });
});
