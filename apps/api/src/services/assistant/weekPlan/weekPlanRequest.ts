/**
 * PRP V11-07 E1 — recognising a request for several meals of the week and reading its slots, without a
 * model: « mercredi midi et soir, jeudi soir » gives dated slots the week proposal (V11-01) can fill.
 */
import { calendarDate, calendarWeekStart } from '@smart/shared';
export type WeekPlanMealType = 'lunch' | 'dinner';
export interface WeekPlanSlot { date: string; meal_type: WeekPlanMealType }
export interface WeekPlanRequest { slots: WeekPlanSlot[] }

const DAY_MS = 86_400_000;
const WEEKDAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const DAYS_IN_WEEK = 7;
/** Fewer named slots is one meal or two: the ordinary chef answer. */
const MIN_NAMED_SLOTS = 3;
const MEAL_ORDER: Record<WeekPlanMealType, number> = { lunch: 0, dinner: 1 };

const plain = (text: string) => text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’`]/g, "'");
const dayAt = (day: string, offset: number) => new Date(Date.parse(`${day}T12:00:00Z`) + offset * DAY_MS).toISOString().slice(0, 10);
const weekdayOf = (day: string) => new Date(`${day}T12:00:00Z`).getUTCDay();

/** The calendar day of the pantry's time zone, as the menu and the stock count it. */
export const parisDay = (now: Date): string => calendarDate(now) ?? now.toISOString().slice(0, 10);
/** The Monday of a day's week. */
export const weekStartOf = (day: string): string => calendarWeekStart(`${day}T12:00:00Z`) ?? day;

/** Someone asks to be given meals: not a read of the menu, not a write, not a cooked meal. */
const ASKS_FOR_MEALS = /\b(quelles? recettes?|quels? (repas|plats?|menus?)|qu'est-ce que je (peux|pourrais|vais) (faire|cuisiner|manger)|que (faire|cuisiner|manger)|fais[- ]moi|propose|planifie|organise|prepare[- ]moi|il me faut|j'ai besoin|j'aimerais|je voudrais|je veux|des idees|idees de)\b/;
const MEAL_WORDS = /\b(menus?|repas|recettes?|plats?|cuisiner|manger|semaine|quelque chose)\b/;
const NOT_A_PLAN = /\b(ajoute|ajouter|mets|retire|enleve|supprime|remplace|j'ai (cuisine|fait|mange)|est prevu|ai-je prevu|j'ai prevu|se garde|se conserve)\b/;
const WEEK = /\b(la|ma|cette|de la) semaine\b/;
const NEXT_WEEK = /\bsemaine prochaine\b/;
/** One dish or a course for the week (« un gâteau cette semaine », « des idées de desserts »): a recipe, not the dinners (blind spots 2026-12-08). */
const ONE_DISH = /\b(gateaux?|desserts?|tartes?|biscuits?|cookies?|crepes?|brioches?|cakes?|muffins?|confitures?|gouters?|aperitifs?|apero|petit[- ]dejeuners?)\b/;
const DAY_NAMES = new RegExp(`\\b(${WEEKDAYS.join('|')}|demain|ce soir|ce midi|aujourd'hui)\\b`, 'g');

function mealsIn(named: string, rest: string): WeekPlanMealType[] {
  if (named === 'ce soir') return ['dinner'];
  if (named === 'ce midi') return ['lunch'];
  const lunch = /\b(midi|dejeuner)\b/.test(rest);
  const dinner = /\b(soir|diner|souper)\b/.test(rest);
  return lunch && dinner ? ['lunch', 'dinner'] : lunch ? ['lunch'] : ['dinner'];
}

function dateOf(named: string, today: string): string {
  if (named === 'demain') return dayAt(today, 1);
  const weekday = WEEKDAYS.indexOf(named);
  // Today's name is today; a day passed this week is the one of next week.
  return weekday < 0 ? today : dayAt(today, (weekday - weekdayOf(today) + DAYS_IN_WEEK) % DAYS_IN_WEEK);
}

/** The dinners left in the week; on its last day, those of the next week. */
function remainingDinners(today: string): WeekPlanSlot[] {
  const left = DAYS_IN_WEEK - ((weekdayOf(today) + 6) % DAYS_IN_WEEK);
  const first = left > 1 ? today : dayAt(today, 1);
  return Array.from({ length: left > 1 ? left : DAYS_IN_WEEK }, (_, index) => ({ date: dayAt(first, index), meal_type: 'dinner' as const }));
}

/** The slots a message asks meals for, or null when it is not a request for a week plan. */
export function parseWeekPlanRequest(text: string, today: string): WeekPlanRequest | null {
  const message = plain(text);
  if (!ASKS_FOR_MEALS.test(message) || !MEAL_WORDS.test(message) || NOT_A_PLAN.test(message) || ONE_DISH.test(message)) return null;
  const named = [...message.matchAll(DAY_NAMES)];
  const slots = new Map<string, WeekPlanSlot>();
  named.forEach((match, index) => {
    const end = named[index + 1]?.index ?? message.length;
    const date = dateOf(match[1], today);
    for (const meal_type of mealsIn(match[1], message.slice(match.index! + match[1].length, end))) slots.set(`${date}:${meal_type}`, { date, meal_type });
  });
  const ordered = [...slots.values()].sort((a, b) => a.date.localeCompare(b.date) || MEAL_ORDER[a.meal_type] - MEAL_ORDER[b.meal_type]);
  if (ordered.length >= MIN_NAMED_SLOTS) return { slots: ordered };
  if (named.length) return null;
  // « La semaine prochaine » is the seven dinners from next Monday, not the evenings left in this one.
  if (NEXT_WEEK.test(message)) return { slots: Array.from({ length: DAYS_IN_WEEK }, (_, index) => ({ date: dayAt(weekStartOf(today), DAYS_IN_WEEK + index), meal_type: 'dinner' as const })) };
  return WEEK.test(message) ? { slots: remainingDinners(today) } : null;
}
