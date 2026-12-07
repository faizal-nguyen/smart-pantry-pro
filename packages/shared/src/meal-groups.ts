/** Meal groups of a recipe: lunch and dinner dishes are the same main meals (moved from the engine by V11-03 E2). */
export type RecipeMealGroup = 'main' | 'breakfast' | 'snack';

// Recipe meal types as typed or imported. A Map, so that a tag named « constructor » is no meal type.
const MEAL_GROUPS = new Map<string, RecipeMealGroup>(Object.entries({
  dinner: 'main', lunch: 'main', main: 'main', diner: 'main', dejeuner: 'main', plat: 'main',
  breakfast: 'breakfast', 'petit-dejeuner': 'breakfast', petit_dejeuner: 'breakfast', brunch: 'breakfast',
  snack: 'snack', appetizer: 'snack', starter: 'snack', entree: 'snack', dessert: 'snack', drink: 'snack', boisson: 'snack', gouter: 'snack', apero: 'snack',
  side: 'snack', side_dish: 'snack', 'side dish': 'snack', 'side-dish': 'snack', accompagnement: 'snack', sauce: 'snack',
} satisfies Record<string, RecipeMealGroup>));

/** Lowercase, without accents nor surrounding spaces: the form meal types and course labels are compared in. */
export const recipeMealKey = (value: string | null | undefined): string =>
  (value ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();

/** The group of one meal type or tag; undefined outside the known groups. */
export const mealGroupOf = (value: string | null | undefined): RecipeMealGroup | undefined => MEAL_GROUPS.get(recipeMealKey(value));

/** The group of a recipe: its meal type, else its first meal tag, as the daily pick reads it; null when unknown. */
export function recipeMealGroup(mealType: string | null | undefined, tags: readonly string[]): RecipeMealGroup | null {
  return mealGroupOf(mealType) ?? tags.map(mealGroupOf).find(Boolean) ?? null;
}
