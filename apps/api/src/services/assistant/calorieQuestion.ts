/**
 * « Combien de calories dans une part de dahl ? » needs the recipe's quantities. The model found the
 * recipe but did not read it one time in two, then asked the person to send it (angles morts
 * 2026-12-08, contrainte.03). When one found recipe answers the question, the server reads it.
 */
const CALORIE_QUESTION = /\b(?:calories?|kcal|caloriques?)\b/u;
const SEARCH_TOOLS = new Set(['search_recipes', 'read_recent_recipes']);
const SOURCES = new Set(['recipes', 'user_recipes', 'recipes_catalog']);
const QUESTION_WORDS = new Set(['calorie', 'calories', 'kcal', 'calorique', 'caloriques', 'combien', 'dans', 'pour', 'part', 'parts', 'portion', 'portions', 'recette', 'assiette']);
const MIN_WORD = 4;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface Action { tool: string; result: unknown }
export interface RecipeToRead { recipe_id: string; source: string }

function plain(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

/** The one found recipe a calorie question is about, or null when there is none or several. */
export function calorieRecipeToRead(transcript: string, executed: readonly Action[]): RecipeToRead | null {
  const question = plain(transcript);
  if (!CALORIE_QUESTION.test(question) || executed.some(action => action.tool === 'read_recipe')) return null;
  const words = question.split(' ').filter(word => word.length >= MIN_WORD && !QUESTION_WORDS.has(word));
  const found = new Map<string, RecipeToRead>();
  for (const action of executed) {
    const recipes = SEARCH_TOOLS.has(action.tool) && action.result && typeof action.result === 'object'
      ? (action.result as { recipes?: unknown }).recipes : null;
    if (!Array.isArray(recipes)) continue;
    for (const recipe of recipes as Array<{ id?: unknown; name?: unknown; source?: unknown }>) {
      if (typeof recipe?.id !== 'string' || !UUID.test(recipe.id) || typeof recipe.name !== 'string') continue;
      const name = plain(recipe.name);
      if (!words.some(word => name.split(' ').includes(word))) continue;
      found.set(recipe.id, { recipe_id: recipe.id, source: typeof recipe.source === 'string' && SOURCES.has(recipe.source) ? recipe.source : 'recipes' });
    }
  }
  return found.size === 1 ? [...found.values()][0] : null;
}
