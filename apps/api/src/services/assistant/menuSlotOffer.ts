/**
 * « Pour jeudi soir, j'ai envie de ramen »: the request names a meal slot and the library holds the dish it names.
 * The chef offered to plan it in one reply out of five (bench 2026-12-11, plat.05). The server now offers it, as the
 * button a menu wish already gets (menuIntent), when the slot is still ahead and free and the dish is not planned on
 * another day. Nothing is written before the person taps it.
 */
import { formatTime } from '@smart/shared';
import { menuProposal, type MenuProposal } from './menuIntent.js';
import { UPCOMING_MENU_DAYS, type UpcomingMeal } from './upcomingMenu.js';
import { namedMealSlot, type WeekPlanSlot } from './weekPlan/weekPlanRequest.js';

/** Today's lunch is over from 14 h and its dinner from 21 h, in the pantry's time zone: too late to plan it. */
const SLOT_CLOSES_AT: Record<WeekPlanSlot['meal_type'], number> = { lunch: 14, dinner: 21 };
const DAY_MS = 86_400_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** A tapped menu choice must name one of the user's own recipes (VoiceAgentService, tapped choice): other sources are not offered. */
const OWN_RECIPES = 'recipes';
const BUCKETS = ['cookable_now', 'almost_cookable', 'verify_suggestions', 'recent_suggestions'] as const;

export interface LibraryDish { recipe_id: string; name: string }
export interface SlotOfferInput {
  transcript: string;
  executed: ReadonlyArray<{ tool: string; result: unknown }>;
  /** The planned meals of the next seven days; null when they could not be read. */
  upcoming: readonly UpcomingMeal[] | null;
  today: string;
  now: Date;
  /** « On sera six »: the number of people asked, else the recipe's. */
  servings: number | null;
}
export interface SlotOffer { dish: LibraryDish; proposal: MenuProposal }

type Row = Record<string, unknown>;
const isRow = (value: unknown): value is Row => !!value && typeof value === 'object' && !Array.isArray(value);
const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[’`]/g, "'").replace(/\s+/g, ' ').trim();

function dishOf(recipe: Row): LibraryDish | null {
  const ref = isRow(recipe.reference) ? recipe.reference : {};
  const id = typeof ref.id === 'string' ? ref.id : recipe.id;
  const source = ref.source ?? OWN_RECIPES;
  return typeof id === 'string' && UUID.test(id) && source === OWN_RECIPES && typeof recipe.name === 'string' && recipe.name.trim()
    ? { recipe_id: id, name: recipe.name.trim() } : null;
}

/** The one recipe of the last recommendation that the request names (requested_dish), when it is the user's own; else null. */
export function requestedLibraryDish(executed: SlotOfferInput['executed']): LibraryDish | null {
  const found = [...executed].reverse().find(action => action.tool === 'suggest_recipes_for_context');
  const result = isRow(found?.result) ? found.result : null;
  if (!result) return null;
  const marked = BUCKETS.flatMap(bucket => (Array.isArray(result[bucket]) ? result[bucket] as unknown[] : []))
    .filter(isRow).filter(recipe => recipe.requested_dish === true);
  const ids = new Set(marked.map(recipe => (isRow(recipe.reference) ? recipe.reference.id : undefined) ?? recipe.id));
  return ids.size === 1 ? dishOf(marked[0]) : null;
}

/** A later day, or today before its meal is over. */
export function slotAhead(slot: WeekPlanSlot, today: string, now: Date): boolean {
  if (slot.date !== today) return slot.date > today;
  // « 14:05 », in the pantry's time zone.
  return Number(formatTime(now).split(':')[0]) < SLOT_CLOSES_AT[slot.meal_type];
}

/** Nothing planned in the slot and the dish planned on no other day; a menu not read, or a day beyond it, is not free. */
export function slotFree(slot: WeekPlanSlot, dish: LibraryDish, upcoming: readonly UpcomingMeal[] | null, today: string): boolean {
  const days = Math.round((Date.parse(`${slot.date}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / DAY_MS);
  if (!upcoming || days < 0 || days >= UPCOMING_MENU_DAYS) return false;
  return !upcoming.some(meal => (meal.date === slot.date && meal.meal_type === slot.meal_type)
    || (meal.recipe_name !== null && plain(meal.recipe_name) === plain(dish.name)));
}

/**
 * « Tu veux que je le mette au menu jeudi soir ? » asked through ask_clarification: it changes nothing and asks what the
 * button offers, so it does not hold the button back. The chef asked so on the iPhone (2026-12-11, 14 h 47), and the
 * offer, kept for turns that only read, never came. Any other question keeps its own options.
 */
export function asksForMenu(action: { tool: string; result: unknown }): boolean {
  if (action.tool !== 'ask_clarification' || !isRow(action.result)) return false;
  const { question, options } = action.result;
  const texts = [question, ...(Array.isArray(options) ? options : [])].filter((text): text is string => typeof text === 'string');
  return texts.some(text => /\bmenu\b/u.test(plain(text)));
}

/** The reply names the dish the button would plan. */
export function namesDish(message: string, dish: LibraryDish): boolean {
  return plain(message).includes(plain(dish.name));
}

/** The button that puts the library dish asked for in the slot the request names, or null. */
export function librarySlotOffer(input: SlotOfferInput): SlotOffer | null {
  const slot = namedMealSlot(input.transcript, input.today);
  const dish = slot && slotAhead(slot, input.today, input.now) ? requestedLibraryDish(input.executed) : null;
  if (!slot || !dish || !slotFree(slot, dish, input.upcoming, input.today)) return null;
  const args = { recipe_id: dish.recipe_id, date: slot.date, meal_type: slot.meal_type, ...(input.servings ? { servings: input.servings } : {}) };
  const proposal = menuProposal('add_recipe_to_meal_plan', args, dish.name, input.today);
  return proposal ? { dish, proposal } : null;
}
