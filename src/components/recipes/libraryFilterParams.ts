import { LIBRARY_PROTEINS, cuisineKey, librarySearchWords, type LibraryDiet } from '@smart/shared';
import type { RecipeLibraryFilters } from '@/hooks/useRecipeLibrary';

/**
 * V11-03 E2: the library filters live in the URL, so that a link, the back button and a reload keep
 * them. A value the screen does not offer is ignored: it sends nothing and shows no chip.
 */
export const LIBRARY_TIMES = [15, 20, 30, 60] as const;
export const LIBRARY_MEALS = ['breakfast', 'main', 'snack'] as const;
export const LIBRARY_DIFFICULTIES = ['easy', 'medium', 'hard'] as const;
export const LIBRARY_DIETS = ['vegetarien', 'vegan'] as const satisfies readonly LibraryDiet[];
export type LibraryTime = typeof LIBRARY_TIMES[number];
export type LibraryMeal = typeof LIBRARY_MEALS[number];
export type LibraryDifficulty = typeof LIBRARY_DIFFICULTIES[number];
export type LibraryProtein = typeof LIBRARY_PROTEINS[number];

/** What the filter sheet sets; the search, the origin and the ingredient stay outside. */
export interface LibraryFilterDraft {
  time?: LibraryTime;
  meal?: LibraryMeal;
  difficulty?: LibraryDifficulty;
  diet?: LibraryDiet;
  protein?: LibraryProtein;
  cuisine?: string;
}

/** URL keys of the sheet, in the order they are written. */
export const LIBRARY_DRAFT_KEYS = ['time', 'meal', 'difficulty', 'diet', 'protein', 'cuisine'] as const satisfies readonly (keyof LibraryFilterDraft)[];
/** Keys « Tout retirer » removes: every filter, but not the search nor the origin. */
export const LIBRARY_RESET_KEYS: readonly string[] = [...LIBRARY_DRAFT_KEYS, 'ingredient', 'ingredient_name', 'unknown'];
/** Filters a recipe can be hidden by when its value is unknown (`hidden_unknown`). */
const UNKNOWN_KEYS = ['time', 'meal', 'difficulty', 'protein'] as const;
const MAX_TEXT_LENGTH = 200;
const MAX_KEY_LENGTH = 64;

const oneOf = <T extends string | number>(values: readonly T[], value: unknown): T | undefined =>
  values.find(candidate => String(candidate) === value);

export function readLibraryFilterDraft(params: URLSearchParams): LibraryFilterDraft {
  const cuisine = cuisineKey(params.get('cuisine') ?? '');
  const draft: LibraryFilterDraft = {
    time: oneOf(LIBRARY_TIMES, params.get('time')),
    meal: oneOf(LIBRARY_MEALS, params.get('meal')),
    difficulty: oneOf(LIBRARY_DIFFICULTIES, params.get('difficulty')),
    diet: oneOf(LIBRARY_DIETS, params.get('diet')),
    protein: oneOf(LIBRARY_PROTEINS, params.get('protein')),
    cuisine: cuisine && cuisine.length <= MAX_KEY_LENGTH ? cuisine : undefined,
  };
  return Object.fromEntries(Object.entries(draft).filter(([, value]) => value !== undefined)) as LibraryFilterDraft;
}

/** Whether « Les afficher » applies: only a filter a recipe can be unknown for hides one. */
export function showsUnknown(params: URLSearchParams): boolean {
  const draft = readLibraryFilterDraft(params);
  return params.get('unknown') === 'show' && UNKNOWN_KEYS.some(key => draft[key] !== undefined);
}

/** Filters set in the sheet: the count of the « Filtres » button. */
export function activeFilterCount(params: URLSearchParams): number {
  return Object.keys(readLibraryFilterDraft(params)).length;
}

/** The library query of a URL. The current links keep working: search, filter, cuisine, ingredient and ingredient_name. */
export function libraryQueryFromParams(params: URLSearchParams, searched: string): RecipeLibraryFilters {
  const filter = params.get('filter');
  const { time, meal, difficulty, diet, protein, cuisine } = readLibraryFilterDraft(params);
  const productId = (params.get('ingredient') ?? '').trim(), ingredientName = (params.get('ingredient_name') ?? '').trim();
  const q = librarySearchWords(searched).length ? searched.trim().slice(0, MAX_TEXT_LENGTH) : undefined;
  return {
    origin: filter === 'personal' || filter === 'favorites' ? filter : 'all',
    ...(q ? { q } : {}),
    ...(cuisine ? { cuisine } : {}),
    // Without its name, a product is still found by its id.
    ...(productId ? { ingredient: { ...(productId.length <= MAX_KEY_LENGTH ? { product_id: productId } : {}), name: (ingredientName || productId).slice(0, MAX_TEXT_LENGTH) } } : {}),
    ...(time ? { max_minutes: time } : {}),
    ...(meal ? { meal } : {}),
    ...(difficulty ? { difficulty } : {}),
    ...(diet ? { diet } : {}),
    ...(protein ? { protein } : {}),
    ...(showsUnknown(params) ? { include_unknown: true as const } : {}),
  };
}

/**
 * A new URL with the patch applied: an empty value is removed, as the default origin, and
 * « unknown » goes once no filter can hide a recipe. Every write of the screen goes through it.
 */
export function patchLibraryParams(params: URLSearchParams, patch: Record<string, string | number | null | undefined>): URLSearchParams {
  const next = new URLSearchParams(params);
  for (const [key, value] of Object.entries(patch)) {
    const text = value === null || value === undefined ? '' : String(value);
    if (!text || (key === 'filter' && text === 'all')) next.delete(key); else next.set(key, text);
  }
  const draft = readLibraryFilterDraft(next);
  if (!UNKNOWN_KEYS.some(key => draft[key] !== undefined)) next.delete('unknown');
  return next;
}

/** The URL once the sheet's draft is applied: the search, the origin and the ingredient stay. */
export function writeLibraryFilterDraft(params: URLSearchParams, draft: LibraryFilterDraft): URLSearchParams {
  return patchLibraryParams(params, Object.fromEntries(LIBRARY_DRAFT_KEYS.map(key => [key, draft[key] ?? null])));
}
