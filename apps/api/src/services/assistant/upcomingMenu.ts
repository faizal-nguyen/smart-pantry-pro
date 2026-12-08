/**
 * The meals planned for the next seven days, given to the model with every request (angles morts, 8 December 2026):
 * without them « Qu'est-ce qu'on mange ce soir ? » proposed a dish while the menu already held one, and « Je pense
 * faire le poulet demain » planned it twice. Read through the read_meal_plan handler, never written.
 */
import { menuSlotLabel } from './menuIntent.js';

export interface UpcomingMeal { entry_id: string; date: string; meal_type: string; recipe_name: string | null; servings: number | null }
/** One week as read_meal_plan returns it. */
export interface UpcomingWeek { entries?: PlanEntry[] }
interface PlanEntry { id: string; date?: string; week_start_date: string; day_of_week: number; meal_type: string; recipe_name: string | null; servings: number | null }

export const UPCOMING_MENU_DAYS = 7;
const DAY_MS = 86_400_000;
const MAX_MEALS = 21;

const shift = (date: string, days: number) => new Date(Date.parse(`${date}T12:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
/** A planned meal's day: its own date, else its week's Monday plus its day (Monday = 0). */
export const entryDate = (entry: Pick<PlanEntry, 'date' | 'week_start_date' | 'day_of_week'>): string => entry.date ?? shift(entry.week_start_date, entry.day_of_week);
const MEAL_ORDER: Record<string, number> = { breakfast: 0, lunch: 1, snack: 2, dinner: 3 };

/** Reads the weeks the next seven days fall in (one or two) and keeps those days, in order. */
export async function readUpcomingMenu(readWeek: (date: string) => Promise<UpcomingWeek | null>, today: string): Promise<UpcomingMeal[]> {
  const last = shift(today, UPCOMING_MENU_DAYS - 1);
  const weeks = await Promise.all([today, last].map(readWeek));
  const seen = new Set<string>();
  return weeks.flatMap(week => week?.entries ?? [])
    .filter(entry => !seen.has(entry.id) && seen.add(entry.id))
    .map(entry => ({ entry_id: entry.id, date: entryDate(entry), meal_type: entry.meal_type, recipe_name: entry.recipe_name, servings: entry.servings }))
    .filter(meal => meal.date >= today && meal.date <= last)
    .sort((a, b) => a.date.localeCompare(b.date) || (MEAL_ORDER[a.meal_type] ?? 9) - (MEAL_ORDER[b.meal_type] ?? 9))
    .slice(0, MAX_MEALS);
}

/** The block of the system prompt: the meals, then how to use them. */
export function upcomingMenuContext(meals: UpcomingMeal[], today: string): string {
  const lines = meals.map(meal => `- ${menuSlotLabel(meal.date, meal.meal_type, today)} (${meal.date}, ${meal.meal_type}) : ${meal.recipe_name ?? 'repas sans recette'}`
    + `${meal.servings ? `, ${meal.servings} pers.` : ''} [entry_id ${meal.entry_id}]`);
  return [
    `PLANNED MENU (read from the app, next ${UPCOMING_MENU_DAYS} days):`,
    ...(lines.length ? lines : ['- aucun repas prévu']),
    'Use it without calling read_meal_plan for these days:',
    '- A question about an upcoming meal (« ce soir », « demain midi », « jeudi ») starts from the meal planned then, if any: what the stock covers and one useful tip. Offer something else only as an alternative.',
    '- Before putting a recipe on the menu, check whether it is already planned. When the person means to cook a planned meal on another day (« je pense faire le poulet demain »), call move_meal_plan_entry with its entry_id and the new slot, and say on which day it is planned now: the server turns the call into a button the person taps. Never add it a second time.',
    '- Moving or removing a planned meal uses its entry_id: move_meal_plan_entry or remove_meal_plan_entry. Never say a meal was moved when it was only added.',
  ].join('\n');
}
