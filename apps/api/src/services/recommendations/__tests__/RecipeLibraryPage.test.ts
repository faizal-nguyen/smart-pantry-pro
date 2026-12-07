import {
  RECIPE_LIBRARY_PAGE_SIZE, RecipeLibraryCursorError, RecipeLibraryPageSchema, RecipeLibraryQuerySchema,
  recipeLibraryCards, selectRecipeLibraryPage,
  type LibraryCatalogRow, type LibraryRecipeRow, type LibraryRecipeTableRow, type RecipeLibraryQueryInput, type RecipeLibraryRows,
} from '@smart/shared';

const OWNER = '00000000-0000-4000-8000-000000000001';
const OTHER = '00000000-0000-4000-8000-000000000002';
const PRODUCT = '10000000-0000-4000-8000-000000000001';
const NOW = new Date('2026-12-07T12:00:00Z');
const uuid = (prefix: number, n: number) => `${prefix}0000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const at = (hour: number) => new Date(Date.UTC(2026, 10, 1) + hour * 3_600_000).toISOString();

const recipe = (n: number, patch: Partial<LibraryRecipeTableRow> = {}): LibraryRecipeTableRow => ({
  id: uuid(3, n), user_id: OWNER, name: `Recette ${n}`, image_url: null, prep_time: 10, cook_time: 20, rest_time: null, servings: 4,
  cuisine_category: null, tags: [], created_at: at(n), updated_at: at(n), recipe_ingredients: [], ...patch,
});
const catalogRow = (n: number, patch: Partial<LibraryCatalogRow> = {}): LibraryCatalogRow => ({
  id: uuid(6, n), title: `Catalogue ${n}`, photo_url: null, prep_time: 5, cook_time: 5, rest_time: null, servings: 2,
  tags: [], ingredients_json: [], created_at: at(n), updated_at: at(n), ...patch,
});
const userRecipe = (n: number, catalog: LibraryCatalogRow | null, patch: Partial<LibraryRecipeRow> = {}): LibraryRecipeRow => ({
  id: uuid(7, n), user_id: OWNER, is_from_catalog: !!catalog, catalog_recipe: catalog, custom_title: catalog ? null : `Perso ${n}`,
  custom_ingredients_json: catalog ? null : [], custom_photo_url: null, personal_tags: [], personal_rating: null, custom_modifications: null,
  created_at: at(n), updated_at: at(n), ...patch,
});
const rowsOf = (rows: Partial<RecipeLibraryRows>): RecipeLibraryRows => ({ recipes: [], userRecipes: [], catalog: [], ...rows });
function page(rows: Partial<RecipeLibraryRows>, query: RecipeLibraryQueryInput = {}, favorites: string[] = [], owner = OWNER) {
  return selectRecipeLibraryPage(recipeLibraryCards(OWNER, rowsOf(rows)), RecipeLibraryQuerySchema.parse(query), { owner, favorites, now: NOW });
}
const refs = (result: ReturnType<typeof page>) => result.items.map(item => `${item.reference.source}:${item.reference.id}`);

describe('recipe library cards', () => {
  const saved = catalogRow(1, { title: 'Riz express', photo_url: ' https://img.test/riz.jpg ' });
  const rows = {
    recipes: [recipe(4, { name: 'Pain maison', image_url: 'https://img.test/pain.jpg' }), recipe(3, { user_id: OTHER, name: 'Soupe publique', prep_time: null })],
    userRecipes: [userRecipe(2, saved)],
    catalog: [saved, catalogRow(2, { title: 'Taboulé' })],
  };

  it('shows a saved catalogue recipe once, as the saved copy', () => {
    const result = page(rows);
    expect(result.total).toBe(4);
    expect(result.items).toEqual([
      { reference: { source: 'recipes', id: uuid(3, 4) }, name: 'Pain maison', image: 'https://img.test/pain.jpg', image_origin: null, duration_minutes: 30, servings: 4, origin: 'mine', can_save: false },
      { reference: { source: 'recipes', id: uuid(3, 3) }, name: 'Soupe publique', image: null, image_origin: null, duration_minutes: null, servings: 4, origin: 'public', can_save: false },
      { reference: { source: 'user_recipes', id: uuid(7, 2) }, queue_reference: { source: 'recipes_catalog', id: saved.id }, name: 'Riz express', image: 'https://img.test/riz.jpg', image_origin: 'catalog', duration_minutes: 10, servings: 2, origin: 'mine', can_save: false },
      { reference: { source: 'recipes_catalog', id: uuid(6, 2) }, name: 'Taboulé', image: null, image_origin: null, duration_minutes: 10, servings: 2, origin: 'catalog', can_save: true },
    ]);
    expect(RecipeLibraryPageSchema.parse(result)).toEqual(result);
    expect(result.calculated_at).toBe(NOW.toISOString());
  });

  it('orders by date added across own recipes and saved copies, then the catalogue by title', () => {
    const result = page({ recipes: [recipe(1), recipe(5)], userRecipes: [userRecipe(3, null)], catalog: [catalogRow(1, { title: 'Zeste' }), catalogRow(2, { title: 'Ébly' }), catalogRow(3, { title: 'Avocat' })] });
    expect(result.items.map(item => item.name)).toEqual(['Recette 5', 'Perso 3', 'Recette 1', 'Avocat', 'Ébly', 'Zeste']);
  });

  it('offers known cuisines and those found in the library, by label', () => {
    const result = page({ recipes: [recipe(1, { cuisine_category: 'Bretonne' }), recipe(2, { cuisine_category: 'italien' })] });
    const labels = result.cuisines.map(cuisine => cuisine.label);
    expect(labels).toContain('Bretonne');
    expect(labels).toContain('Italienne');
    expect(labels.filter(label => label === 'Italienne')).toHaveLength(1);
    expect(labels).toEqual([...labels].sort((a, b) => a.localeCompare(b, 'fr-FR')));
  });
});

describe('recipe library filters', () => {
  const saved = catalogRow(1, { title: 'Riz express', ingredients_json: [{ name: 'Tomate' }] });
  const rows = {
    recipes: [
      recipe(1, { name: 'Sauce tomate', recipe_ingredients: [{ ingredient_name: 'Tomates cerises', inventory_product_id: PRODUCT }], cuisine_category: 'Italien' }),
      recipe(2, { name: 'Salade', recipe_ingredients: [{ ingredient_name: 'Tomates cerises', inventory_product_id: null }] }),
      recipe(3, { user_id: OTHER, name: 'Soupe publique' }),
    ],
    userRecipes: [userRecipe(4, saved), userRecipe(5, null, { custom_ingredients_json: [{ name: ' tomate ' }], personal_rating: 4 })],
    catalog: [saved, catalogRow(2, { title: 'Gaspacho', ingredients_json: [{ name: 'TOMATE' }], tags: ['Cuisine italienne'] }), catalogRow(3, { title: 'Taboulé' })],
  };

  it('keeps my recipes for « Mes recettes »', () => {
    expect(page(rows, { origin: 'personal' }).items.map(item => item.name)).toEqual(['Perso 5', 'Riz express', 'Salade', 'Sauce tomate']);
  });

  it('finds favorites by recipe, by the catalogue recipe of a saved copy and by the old rating rule', () => {
    const result = page(rows, { origin: 'favorites' }, [uuid(3, 1), saved.id]);
    expect(result.items.map(item => item.name).sort()).toEqual(['Perso 5', 'Riz express', 'Sauce tomate']);
  });

  it('filters a cuisine through the category or a tag', () => {
    expect(page(rows, { cuisine: 'italienne' }).items.map(item => item.name)).toEqual(['Sauce tomate', 'Gaspacho']);
  });

  it('finds an ingredient by product in recipe lines and by name in every origin', () => {
    expect(page(rows, { ingredient: { product_id: PRODUCT, name: 'Tomate' } }).items.map(item => item.name)).toEqual(['Perso 5', 'Riz express', 'Sauce tomate', 'Gaspacho']);
    expect(page(rows, { ingredient: { name: 'tomate' } }).items.map(item => item.name)).toEqual(['Perso 5', 'Riz express', 'Gaspacho']);
  });

  it('searches the three origins and ranks by match, then title', () => {
    const result = page({ ...rows, recipes: [...rows.recipes, recipe(9, { name: 'Gratin', tags: ['Tomate'] })] }, { q: 'tomates' });
    expect(result.items.map(item => item.name)).toEqual(['Sauce tomate', 'Gaspacho', 'Perso 5', 'Riz express', 'Salade', 'Gratin']);
    expect(page(rows, { q: 'tomates', sort: 'added' }).items.map(item => item.name)).toEqual(['Perso 5', 'Riz express', 'Salade', 'Sauce tomate', 'Gaspacho']);
  });

  it('matches no ingredient for a name without letters left, even on unnamed lines', () => {
    const unnamed = { recipes: [recipe(1, { recipe_ingredients: [{ ingredient_name: null, inventory_product_id: null }] })] };
    expect(page(unnamed, { ingredient: { name: '\u0301' } }).total).toBe(0);
  });

  it('ignores a search made only of linking or short words', () => {
    expect(page(rows, { q: 'de la' }).total).toBe(page(rows).total);
  });
});

describe('recipe library facets (V11-03 E2)', () => {
  const salmon = catalogRow(1, { title: 'Saumon grillé', prep_time: 0, cook_time: 0, tags: ['Dîner'], difficulty: 4, ingredients_json: [{ name: 'Saumon' }] });
  const rows = {
    recipes: [
      recipe(1, { name: 'Poulet rôti', prep_time: 10, cook_time: 50, meal_type: 'dinner', difficulty: 2, recipe_ingredients: [{ ingredient_name: 'Blanc de poulet', inventory_product_id: null }, { ingredient_name: 'Thym', inventory_product_id: null }] }),
      recipe(2, { name: 'Omelette', prep_time: 5, cook_time: 5, meal_type: 'breakfast', difficulty: 1, recipe_ingredients: [{ ingredient_name: 'Œufs', inventory_product_id: null }, { ingredient_name: 'Beurre', inventory_product_id: null }] }),
      recipe(3, { name: 'Curry de légumes', prep_time: 15, cook_time: 25, meal_type: 'plat', difficulty: 3, recipe_ingredients: [{ ingredient_name: 'Lait de coco', inventory_product_id: null }, { ingredient_name: 'Courgette', inventory_product_id: null }] }),
      recipe(4, { name: 'Soupe sans données', prep_time: null, meal_type: null, difficulty: null, recipe_ingredients: [] }),
    ],
    userRecipes: [userRecipe(5, salmon)],
    catalog: [
      salmon,
      catalogRow(2, { title: 'Mousse au chocolat', prep_time: 20, cook_time: 0, tags: ['Dessert'], difficulty: 2, ingredients_json: [{ name: 'Chocolat' }, { name: 'Crème' }] }),
      catalogRow(3, { title: 'Taboulé', prep_time: 15, cook_time: 0, difficulty: null, ingredients_json: [{ name: 'Semoule' }, { name: 'Tomate' }] }),
    ],
  };
  const names = (result: ReturnType<typeof page>) => result.items.map(item => item.name);

  it('keeps recipes within a total time; a zero or missing total is unknown and announced', () => {
    const result = page(rows, { max_minutes: 30 });
    expect(names(result)).toEqual(['Omelette', 'Mousse au chocolat', 'Taboulé']);
    expect(result.hidden_unknown).toEqual({ count: 2, by_facet: { time: 2 } });
  });

  it('groups lunch, dinner and « plat » as a main meal, and ranks the catalogue by its tags', () => {
    const result = page(rows, { meal: 'main' });
    expect(names(result)).toEqual(['Saumon grillé', 'Curry de légumes', 'Poulet rôti']);
    expect(result.hidden_unknown).toEqual({ count: 2, by_facet: { meal: 2 } });
    expect(names(page(rows, { meal: 'snack' }))).toEqual(['Mousse au chocolat']);
    expect(names(page(rows, { meal: 'breakfast' }))).toEqual(['Omelette']);
  });

  it('bands difficulty as 1–2, 3 and 4–5, a 3 being a real medium difficulty', () => {
    const easy = page(rows, { difficulty: 'easy' });
    expect(names(easy)).toEqual(['Omelette', 'Poulet rôti', 'Mousse au chocolat']);
    expect(easy.hidden_unknown).toEqual({ count: 2, by_facet: { difficulty: 2 } });
    expect(names(page(rows, { difficulty: 'medium' }))).toEqual(['Curry de légumes']);
    expect(names(page(rows, { difficulty: 'hard' }))).toEqual(['Saumon grillé']);
  });

  it('finds a protein family in every origin; a recipe without ingredients is unknown', () => {
    const fish = page(rows, { protein: 'poisson' });
    expect(names(fish)).toEqual(['Saumon grillé']);
    expect(fish.hidden_unknown).toEqual({ count: 1, by_facet: { protein: 1 } });
    expect(names(page(rows, { protein: 'poulet' }))).toEqual(['Poulet rôti']);
    expect(names(page(rows, { protein: 'oeuf' }))).toEqual(['Omelette']);
  });

  it('counts a recipe hidden by two unknown facets once, and shows them all on request', () => {
    const hidden = page(rows, { max_minutes: 30, meal: 'main' });
    expect(hidden.items).toEqual([]);
    expect(hidden.total).toBe(0);
    expect(hidden.hidden_unknown).toEqual({ count: 3, by_facet: { time: 2, meal: 2 } });
    const shown = page(rows, { max_minutes: 30, meal: 'main', include_unknown: true });
    expect(names(shown)).toEqual(['Saumon grillé', 'Soupe sans données', 'Taboulé']);
    expect(shown.hidden_unknown).toEqual({ count: 0, by_facet: {} });
  });

  it('applies a diet for this search only: recognised meat hides a recipe, a recipe without ingredients stays to check', () => {
    const vegetarian = page(rows, { diet: 'vegetarien' });
    expect(vegetarian.items.map(item => [item.name, item.diet_status])).toEqual([
      ['Soupe sans données', 'verify'], ['Curry de légumes', 'compatible'], ['Omelette', 'compatible'], ['Mousse au chocolat', 'compatible'], ['Taboulé', 'compatible'],
    ]);
    expect(vegetarian).not.toHaveProperty('hidden_unknown');
    expect(names(page(rows, { diet: 'vegan' }))).toEqual(['Soupe sans données', 'Curry de légumes', 'Taboulé']);
  });

  it('reads ligatures and hyphenated names in every origin', () => {
    const scallops = catalogRow(4, { title: 'Coquilles gratinées', ingredients_json: [{ name: 'Noix de Saint-Jacques' }, { name: 'Échalote' }] });
    const special = {
      recipes: [recipe(6, { name: 'Bourguignon', recipe_ingredients: [{ ingredient_name: 'Bœuf', inventory_product_id: null }] })],
      userRecipes: [userRecipe(7, null, { custom_title: 'Steak végétal', custom_ingredients_json: [{ name: 'Steak de soja' }, { name: 'Pain' }] })],
      catalog: [scallops],
    };
    expect(names(page(special, { protein: 'boeuf' }))).toEqual(['Bourguignon']);
    expect(names(page(special, { protein: 'fruits_de_mer' }))).toEqual(['Coquilles gratinées']);
    expect(names(page(special, { diet: 'vegetarien' }))).toEqual(['Steak végétal']);
  });

  it('keeps the E1 answer when no facet is asked', () => {
    const result = page(rows);
    expect(result).not.toHaveProperty('hidden_unknown');
    expect(result.items.some(item => 'diet_status' in item)).toBe(false);
    expect(RecipeLibraryPageSchema.parse(page(rows, { max_minutes: 30, diet: 'vegan' }))).toBeTruthy();
  });
});

describe('recipe library pages', () => {
  const many = { recipes: Array.from({ length: 60 }, (_, index) => recipe(index + 1)) };

  it('chains pages of 24 cards without duplicate or gap', () => {
    const first = page(many);
    expect(first.items).toHaveLength(RECIPE_LIBRARY_PAGE_SIZE);
    expect(first.total).toBe(60);
    const second = page(many, { cursor: first.next_cursor! });
    const third = page(many, { cursor: second.next_cursor! });
    expect(third.items).toHaveLength(12);
    expect(third.next_cursor).toBeNull();
    const all = [...refs(first), ...refs(second), ...refs(third)];
    expect(new Set(all).size).toBe(60);
    expect(all[0]).toBe(`recipes:${uuid(3, 60)}`);
    expect(all[59]).toBe(`recipes:${uuid(3, 1)}`);
  });

  it('refuses a cursor once the list, the query or the account changes', () => {
    const cursor = page(many).next_cursor!;
    expect(() => page({ recipes: [...many.recipes, recipe(61)] }, { cursor })).toThrow(RecipeLibraryCursorError);
    expect(() => page({ recipes: many.recipes.map((row, index) => index === 3 ? { ...row, updated_at: at(100) } : row) }, { cursor })).toThrow(RecipeLibraryCursorError);
    expect(() => page(many, { cursor, origin: 'personal' })).toThrow(RecipeLibraryCursorError);
    // E2 facets keeping the same 60 cards still change the query the cursor belongs to.
    for (const facet of [{ max_minutes: 45 }, { diet: 'vegetarien' as const }, { include_unknown: true as const }]) {
      expect(page(many, facet).total).toBe(60);
      expect(() => page(many, { cursor, ...facet })).toThrow(RecipeLibraryCursorError);
    }
    expect(() => page(many, { cursor }, [], OTHER)).toThrow(RecipeLibraryCursorError);
    const key = (JSON.parse(Buffer.from(cursor, 'base64url').toString()) as { k: string }).k;
    const forged = (o: unknown) => Buffer.from(JSON.stringify({ v: 1, o, k: key })).toString('base64url');
    for (const broken of ['abc', 'e30', forged(-24), forged(0), forged(60), forged(61), forged(24.5), forged('24')]) {
      expect(() => page(many, { cursor: broken })).toThrow(RecipeLibraryCursorError);
    }
    expect(page(many, { cursor }).items).toHaveLength(RECIPE_LIBRARY_PAGE_SIZE);
    expect(page(many, { cursor: forged(48) }).items).toHaveLength(12);
    // A direct caller passing an absent facet as undefined asks the same query.
    const direct = selectRecipeLibraryPage(recipeLibraryCards(OWNER, rowsOf(many)), { ...RecipeLibraryQuerySchema.parse({ cursor }), max_minutes: undefined },
      { owner: OWNER, favorites: [], now: NOW });
    expect(direct.items).toHaveLength(RECIPE_LIBRARY_PAGE_SIZE);
  });
});
