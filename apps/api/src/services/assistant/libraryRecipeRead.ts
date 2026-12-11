/**
 * A recommendation names library recipes without their quantities or steps, so the chef sent the person to the card
 * (« ouvre sa fiche pour les quantités »), the weakness the judge named most often (bench, 2026-12-11). When a meal
 * request found library recipes and none was read, the server reads the first ones itself, through the same scoped,
 * logged executor as the calorie question, so the reply can give the quantities and the order of the steps.
 * A recipe found by name (search_recipes) is read too when the request names it: once the chef was told to give the
 * quantities of a saved recipe, a dahl found but not read got quantities of its own (bench 2026-12-11, plat.01).
 */
import type { RecipeToRead } from './calorieQuestion.js';
import { namesRequestedDish, requestDishWords } from './requestedDish.js';

/** A recipe to read, at the portions the model may see (the household's only with a shared profile). */
export interface LibraryRecipeToRead extends RecipeToRead { servings?: number }

/** At most two recipes: the chosen one and its alternative. */
export const LIBRARY_READS = 2;
const SOURCES = new Set(['recipes', 'user_recipes', 'recipes_catalog']);
const MAX_SERVINGS = 100;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// The order the reply follows: what the stock covers, then what is nearly there, then the library ideas.
const BUCKETS = ['cookable_now', 'almost_cookable', 'recent_suggestions'] as const;
// The searches by name, whose result lists the recipes found under `recipes`.
const SEARCH_TOOLS = new Set(['search_recipes', 'read_recent_recipes']);

interface Action { tool: string; result: unknown }
type Recipe = Record<string, unknown>;
const isRecipe = (value: unknown): value is Recipe => !!value && typeof value === 'object' && !Array.isArray(value);

type ServingsFor = (recipe: Recipe) => unknown;

function reference(recipe: Recipe, servingsFor: ServingsFor): LibraryRecipeToRead | null {
  const ref = isRecipe(recipe.reference) ? recipe.reference : {};
  const id = typeof ref.id === 'string' ? ref.id : recipe.id;
  if (typeof id !== 'string' || !UUID.test(id)) return null;
  const named = typeof ref.source === 'string' ? ref.source : recipe.source;
  const source = typeof named === 'string' && SOURCES.has(named) ? named : 'recipes';
  // The read scales the quantities to these portions (« pour deux »); private ones never reach the model this way.
  const servings = servingsFor(recipe);
  return { recipe_id: id, source,
    ...(typeof servings === 'number' && Number.isInteger(servings) && servings >= 1 && servings <= MAX_SERVINGS ? { servings } : {}) };
}

/** The library recipes of the last recommendation of this turn, the ones the request names first. */
function recommended(executed: readonly Action[]): Recipe[] {
  const found = [...executed].reverse().find(action => action.tool === 'suggest_recipes_for_context' && isRecipe(action.result));
  const result = found && isRecipe(found.result) ? found.result : null;
  if (!result) return [];
  const recipes = BUCKETS.flatMap(bucket => (Array.isArray(result[bucket]) ? result[bucket] as unknown[] : []).filter(isRecipe));
  return [...recipes.filter(recipe => recipe.requested_dish === true), ...recipes.filter(recipe => recipe.requested_dish !== true)];
}

/** The recipes a search by name found whose name carries a word of the request (« mon dahl » → « Dahl de lentilles corail »). */
function searched(executed: readonly Action[], request: string): Recipe[] {
  const words = requestDishWords(request);
  if (!words.length) return [];
  return executed.filter(action => SEARCH_TOOLS.has(action.tool) && isRecipe(action.result))
    .flatMap(action => { const recipes = (action.result as Recipe).recipes; return Array.isArray(recipes) ? recipes.filter(isRecipe) : []; })
    .filter(recipe => typeof recipe.name === 'string' && namesRequestedDish(recipe.name, words));
}

/** The library recipes this turn found to read: its recommendation's first, then those its searches found by name. */
export function libraryRecipesToRead(executed: readonly Action[], servingsFor: ServingsFor = () => undefined, request = ''): LibraryRecipeToRead[] {
  if (executed.some(action => action.tool === 'read_recipe')) return [];
  const ordered = [...recommended(executed), ...searched(executed, request)];
  const reads = new Map<string, LibraryRecipeToRead>();
  for (const recipe of ordered) {
    const ref = reference(recipe, servingsFor);
    if (ref && !reads.has(ref.recipe_id)) reads.set(ref.recipe_id, ref);
    if (reads.size === LIBRARY_READS) break;
  }
  return [...reads.values()];
}
