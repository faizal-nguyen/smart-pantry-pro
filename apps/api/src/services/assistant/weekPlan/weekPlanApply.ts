/**
 * PRP V11-07 E1b — what of a written week plan can go on the menu: the library recipes the chef kept in
 * their own slot. Read from the plan's headings (« **Mercredi midi — Palak paneer** »), never from
 * arguments of the model: an idea outside the library, or a recipe moved to another slot, stays out.
 */
import type { RecipeReference } from '@smart/shared';

export type PlanMealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export interface WeekPlanMeal { date: string; meal_type: PlanMealType; name: string; recipe: RecipeReference; servings: number }
/** One week of a proposal, as update_menu takes it: the proposal's profile and expiry, and its meals. */
export interface WeekPlanApply { week_start: string; proposal: { profile_version: number; expires_at: string }; meals: WeekPlanMeal[] }

const WEEKDAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const MEAL_WORDS: Record<string, PlanMealType> = { midi: 'lunch', dejeuner: 'lunch', soir: 'dinner', diner: 'dinner' };
/** Words of a recipe name that tell it apart: articles and short links do not. */
const MIN_WORD_LENGTH = 3;
const HEADING = new RegExp(`^(${WEEKDAYS.join('|')})\\s+(midi|dejeuner|soir|diner)\\s*[—–:-]\\s*(.+)$`);
const IDEA = /hors bibliotheque/;

const plain = (text: string) => text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’`]/g, "'");
const words = (text: string) => plain(text).split(/[^a-z0-9]+/).filter(word => word.length >= MIN_WORD_LENGTH);
const weekdayOf = (date: string) => WEEKDAYS[new Date(`${date}T12:00:00Z`).getUTCDay()];

/** Each dish the plan names, by slot (« mercredi:lunch »): the text after the dash. */
function headings(message: string): Map<string, string> {
  const found = new Map<string, string>();
  for (const line of message.split('\n')) {
    const match = plain(line.replace(/[*#_]/g, '').trim()).match(HEADING);
    if (match) found.set(`${match[1]}:${MEAL_WORDS[match[2]]}`, match[3]);
  }
  return found;
}

/** The chef kept the recipe when every distinctive word of its name is in the dish of its slot. */
const keeps = (dish: string, name: string) => {
  const named = words(name);
  const written = new Set(words(dish));
  return !IDEA.test(dish) && named.length > 0 && named.every(word => written.has(word));
};

export function keptLibraryMeals(message: string, weeks: WeekPlanApply[]): WeekPlanApply[] {
  const dishes = headings(message);
  return weeks.map(week => ({ ...week, meals: week.meals.filter(meal => {
    const dish = dishes.get(`${weekdayOf(meal.date)}:${meal.meal_type}`);
    return dish !== undefined && keeps(dish, meal.name);
  }) })).filter(week => week.meals.length > 0);
}

const MEAL_LABELS: Record<PlanMealType, string> = { breakfast: 'petit-déjeuner', lunch: 'déjeuner', dinner: 'dîner', snack: 'en-cas' };
/** « mercredi déjeuner ». */
export const mealSlotLabel = (meal: Pick<WeekPlanMeal, 'date' | 'meal_type'>): string => `${weekdayOf(meal.date)} ${MEAL_LABELS[meal.meal_type]}`;
/** « Mercredi déjeuner : Palak paneer (2 pers.) ». */
export function mealLine(meal: WeekPlanMeal): string {
  const slot = mealSlotLabel(meal);
  return `${slot[0].toUpperCase()}${slot.slice(1)} : ${meal.name} (${meal.servings} pers.)`;
}
