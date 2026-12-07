import {
  recipeLibraryCards, selectRecipeLibraryPage,
  type LibraryCatalogRow, type LibraryRecipeRow, type LibraryRecipeTableRow, type RecipeLibraryPage, type RecipeLibraryQuery,
} from '@smart/shared';
import type { SupabaseClient } from '@supabase/supabase-js';
import { ProfileError } from './NutritionProfileService.js';

/** Rollback switch (PRP V11-03, section 13): `false` sends the screen back to its former reads. */
export const recipeLibraryEnabled = (): boolean => process.env.RECIPE_LIBRARY_SERVER_ENABLED !== 'false';

// From MAX rows in one table the library is refused, never truncated.
const PAGE = 500, MAX = 20_000;
// The catalogue has neither cuisine_category nor meal_type (V11-03 E0, section 2.2): asking for one would fail the whole read.
// Its difficulty also serves the saved copies, through the embed.
const CATALOG_COLUMNS = 'id,title,photo_url,prep_time,cook_time,rest_time,servings,difficulty,tags,ingredients_json,created_at,updated_at';
const RECIPE_COLUMNS = 'id,user_id,name,image_url,prep_time,cook_time,rest_time,servings,cuisine_category,meal_type,difficulty,tags,created_at,updated_at,'
  + 'recipe_ingredients(ingredient_name,inventory_product_id)';
const SAVED_COLUMNS = 'id,user_id,is_from_catalog,custom_title,custom_ingredients_json,custom_photo_url,personal_tags,personal_rating,'
  + `custom_modifications,created_at,updated_at,catalog_recipe:recipes_catalog(${CATALOG_COLUMNS})`;
type SelectQuery = ReturnType<ReturnType<SupabaseClient['from']>['select']>;

/**
 * The recipe library read with the user's client, so under RLS (PRP V11-03, section 7):
 * own and public recipes, saved copies, the catalogue and favorites, filtered, deduplicated,
 * ordered and paged by the shared rules. One query per 500 rows of a table, none per card.
 * Each request, a next page included, reads the whole library again: nothing is kept between
 * requests, so a change made elsewhere is never hidden by a stale copy.
 */
export class RecipeLibraryService {
  constructor(private client: SupabaseClient, private owner: string, private now: () => Date = () => new Date()) {}

  // Keyset pages (key > last key read): a row inserted or deleted meanwhile neither repeats nor hides another one.
  // A short page ends the read: PAGE stays below the API's response limit (1000 rows, V11-03 E0, section 2.1).
  private async all<T extends object>(table: string, columns: string, key: keyof T & string, scope: (query: SelectQuery) => SelectQuery = query => query): Promise<T[]> {
    const rows: T[] = [];
    let last: unknown;
    while (rows.length < MAX) {
      const query = scope(this.client.from(table).select(columns));
      const { data, error } = await (last === undefined ? query : query.gt(key, last)).order(key).limit(PAGE);
      if (error) throw new ProfileError('LIBRARY_UNAVAILABLE', 503);
      const page = (data ?? []) as unknown as T[];
      rows.push(...page);
      if (page.length < PAGE) return rows;
      last = page[page.length - 1][key];
    }
    throw new ProfileError('LIBRARY_TOO_LARGE', 503);
  }

  async page(query: RecipeLibraryQuery): Promise<RecipeLibraryPage> {
    const owner = this.owner;
    const [recipes, userRecipes, catalog, favorites] = await Promise.all([
      this.all<LibraryRecipeTableRow>('recipes', RECIPE_COLUMNS, 'id', rows => rows.or(`user_id.eq.${owner},is_public.eq.true`)),
      this.all<LibraryRecipeRow>('user_recipes', SAVED_COLUMNS, 'id', rows => rows.eq('user_id', owner)),
      this.all<LibraryCatalogRow>('recipes_catalog', CATALOG_COLUMNS, 'id'),
      this.all<{ recipe_id: string }>('routine_recipe_favorites', 'recipe_id', 'recipe_id', rows => rows.eq('user_id', owner)),
    ]);
    return selectRecipeLibraryPage(recipeLibraryCards(owner, { recipes, userRecipes, catalog }), query,
      { owner, favorites: favorites.map(row => row.recipe_id), now: this.now() });
  }
}
