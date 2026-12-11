import { recipeSearchWords, recipeWordMatches } from '@smart/shared';

/**
 * A library recipe whose name carries a word of the request (« j'ai envie de ramen » → « Chicken Katsu Ramen »).
 * Searched by cuisine, the ramen came back among the matches missing several ingredients, which the model only
 * sees when nothing else is close, and the chef answered that the library had no ramen (bench, 2026-12-11, plat.05).
 * A marked recipe comes first in its list and always reaches the model.
 */
const MIN_WORD = 4;
// Words of a meal request that name no dish: days, moments, intents, quantities, the stock itself.
const GENERIC = new Set([
  'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche', 'soir', 'midi', 'matin', 'demain', 'aujourd',
  'hier', 'semaine', 'weekend', 'envie', 'manger', 'cuisiner', 'cuisine', 'quoi', 'quelque', 'chose', 'faut', 'finisse',
  'finir', 'reste', 'rester', 'utiliser', 'integralite', 'ingredient', 'stock', 'frigo', 'placard', 'menu', 'sera',
  'serons', 'personne', 'invite', 'amis', 'repas', 'plat', 'diner', 'dejeuner', 'idee', 'rapide', 'simple', 'leger',
  'legere', 'bonne', 'cette', 'sans', 'tout', 'tous', 'toute', 'toutes', 'aussi', 'encore', 'vraiment', 'plutot', 'peut',
  'aimerai', 'aimerais', 'proposes', 'proposer', 'conseil', 'conseille', 'donne', 'dire', 'besoin', 'part', 'portion',
  'deux', 'trois', 'quatre', 'cinq', 'huit', 'combien', 'quel', 'quelle', 'quels', 'quelles', 'minute', 'heure', 'temps',
  'ouf', 'bien', 'chez', 'nous', 'classique', 'accompagne', 'accompagner', 'servir', 'sers',
]);

/** The words of a request that may name a dish of the library. */
export function requestDishWords(text: string): string[] {
  return [...new Set(recipeSearchWords(text))].filter(word => word.length >= MIN_WORD && !GENERIC.has(word) && !/\d/.test(word));
}

/** Whether a recipe name carries one of these words, typos allowed as in the library search. */
export function namesRequestedDish(name: string, words: readonly string[]): boolean {
  if (!words.length) return false;
  const nameWords = recipeSearchWords(name);
  return words.some(wanted => nameWords.some(word => recipeWordMatches(word, wanted)));
}

const BUCKETS = ['cookable_now', 'almost_cookable', 'verify_suggestions', 'recent_suggestions'] as const;
type Recipe = Record<string, unknown>;
const isRecipe = (value: unknown): value is Recipe => !!value && typeof value === 'object' && !Array.isArray(value);

/** A recommendation result whose recipes named by the request are marked and listed first, each list kept in order. */
export function markRequestedDishes(result: unknown, request: string): unknown {
  if (!isRecipe(result) || !BUCKETS.some(bucket => Array.isArray(result[bucket]))) return result;
  const words = requestDishWords(request);
  if (!words.length) return result;
  let marked = false;
  const lists = Object.fromEntries(BUCKETS.filter(bucket => Array.isArray(result[bucket])).map(bucket => {
    const recipes = (result[bucket] as unknown[]).map(recipe => {
      if (!isRecipe(recipe) || typeof recipe.name !== 'string' || !namesRequestedDish(recipe.name, words)) return recipe;
      marked = true;
      return { ...recipe, requested_dish: true };
    });
    const asked = recipes.filter(recipe => isRecipe(recipe) && recipe.requested_dish === true);
    return [bucket, [...asked, ...recipes.filter(recipe => !asked.includes(recipe))]];
  }));
  return marked ? { ...result, ...lists } : result;
}
