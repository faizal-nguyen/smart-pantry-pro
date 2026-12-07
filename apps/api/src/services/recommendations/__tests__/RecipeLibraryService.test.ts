import type { SupabaseClient } from '@supabase/supabase-js';
import { RecipeLibraryQuerySchema, type RecipeLibraryQueryInput } from '@smart/shared';
import { RecipeLibraryService, recipeLibraryEnabled } from '../RecipeLibraryService.js';

const OWNER = '00000000-0000-4000-8000-000000000001';
const OTHER = '00000000-0000-4000-8000-000000000002';
const NOW = new Date('2026-12-07T12:00:00Z');
const uuid = (prefix: number, n: number) => `${prefix}0000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const at = (n: number) => new Date(Date.UTC(2026, 0, 1) + n * 60_000).toISOString();
type Row = Record<string, unknown>;

/** Supabase-like reader: RLS left to the caller's filters, and at most 1000 rows per response (PostgREST max-rows). */
function database(tables: Record<string, Row[]>, options: { cap?: number; failing?: string; afterRead?: (table: string) => void } = {}) {
  const calls: string[] = [];
  const selects: [string, string][] = [];
  const client = {
    from(table: string) {
      const filters: ((row: Row) => boolean)[] = [];
      let column = 'id', start = 0, end = Infinity;
      const query = {
        select: (columns: string) => { selects.push([table, columns]); return query; },
        eq: (key: string, value: unknown) => { filters.push(row => row[key] === value); return query; },
        or: (expression: string) => {
          const parts = expression.split(',').map(part => { const [key, operator, ...rest] = part.split('.'); return { key, operator, value: rest.join('.') }; });
          filters.push(row => parts.some(part => part.operator === 'eq' && String(row[part.key]) === part.value));
          return query;
        },
        gt: (key: string, value: unknown) => { filters.push(row => String(row[key]) > String(value)); return query; },
        order: (key: string) => { column = key; return query; },
        range: (from: number, to: number) => { start = from; end = to; return query; },
        limit: (count: number) => { start = 0; end = count - 1; return query; },
        then: (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) => {
          calls.push(table);
          if (options.failing === table) return Promise.resolve({ data: null, error: { message: 'relation unavailable', code: '42P01' } }).then(resolve, reject);
          const rows = (tables[table] ?? []).filter(row => filters.every(filter => filter(row)))
            .sort((a, b) => (String(a[column]) < String(b[column]) ? -1 : String(a[column]) > String(b[column]) ? 1 : 0));
          const data = rows.slice(start, Math.min(end + 1, start + (options.cap ?? 1000)));
          options.afterRead?.(table);
          return Promise.resolve({ data, error: null }).then(resolve, reject);
        },
      };
      return query;
    },
  } as unknown as SupabaseClient;
  return { client, calls, selects };
}

const recipe = (n: number, patch: Row = {}): Row => ({
  id: uuid(3, n), user_id: OWNER, is_public: false, name: `Recette ${n}`, image_url: null, prep_time: 5, cook_time: 5, rest_time: null, servings: 2,
  cuisine_category: null, tags: [], created_at: at(n), updated_at: at(n), recipe_ingredients: [], ...patch,
});
const catalogRow = (n: number, patch: Row = {}): Row => ({
  id: uuid(6, n), title: `Catalogue ${String(n).padStart(4, '0')}`, photo_url: null, prep_time: 5, cook_time: 5, rest_time: null, servings: 2,
  tags: [], ingredients_json: [], created_at: at(n), updated_at: at(n), ...patch,
});
const saved = (n: number, catalog: Row, patch: Row = {}): Row => ({
  id: uuid(7, n), user_id: OWNER, is_from_catalog: true, catalog_recipe: catalog, custom_title: null, custom_ingredients_json: null,
  custom_photo_url: null, personal_tags: [], personal_rating: null, custom_modifications: null, created_at: at(n), updated_at: at(n), ...patch,
});
const read = (client: SupabaseClient, query: RecipeLibraryQueryInput = {}) =>
  new RecipeLibraryService(client, OWNER, () => NOW).page(RecipeLibraryQuerySchema.parse(query));

function largeLibrary() {
  const catalog = Array.from({ length: 250 }, (_, index) => catalogRow(index + 1));
  return {
    recipes: [
      ...Array.from({ length: 1200 }, (_, index) => recipe(index + 1)),
      ...Array.from({ length: 3 }, (_, index) => recipe(5000 + index, { user_id: OTHER, is_public: true, name: `Publique ${index}` })),
      ...Array.from({ length: 2 }, (_, index) => recipe(6000 + index, { user_id: OTHER, is_public: false, name: `Privée ${index}` })),
    ],
    user_recipes: [saved(1, catalog[0]), saved(2, catalogRow(9999), { user_id: OTHER })],
    recipes_catalog: catalog,
    routine_recipe_favorites: [{ user_id: OWNER, recipe_id: uuid(3, 7), recipe_source: 'recipes' }, { user_id: OTHER, recipe_id: uuid(3, 8), recipe_source: 'recipes' }],
  };
}

// Active schema: migrations, the columns the engine already reads in production, and V11-03 E0 (section 2.2):
// the catalogue has neither cuisine_category nor meal_type. A missing column fails the whole read.
const SCHEMA: Record<string, string[]> = {
  recipes: ['id', 'user_id', 'is_public', 'name', 'description', 'prep_time', 'cook_time', 'rest_time', 'servings', 'image_url', 'cuisine_category',
    'meal_type', 'tags', 'difficulty', 'required_equipment', 'meal_style', 'created_at', 'updated_at', 'nutrition_info'],
  recipe_ingredients: ['id', 'ingredient_name', 'quantity', 'unit', 'inventory_product_id', 'is_essential'],
  user_recipes: ['id', 'user_id', 'recipe_id', 'is_from_catalog', 'custom_title', 'custom_ingredients_json', 'custom_instructions', 'custom_photo_url',
    'custom_modifications', 'personal_notes', 'personal_rating', 'personal_tags', 'collections', 'created_at', 'updated_at'],
  recipes_catalog: ['id', 'title', 'description', 'ingredients_json', 'instructions', 'photo_url', 'nutrition_json', 'tags', 'difficulty', 'prep_time',
    'cook_time', 'rest_time', 'servings', 'source', 'source_url', 'verified_status', 'rating_avg', 'rating_count', 'created_at', 'updated_at',
    'required_equipment', 'meal_style'],
  routine_recipe_favorites: ['user_id', 'recipe_id', 'recipe_source'],
};
/** Columns of a PostgREST select, embedded resources included (`alias:table(columns)` or `table(columns)`). */
function selectedColumns(table: string, columns: string): [string, string][] {
  const parts: string[] = [];
  let depth = 0, current = '';
  for (const char of columns) {
    if (char === ',' && depth === 0) { parts.push(current); current = ''; continue; }
    depth += char === '(' ? 1 : char === ')' ? -1 : 0;
    current += char;
  }
  parts.push(current);
  return parts.flatMap(part => {
    const embedded = /^(?:\w+:)?(\w+)\((.*)\)$/.exec(part.trim());
    return embedded ? selectedColumns(embedded[1], embedded[2]) : [[table, part.trim()] as [string, string]];
  });
}

describe('RecipeLibraryService', () => {
  it('asks only for columns of the active schema', async () => {
    const { client, selects } = database(largeLibrary());
    await read(client);
    const asked = selects.flatMap(([table, columns]) => selectedColumns(table, columns));
    expect(asked.length).toBeGreaterThan(20);
    expect(asked.filter(([table, column]) => !SCHEMA[table]?.includes(column))).toEqual([]);
    // E2 facets: meal type and difficulty of recipes, difficulty of the catalogue (also read for saved copies).
    for (const column of [['recipes', 'meal_type'], ['recipes', 'difficulty'], ['recipes_catalog', 'difficulty']]) expect(asked).toContainEqual(column);
  });

  it('filters by a catalogue difficulty through a saved copy, with no query added', async () => {
    const { client, calls } = database({ ...largeLibrary(), user_recipes: [saved(1, catalogRow(1, { difficulty: 5 }))] });
    const result = await read(client, { difficulty: 'hard' });
    expect(result.items.map(item => item.reference.id)).toEqual([uuid(7, 1)]);
    expect(result.hidden_unknown?.count).toBe(1452);
    expect(calls).toHaveLength(6);
  });

  it('reads every accessible recipe past the 1000-row response limit, without silent truncation', async () => {
    const { client } = database(largeLibrary());
    const first = await read(client);
    // 1200 own + 3 public + 1 saved copy + 249 catalogue recipes not saved; another account's private recipes stay out.
    expect(first.total).toBe(1453);
    const seen = new Set(first.items.map(item => `${item.reference.source}:${item.reference.id}`));
    let cursor = first.next_cursor;
    while (cursor) {
      const next = await read(client, { cursor });
      for (const item of next.items) seen.add(`${item.reference.source}:${item.reference.id}`);
      cursor = next.next_cursor;
    }
    expect(seen.size).toBe(1453);
    expect([...seen].some(key => key.includes(uuid(3, 6000)))).toBe(false);
    expect(seen.has(`recipes_catalog:${uuid(6, 1)}`)).toBe(false);
    expect(seen.has(`user_recipes:${uuid(7, 1)}`)).toBe(true);
  });

  it('reads by pages of 500 rows: one more query per 500 rows, never one per card', async () => {
    const { client, calls } = database(largeLibrary());
    await read(client);
    expect(calls.filter(table => table === 'recipes')).toHaveLength(3);
    expect(calls.filter(table => table !== 'recipes').sort()).toEqual(['recipes_catalog', 'routine_recipe_favorites', 'user_recipes']);
  });

  it('does not skip a recipe when another one is deleted between two pages', async () => {
    const tables = { recipes: Array.from({ length: 1200 }, (_, index) => recipe(index + 1)) };
    let reads = 0;
    const { client } = database(tables, { afterRead: table => { if (table === 'recipes' && ++reads === 1) tables.recipes.splice(2, 1); } });
    // The deleted recipe was read with the first page; offset pages would then skip the 501st one (1 199 cards).
    expect((await read(client)).total).toBe(1200);
  });

  it('keeps the favorites of the account only', async () => {
    const { client } = database(largeLibrary());
    expect((await read(client, { origin: 'favorites' })).items.map(item => item.reference.id)).toEqual([uuid(3, 7)]);
  });

  it('says the library is too large instead of truncating it', async () => {
    const { client } = database({ recipes: Array.from({ length: 20_000 }, (_, index) => recipe(index + 1)) });
    await expect(read(client)).rejects.toMatchObject({ code: 'LIBRARY_TOO_LARGE', status: 503 });
  });

  it('reports an unreadable table without its database details', async () => {
    const { client } = database(largeLibrary(), { failing: 'recipes_catalog' });
    const failure: unknown = await read(client).then(() => null, (error: unknown) => error);
    expect(failure).toMatchObject({ code: 'LIBRARY_UNAVAILABLE', status: 503 });
    expect(String((failure as Error).message)).not.toContain('relation');
  });

  it('is on unless RECIPE_LIBRARY_SERVER_ENABLED is false', () => {
    const previous = process.env.RECIPE_LIBRARY_SERVER_ENABLED;
    try {
      delete process.env.RECIPE_LIBRARY_SERVER_ENABLED;
      expect(recipeLibraryEnabled()).toBe(true);
      process.env.RECIPE_LIBRARY_SERVER_ENABLED = 'true';
      expect(recipeLibraryEnabled()).toBe(true);
      process.env.RECIPE_LIBRARY_SERVER_ENABLED = 'false';
      expect(recipeLibraryEnabled()).toBe(false);
    } finally {
      if (previous === undefined) delete process.env.RECIPE_LIBRARY_SERVER_ENABLED;
      else process.env.RECIPE_LIBRARY_SERVER_ENABLED = previous;
    }
  });
});
