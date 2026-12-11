import { readEditableRecipe, RecipeEditError, saveEditedRecipe, type RecipeEditDraft } from '../recipeEdit';
import { invalidateUnifiedRecipeCache } from '@/lib/recipeSource';
import { dispatchAgentDbChanged } from '@/lib/agentEvents';

// Refonte, édition d'une recette : la lecture fraîche et l'enregistrement d'un seul tenant.
const OWNER = '00000000-0000-4000-8000-000000000001';
const ID = '30000000-0000-4000-8000-000000000001';
type Answer = { data: unknown; error: { message: string } | null };
let mockAnswers: Record<string, Answer> = {};
const mockCalls: Array<{ table: string; filters: unknown[][]; orders: unknown[][] }> = [];
const mockRpc = jest.fn();
jest.mock('@/lib/recipeSource', () => ({ invalidateUnifiedRecipeCache: jest.fn() }));
jest.mock('@/lib/agentEvents', () => ({ dispatchAgentDbChanged: jest.fn() }));
jest.mock('@/integrations/supabase/client', () => ({ supabase: {
  from: (table: string) => {
    const call = { table, filters: [] as unknown[][], orders: [] as unknown[][] };
    mockCalls.push(call);
    const query: Record<string, unknown> = {
      select: () => query,
      eq: (key: string, value: unknown) => { call.filters.push([key, value]); return query; },
      order: (key: string, options?: unknown) => { call.orders.push(options === undefined ? [key] : [key, options]); return query; },
      abortSignal: () => query,
      maybeSingle: () => Promise.resolve(mockAnswers[table]),
      then: (resolve: (value: Answer) => unknown) => Promise.resolve(mockAnswers[table]).then(resolve),
    };
    return query;
  },
  rpc: (...args: unknown[]) => mockRpc(...args),
} }));

const ROW = {
  id: ID, user_id: OWNER, name: 'Sauce tomate', description: null, instructions: 'Chauffer l’huile.\nAjouter les tomates.',
  cuisine_category: null, meal_type: 'dinner', prep_time: 5, cook_time: 20, rest_time: null, servings: 4, difficulty: 2,
  updated_at: '2026-12-11T10:00:00.123456+00:00', image_url: '/photo.jpg',
};
const INGREDIENTS = [
  { id: 'i1', recipe_id: ID, ingredient_name: 'Tomates concassées', quantity: '200.00', unit: 'g', is_essential: true, notes: null },
  { id: 'i2', recipe_id: ID, ingredient_name: 'Sel', quantity: null, unit: null, is_essential: false, notes: 'fin' },
];
const DRAFT: RecipeEditDraft = {
  name: ' Sauce tomate ', description: '  ', cuisineCategory: 'Italienne ', mealType: '', prepTime: 5, cookTime: 25, restTime: 0,
  servings: 2, difficulty: 3, steps: [' Chauffer. ', '', 'Servir.'],
  ingredients: [
    { id: 'i1', name: ' Tomates ', quantity: 1.5, unit: ' kg ', essential: true, notes: ' ' },
    { name: 'Basilic', quantity: null, unit: null, essential: false, notes: 'frais' },
  ],
};

beforeEach(() => {
  jest.clearAllMocks();
  mockCalls.length = 0;
  mockAnswers = { recipes: { data: ROW, error: null }, recipe_ingredients: { data: INGREDIENTS, error: null } };
});

describe('lire ce qu’on modifie', () => {
  test('la recette de son propriétaire, ses ingrédients dans l’ordre enregistré, ses étapes séparées', async () => {
    const recipe = await readEditableRecipe(OWNER, ID);
    expect(mockCalls[0]).toMatchObject({ table: 'recipes', filters: [['id', ID], ['user_id', OWNER]] });
    expect(mockCalls[1]).toMatchObject({
      table: 'recipe_ingredients', filters: [['recipe_id', ID]],
      orders: [['order_index', { ascending: true, nullsFirst: false }], ['created_at']],
    });
    expect(recipe).toMatchObject({
      id: ID, updatedAt: ROW.updated_at, name: 'Sauce tomate', description: '', mealType: 'dinner', restTime: 0,
      steps: ['Chauffer l’huile.', 'Ajouter les tomates.'],
    });
    // La quantité textuelle de PostgREST devient un nombre.
    expect(recipe.ingredients).toEqual([
      { id: 'i1', name: 'Tomates concassées', quantity: 200, unit: 'g', essential: true, notes: null },
      { id: 'i2', name: 'Sel', quantity: null, unit: null, essential: false, notes: 'fin' },
    ]);
  });

  test('une recette absente, ou d’un autre compte, se dit « missing »', async () => {
    mockAnswers.recipes = { data: null, error: null };
    await expect(readEditableRecipe(OWNER, ID)).rejects.toMatchObject({ kind: 'missing' });
  });

  test('une ligne d’ingrédient illisible fait échouer la lecture : l’enregistrement l’aurait effacée', async () => {
    mockAnswers.recipe_ingredients = { data: [...INGREDIENTS, { id: 'i3', recipe_id: ID, ingredient_name: 42 }], error: null };
    await expect(readEditableRecipe(OWNER, ID)).rejects.toMatchObject({ kind: 'unavailable' });
  });

  test('une lecture refusée se dit « unavailable »', async () => {
    mockAnswers.recipe_ingredients = { data: null, error: { message: 'boom' } };
    await expect(readEditableRecipe(OWNER, ID)).rejects.toMatchObject({ kind: 'unavailable' });
  });
});

describe('enregistrer d’un seul tenant', () => {
  test('la recette et ses ingrédients partent ensemble, avec la version lue', async () => {
    mockRpc.mockResolvedValue({ data: { recipe_id: ID, updated_at: '2026-12-11T11:00:00+00:00', ingredients: 2 }, error: null });
    await expect(saveEditedRecipe(ID, ROW.updated_at, DRAFT)).resolves.toBe('2026-12-11T11:00:00+00:00');
    expect(mockRpc).toHaveBeenCalledWith('update_recipe_with_ingredients', {
      p_recipe_id: ID,
      p_expected_updated_at: ROW.updated_at,
      p_recipe: {
        name: 'Sauce tomate', description: null, instructions: 'Chauffer.\nServir.', cuisine_category: 'Italienne', meal_type: null,
        prep_time: 5, cook_time: 25, rest_time: 0, servings: 2, difficulty: 3,
      },
      p_ingredients: [
        { id: 'i1', ingredient_name: 'Tomates', quantity: 1.5, unit: 'kg', is_essential: true, notes: null },
        { ingredient_name: 'Basilic', quantity: null, unit: null, is_essential: false, notes: 'frais' },
      ],
    });
    expect(invalidateUnifiedRecipeCache).toHaveBeenCalledWith(ID);
    expect(dispatchAgentDbChanged).toHaveBeenCalledWith(['recipes', 'recipe_ingredients']);
  });

  test.each([
    ['RECIPE_CHANGED', 'changed', /a changé depuis que tu l’as ouverte/],
    ['RECIPE_NOT_FOUND', 'missing', /n’existe plus/],
    ['INVALID_QUANTITY', 'invalid', /pas été acceptée/],
    ['INVALID_RECIPE', 'invalid', /pas été acceptée/],
    ['TypeError: Failed to fetch', 'unavailable', /pas pu être confirmé/],
    ['Could not find the function public.update_recipe_with_ingredients', 'unavailable', /pas pu être confirmé/],
  ])('« %s » devient une erreur %s, en français, et rien n’est rafraîchi', async (message, kind, text) => {
    mockRpc.mockResolvedValue({ data: null, error: { message } });
    const failure = saveEditedRecipe(ID, ROW.updated_at, DRAFT);
    await expect(failure).rejects.toBeInstanceOf(RecipeEditError);
    await expect(failure).rejects.toMatchObject({ kind, message: expect.stringMatching(text) });
    expect(invalidateUnifiedRecipeCache).not.toHaveBeenCalled();
    expect(dispatchAgentDbChanged).not.toHaveBeenCalled();
  });
});
