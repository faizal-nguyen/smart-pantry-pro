import { CUISINES, cuisineKey, cuisineLabel, recipeMatchesCuisine } from './cuisines.js';
import { APP_LOCALE } from './format.js';
import { normalizeIngredientName } from './quantities.js';
import {
  RECIPE_LIBRARY_PAGE_SIZE, librarySearchWords, recipeLibraryIndex, recipeLibraryMatcher,
  type RecipeLibraryItem, type RecipeLibraryPage, type RecipeLibraryQuery,
} from './recipe-library.js';
import {
  mapLibraryRecipe, normalizeRecipeIngredients, recipeDurationMinutes, resolveRecipeImageUrl,
  type LibraryRecipeRow, type RecipeCatalogRow,
} from './recipe-model.js';

/** Columns the library reads from `recipes`, own and public (PRP V11-03, section 7). */
export interface LibraryRecipeTableRow {
  id: string; user_id: string; name: string | null; image_url?: string | null;
  prep_time?: number | null; cook_time?: number | null; rest_time?: number | null; servings?: number | null;
  cuisine_category?: string | null; tags?: string[] | null; created_at: string; updated_at: string;
  recipe_ingredients?: { ingredient_name: string | null; inventory_product_id: string | null }[] | null;
}
/** The catalogue has no cuisine_category (V11-03 E0, section 2.2): its cuisine is found through its tags. */
export type LibraryCatalogRow = Pick<RecipeCatalogRow, 'id' | 'title' | 'photo_url' | 'prep_time' | 'cook_time' | 'rest_time'
  | 'servings' | 'tags' | 'created_at' | 'updated_at'> & { ingredients_json?: unknown };
export interface RecipeLibraryRows {
  recipes: LibraryRecipeTableRow[];
  userRecipes: LibraryRecipeRow[];
  catalog: LibraryCatalogRow[];
}

export interface RecipeLibraryCard extends RecipeLibraryItem {
  /** The catalogue id of a saved copy, else the recipe id. */
  canonical_id: string;
  cuisine: string | null;
  tags: readonly string[];
  ingredients: readonly { name: string; product_id: string | null }[];
  created_at: string;
  updated_at: string;
  /** `personal_rating >= 4`, the favorite rule kept until E4. */
  rated_favorite: boolean;
}

const positive = (value: number | null | undefined) => typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null;
const named = (value: string | null | undefined) => value?.trim() || 'Recette sans titre';

function ownCard(owner: string, row: LibraryRecipeTableRow): RecipeLibraryCard {
  return {
    reference: { source: 'recipes', id: row.id }, canonical_id: row.id, name: named(row.name),
    image: resolveRecipeImageUrl(row.image_url), image_origin: null, duration_minutes: recipeDurationMinutes(row), servings: positive(row.servings),
    origin: row.user_id === owner ? 'mine' : 'public', can_save: false, cuisine: row.cuisine_category ?? null, tags: row.tags ?? [],
    ingredients: (row.recipe_ingredients ?? []).map(line => ({ name: line.ingredient_name ?? '', product_id: line.inventory_product_id })),
    created_at: row.created_at, updated_at: row.updated_at, rated_favorite: false,
  };
}
function savedCard(row: LibraryRecipeRow): RecipeLibraryCard {
  const recipe = mapLibraryRecipe(row);
  const queued: RecipeLibraryItem['queue_reference'] = recipe.canonicalId !== recipe.id ? { source: 'recipes_catalog', id: recipe.canonicalId } : undefined;
  return {
    reference: { source: 'user_recipes', id: recipe.id }, ...(queued ? { queue_reference: queued } : {}), canonical_id: recipe.canonicalId,
    name: named(recipe.name), image: recipe.image_url, image_origin: recipe.image_origin, duration_minutes: recipeDurationMinutes(recipe),
    servings: positive(recipe.servings), origin: 'mine', can_save: false, cuisine: recipe.cuisine_category, tags: recipe.tags,
    ingredients: recipe.inlineIngredients.map(line => ({ name: line.ingredient_name, product_id: line.inventory_product_id ?? null })),
    created_at: recipe.created_at, updated_at: recipe.updated_at, rated_favorite: (row.personal_rating ?? 0) >= 4,
  };
}
function catalogCard(row: LibraryCatalogRow): RecipeLibraryCard {
  const image = resolveRecipeImageUrl(row.photo_url);
  return {
    reference: { source: 'recipes_catalog', id: row.id }, canonical_id: row.id, name: named(row.title),
    image, image_origin: image ? 'catalog' : null, duration_minutes: recipeDurationMinutes(row), servings: positive(row.servings),
    origin: 'catalog', can_save: true, cuisine: null, tags: row.tags ?? [],
    ingredients: normalizeRecipeIngredients(row.ingredients_json).map(line => ({ name: line.ingredient_name, product_id: line.inventory_product_id ?? null })),
    created_at: row.created_at, updated_at: row.updated_at, rated_favorite: false,
  };
}

/** One card per recipe: a saved catalogue recipe shows once, as its saved copy (rule of #183). */
export function recipeLibraryCards(owner: string, rows: RecipeLibraryRows): RecipeLibraryCard[] {
  const saved = rows.userRecipes.map(savedCard);
  const savedCatalog = new Set(saved.map(card => card.canonical_id));
  return [...rows.recipes.map(row => ownCard(owner, row)), ...saved, ...rows.catalog.filter(row => !savedCatalog.has(row.id)).map(catalogCard)];
}

export class RecipeLibraryCursorError extends Error {
  readonly code = 'LIBRARY_CURSOR_STALE';
  constructor() { super('The recipe library changed since this page.'); }
}

const collator = new Intl.Collator(APP_LOCALE);
const keyOf = (card: RecipeLibraryCard) => `${card.reference.source}:${card.reference.id}`;
const byTitle = (a: RecipeLibraryCard, b: RecipeLibraryCard) => collator.compare(a.name, b.name) || keyOf(a).localeCompare(keyOf(b));
// Own recipes and saved copies by date added, newest first, then the catalogue by title.
function byAdded(a: RecipeLibraryCard, b: RecipeLibraryCard) {
  const catalog = Number(a.origin === 'catalog') - Number(b.origin === 'catalog');
  if (catalog || a.origin === 'catalog') return catalog || byTitle(a, b);
  // Code-point order of the stored timestamps (same format per column), newest first.
  return a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : keyOf(a).localeCompare(keyOf(b));
}

function matchesIngredient(card: RecipeLibraryCard, wanted: NonNullable<RecipeLibraryQuery['ingredient']>) {
  const name = normalizeIngredientName(wanted.name);
  if (!name) return false;
  return card.ingredients.some(line => (!!wanted.product_id && line.product_id === wanted.product_id) || normalizeIngredientName(line.name) === name);
}

/** 53-bit string hash (cyrb53): enough to tell a changed list, never a secret. */
function fingerprint(text: string): string {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let index = 0; index < text.length; index++) {
    const code = text.charCodeAt(index);
    h1 = Math.imul(h1 ^ code, 2654435761); h2 = Math.imul(h2 ^ code, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}
const CURSOR_VERSION = 1;
const encodeCursor = (offset: number, key: string) =>
  btoa(JSON.stringify({ v: CURSOR_VERSION, o: offset, k: key })).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function cursorOffset(cursor: string, key: string, total: number): number {
  try {
    const value: unknown = JSON.parse(atob(cursor.replace(/-/g, '+').replace(/_/g, '/')));
    const { v, o, k } = (value ?? {}) as { v?: unknown; o?: unknown; k?: unknown };
    if (v === CURSOR_VERSION && k === key && Number.isInteger(o) && (o as number) > 0 && (o as number) < total) return o as number;
  } catch { /* A malformed cursor is a stale one. */ }
  throw new RecipeLibraryCursorError();
}

function cuisineOptions(cards: readonly RecipeLibraryCard[]) {
  const options = new Map<string, string>(CUISINES.map(cuisine => [cuisine.key, cuisine.label]));
  for (const card of cards) if (card.cuisine?.trim()) options.set(cuisineKey(card.cuisine), cuisineLabel(card.cuisine));
  return [...options].map(([key, label]) => ({ key, label })).filter(option => option.key).sort((a, b) => collator.compare(a.label, b.label));
}

export interface RecipeLibraryPageContext {
  owner: string;
  /** `routine_recipe_favorites.recipe_id` of the account. */
  favorites: Iterable<string>;
  now: Date;
}

/**
 * Filters, deduplicated cards, order and page, all before paging (PRP V11-03, section 7).
 * The cursor is bound to the account, the query, the order and the listed cards: any
 * change makes it stale and the client reloads the first page.
 */
export function selectRecipeLibraryPage(cards: readonly RecipeLibraryCard[], query: RecipeLibraryQuery, context: RecipeLibraryPageContext): RecipeLibraryPage {
  const words = librarySearchWords(query.q ?? '');
  const sort = query.sort ?? (words.length ? 'relevance' : 'added');
  const favorites = new Set(context.favorites);
  const cuisine = query.cuisine ? cuisineKey(query.cuisine) : '';
  const match = recipeLibraryMatcher(words);
  const scored: { card: RecipeLibraryCard; score: number }[] = [];
  for (const card of cards) {
    if (query.origin === 'personal' && card.origin !== 'mine') continue;
    if (query.origin === 'favorites' && !favorites.has(card.reference.id) && !favorites.has(card.canonical_id) && !card.rated_favorite) continue;
    if (cuisine && !recipeMatchesCuisine(card.cuisine, [...card.tags], cuisine)) continue;
    if (query.ingredient && !matchesIngredient(card, query.ingredient)) continue;
    const score = words.length ? match(recipeLibraryIndex({ name: card.name, ingredients: card.ingredients.map(line => line.name), tags: card.tags })) : 0;
    if (words.length && !score) continue;
    scored.push({ card, score });
  }
  scored.sort(sort === 'relevance' ? (a, b) => b.score - a.score || byTitle(a.card, b.card) : (a, b) => byAdded(a.card, b.card));
  const listed = scored.map(entry => entry.card);
  const key = fingerprint([context.owner, sort, query.origin, cuisine, words.join(' '), query.ingredient?.product_id ?? '',
    query.ingredient ? normalizeIngredientName(query.ingredient.name) : '', ...listed.map(card => `${keyOf(card)}@${card.updated_at}`)].join('\n'));
  const offset = query.cursor ? cursorOffset(query.cursor, key, listed.length) : 0;
  const end = offset + RECIPE_LIBRARY_PAGE_SIZE;
  return {
    items: listed.slice(offset, end).map(toItem),
    total: listed.length,
    next_cursor: end < listed.length ? encodeCursor(end, key) : null,
    cuisines: cuisineOptions(cards),
    calculated_at: context.now.toISOString(),
  };
}

function toItem(card: RecipeLibraryCard): RecipeLibraryItem {
  const { reference, queue_reference, name, image, image_origin, duration_minutes, servings, origin, can_save } = card;
  return { reference, ...(queue_reference ? { queue_reference } : {}), name, image, image_origin, duration_minutes, servings, origin, can_save };
}
