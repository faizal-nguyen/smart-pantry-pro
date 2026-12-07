import { RecipeLibraryQuerySchema, librarySearchWords, recipeLibraryIndex, recipeLibraryMatcher } from '@smart/shared';

const score = (query: string, recipe: { name: string; ingredients?: string[]; tags?: string[] }) =>
  recipeLibraryMatcher(librarySearchWords(query))(recipeLibraryIndex({ name: recipe.name, ingredients: recipe.ingredients ?? [], tags: recipe.tags ?? [] }));

describe('librarySearchWords', () => {
  it('normalizes accents, ligatures and plurals', () => {
    expect(librarySearchWords('Pâtes')).toEqual(['pate']);
    expect(librarySearchWords('œuf')).toEqual(librarySearchWords('oeuf'));
    expect(librarySearchWords('Tomates')).toEqual(['tomate']);
  });

  it('gives no search for linking words, one- and two-letter words or an erased input', () => {
    for (const query of ['', '   ', 'de la', 'ri', 'à', 'une recette avec']) expect(librarySearchWords(query)).toEqual([]);
    expect(librarySearchWords('riz')).toEqual(['riz']);
    expect(librarySearchWords('pâtes à l’ail')).toEqual(['pate', 'ail']);
  });
});

describe('recipeLibraryMatcher', () => {
  it('finds « Pâtes » from « pates », in any origin', () => {
    expect(score('pates', { name: 'Pâtes fraîches au basilic' })).toBeGreaterThan(0);
    expect(score('PATES', { name: 'Gratin de pâtes' })).toBeGreaterThan(0);
  });

  it('finds a recipe whose title does not name the ingredient', () => {
    expect(score('poulet', { name: 'Curry du soir', ingredients: ['Blanc de poulet', 'Riz basmati'] })).toBe(2);
  });

  it('matches « oeuf » and « œuf » both ways', () => {
    expect(score('oeuf', { name: 'Omelette', ingredients: ['Œufs'] })).toBe(2);
    expect(score('œuf', { name: 'Omelette', ingredients: ['oeufs frais'] })).toBe(2);
    expect(score('oeufs', { name: 'Œuf cocotte' })).toBe(4);
  });

  it('tolerates plurals and typos, but keeps short words exact', () => {
    expect(score('tomates', { name: 'Salade de tomate' })).toBe(4);
    expect(score('choclat', { name: 'Mousse au chocolat' })).toBe(3);
    expect(score('poulte', { name: 'Poulet rôti' })).toBe(3);
    expect(score('riz', { name: 'Ris de veau' })).toBe(0);
  });

  it('finds a tag', () => {
    expect(score('végétarien', { name: 'Buddha bowl', tags: ['Végétarien'] })).toBe(1);
  });

  it('ranks exact title, then title, then ingredient, then tag', () => {
    expect(score('tarte pommes', { name: 'Tarte aux pommes' })).toBe(4);
    expect(score('tarte pommes', { name: 'Tarte fine aux pommes' })).toBe(3);
    expect(score('tarte pommes', { name: 'Tarte rustique', ingredients: ['Pommes'] })).toBe(2);
    expect(score('tarte pommes', { name: 'Dessert du dimanche', ingredients: ['Pommes'], tags: ['Tarte'] })).toBe(1);
  });

  it('requires every searched word', () => {
    expect(score('poulet curry', { name: 'Poulet rôti', ingredients: ['Thym'], tags: ['Four'] })).toBe(0);
    expect(score('poulet curry', { name: 'Poulet rôti', ingredients: ['Curry'] })).toBe(2);
  });

  it('finds nothing without a searched word', () => {
    expect(recipeLibraryMatcher([])(recipeLibraryIndex({ name: 'Pâtes', ingredients: [], tags: [] }))).toBe(0);
  });
});

describe('RecipeLibraryQuerySchema', () => {
  it('accepts the E1 fields and defaults to every origin', () => {
    expect(RecipeLibraryQuerySchema.parse({})).toEqual({ origin: 'all' });
    const full = { q: 'pâtes', origin: 'favorites', cuisine: 'italienne', ingredient: { product_id: 'p-1', name: 'Tomate' }, sort: 'relevance', cursor: 'abc' };
    expect(RecipeLibraryQuerySchema.parse(full)).toEqual(full);
    expect(RecipeLibraryQuerySchema.parse({ ingredient: { name: 'Tomate' }, sort: 'added' })).toEqual({ origin: 'all', ingredient: { name: 'Tomate' }, sort: 'added' });
  });

  it('accepts the E2 facets', () => {
    const facets = { max_minutes: 30, meal: 'main', difficulty: 'easy', protein: 'fruits_de_mer', diet: 'vegan', include_unknown: true };
    expect(RecipeLibraryQuerySchema.parse(facets)).toEqual({ origin: 'all', ...facets });
    for (const meal of ['breakfast', 'main', 'snack']) expect(RecipeLibraryQuerySchema.safeParse({ meal }).success).toBe(true);
    for (const protein of ['poulet', 'boeuf', 'agneau', 'poisson', 'fruits_de_mer', 'tofu', 'oeuf']) expect(RecipeLibraryQuerySchema.safeParse({ protein }).success).toBe(true);
  });

  it('refuses unknown facet values', () => {
    for (const body of [{ max_minutes: 0 }, { max_minutes: 4 }, { max_minutes: 601 }, { max_minutes: 30.5 }, { max_minutes: '30' },
      { meal: 'lunch' }, { meal: 'dinner' }, { difficulty: 'expert' }, { difficulty: 3 }, { protein: 'mixte' }, { protein: 'porc' },
      { diet: 'sans_porcin' }, { diet: 'vegetarian' }, { include_unknown: false }, { include_unknown: 'true' }]) {
      expect([body, RecipeLibraryQuerySchema.safeParse(body).success]).toEqual([body, false]);
    }
  });

  it('refuses fields and values of steps not yet delivered', () => {
    for (const body of [{ origin: 'collection:00000000-0000-4000-8000-000000000001' }, { sort: 'stock' }, { sort: 'time' }, { sort: 'cooked_recent' }, { sort: 'never_cooked' }]) {
      expect(RecipeLibraryQuerySchema.safeParse(body).success).toBe(false);
    }
  });

  it('refuses unknown or oversized values', () => {
    for (const body of [{ user_id: 'x' }, { origin: 'mine' }, { q: 'a'.repeat(201) }, { cursor: 'c'.repeat(513) }, { cursor: '' },
      { ingredient: { product_id: 'p-1' } }, { ingredient: { name: '' } }, { ingredient: { name: 'Tomate', extra: true } },
      { ingredient: { product_id: 'p'.repeat(65), name: 'Tomate' } }, { cuisine: '' }, { cuisine: 'c'.repeat(65) }]) {
      expect(RecipeLibraryQuerySchema.safeParse(body).success).toBe(false);
    }
  });

  it('refuses a relevance order without a searchable word', () => {
    expect(RecipeLibraryQuerySchema.safeParse({ sort: 'relevance' }).success).toBe(false);
    expect(RecipeLibraryQuerySchema.safeParse({ sort: 'relevance', q: 'de la' }).success).toBe(false);
    expect(RecipeLibraryQuerySchema.safeParse({ sort: 'relevance', q: 'riz' }).success).toBe(true);
  });
});
