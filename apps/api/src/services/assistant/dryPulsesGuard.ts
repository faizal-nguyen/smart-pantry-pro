import { DURATION_RULE } from './assistantVoice.js';

/**
 * A meal for today built on dry chickpeas or beans: they need hours of soaking, then a long cooking. The rule on the
 * announced time held one bench pass in two (« compte environ 1 h 45, trempage compris », then « au moins 8 h » of
 * soaking; iPhone 2026-12-11: a Japanese curry in 40 min with dry chickpeas). Such a reply is rewritten once.
 * When the person asked for them (« un curry de pois chiches ce soir »), the rewrite under the rule alone dropped their
 * wish without a word (bench 2026-12-11, repas.16): it now also says why, and offers to soak them for tomorrow.
 */
// Today, said plainly. « Ce soir-là » can point back to a day already named (« samedi on reçoit, ce soir-là… »).
const SAME_DAY = /\b(?:ce soir(?!-la)|ce midi|aujourd hui|maintenant|tout de suite|tonight)\b/u;
// Another day: the soaking can be planned (« pour samedi », « demain soir »).
const OTHER_DAY = /\b(?:demain|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|week-?end|semaine prochaine)\b/u;
// The next meal said without its day (« pour le dîner », « à midi », « dans une heure »): today, unless a day is named.
const NEXT_MEAL = /\b(?:(?:pour le|au|ce) (?:diner|dejeuner)|(?:a|pour) midi|ce soir-la|dans (?:une|1) heure)\b/u;
// Fresh beans (« haricots verts ») are no pulses, and « coco » alone is the coconut (« lait de coco »).
const PULSE = '(?:pois chiches?|haricots?(?!\\s+(?:verts?|plats?|beurre|mange-tout)\\b)(?:\\s+(?:rouges?|blancs?|noirs?|tarbais|mungo|azuki|cocos?))?|flageolets?|lingots?)';
const DRY_PULSES = new RegExp(`\\b${PULSE}\\b`, 'u');
// Dishes made of them: asking for one asks for them.
const PULSE_DISH = '(?:houmous|hummus|falafels?|(?<!sauce )chili|cassoulet|chana|rajma)';
const ASKED_PULSES = new RegExp(`\\b(?:${PULSE}|${PULSE_DISH})\\b`, 'u');
// The proposal itself: soaking or cooking them, or a quantity of them in its ingredients.
const STEP = /(?:^|[\d.)\-•*:]\s*|\bpuis\s+|\bet\s+)(?:fais|mets|laisse|lance|cuis|plonge|ajoute|rince|egoutte|verse|couvre|porte)\b/u;
const DRY_QUANTITY = new RegExp(`\\b\\d+\\s*(?:g|kg|grammes?)\\s+(?:de\\s+)?${PULSE}\\s+secs?\\b`, 'u');
// Dry said of them, or their soaking; not the verb « sèche » said of drained canned ones (bench semaine.01).
const DRY = new RegExp(`${PULSE}\\s+secs?\\b|\\b(?:sont|soient|sont-ils)\\s+secs\\b|\\btremp`, 'u');
// Tomorrow, but not the leftovers kept « jusqu'à demain ».
const TOMORROW = '(?<!jusqu a )(?:demain|lendemain)';
// Another day, or a reason not to cook them now: not a proposal for today. Soaked « la veille » is no such reason: for
// a meal today, that eve is past (« 200 g de pois chiches secs trempés la veille »).
const DEFERRED = new RegExp(`\\b(?:${TOMORROW}|(?<!trempes )la veille|plus tard|une autre fois|prochaine|pas pour ce soir|pas ce soir|ne seront pas prets?|en conserve|deja cuits?|cuits d avance|bocal)\\b`, 'u');
// « Mets-les à tremper ce soir. Demain, … »: the plan for tomorrow can sit in the sentence just before or after.
const NEXT_TO_TOMORROW = new RegExp(`\\b${TOMORROW}\\b`, 'u');
// Another day, or not now: the cooked or canned ones of such a sentence are not for this meal.
const LATER = new RegExp(`\\b(?:${TOMORROW}|la veille|plus tard|une autre fois|prochaine|pas pour ce soir|pas ce soir|ne seront pas prets?)\\b`, 'u');
// A quantity of them, dry or not: « 300 g de pois chiches cuits », « 1 boîte de pois chiches ».
const ANY_QUANTITY = new RegExp(`\\b(?:\\d+(?:[.,]\\d+)?\\s*(?:g|kg|grammes?)|(?:\\d+|une?|deux|½)\\s+(?:boites?|bocal|bocaux|conserves?))\\s+(?:de\\s+|d\\s+)?${PULSE}\\b`, 'u');
// Said of a stock row: only these are dry (« Pois chiches secs »); « Pois chiches », « en conserve », « cuits » are ready.
const DRY_ROW = /\bsec(?:s|he|hes)?\b/u;

type MealDay = 'today' | 'other' | null;

function plain(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[’']/g, ' ');
}

function sentences(text: string): string[] {
  return plain(text).split(/(?<=[.!?])\s+|\n+/u).map(sentence => sentence.trim()).filter(Boolean);
}

/** The day a request names: today, another day, or none. « Ce soir » wins over « ou demain »; a day wins over « au dîner ». */
function mealDay(request: string): MealDay {
  const text = plain(request);
  if (SAME_DAY.test(text)) return 'today';
  if (OTHER_DAY.test(text)) return 'other';
  return NEXT_MEAL.test(text) ? 'today' : null;
}

/**
 * Whether the meal is for today. The newest request that names a day decides (`requests` newest first: « et pour
 * samedi ? » after « ce soir » is for Saturday); when none does, `fallback` decides (a meal from the stock, no day said).
 */
export function asksForToday(requests: readonly string[], fallback = false): boolean {
  const day = requests.map(mealDay).find(found => found !== null);
  return day ? day === 'today' : fallback;
}

function proposedNow(sentence: string): boolean {
  return DRY_PULSES.test(sentence) && !DEFERRED.test(sentence) &&
    (DRY_QUANTITY.test(sentence) || (STEP.test(sentence) && DRY.test(sentence)));
}

/** Whether the person asked for chickpeas or beans, or a dish made of them, in their request or the thread just before. */
export function asksForPulses(requests: readonly string[]): boolean {
  return requests.some(request => ASKED_PULSES.test(plain(request)));
}

interface Action { tool: string; result: unknown }
type Row = Record<string, unknown>;
const isRow = (value: unknown): value is Row => !!value && typeof value === 'object' && !Array.isArray(value);

/**
 * Whether the complete stock read holds cooked or canned chickpeas or beans; null when no complete stock was read.
 * A row that does not say « secs » counts as ready: the doubt never makes a reply rewritten.
 */
export function readyPulsesInStock(executed: readonly Action[]): boolean | null {
  const read = executed.find(action => action.tool === 'read_inventory');
  const result = isRow(read?.result) ? read.result : null;
  if (!result || result.complete !== true) return null;
  const rows = Array.isArray(result.items) ? result.items.filter(isRow) : [];
  const names = [
    ...rows.filter(row => Number(row.quantity) > 0 && row.expired !== true).map(row => row.product_name ?? row.name),
    ...(Array.isArray(result.stock_names) ? result.stock_names : []),
  ].filter((name): name is string => typeof name === 'string').map(plain);
  return names.some(name => DRY_PULSES.test(name) && !DRY_ROW.test(name));
}

/**
 * Whether a reply counts on a quantity of chickpeas or beans for this meal, cooked or canned ones included. Called when
 * the person asked for them from their stock alone and the stock holds only dry ones: « 300 g de pois chiches déjà
 * cuits » was then no way out (bench 2026-12-11, repas.16, two passes in four). Soaking them, or another day, is kept.
 */
export function absentPulsesForToday(reply: string): boolean {
  const all = sentences(reply);
  return all.some((sentence, index) => ANY_QUANTITY.test(sentence) && !LATER.test(sentence) && !/\btremp/u.test(sentence) &&
    !NEXT_TO_TOMORROW.test(all[index - 1] ?? '') && !NEXT_TO_TOMORROW.test(all[index + 1] ?? ''));
}

/** Whether a reply proposes dry chickpeas or beans for a meal today. */
export function dryPulsesForToday(reply: string): boolean {
  const all = sentences(reply);
  return all.some((sentence, index) => proposedNow(sentence) &&
    !NEXT_TO_TOMORROW.test(all[index - 1] ?? '') && !NEXT_TO_TOMORROW.test(all[index + 1] ?? ''));
}

/** The rewrite asked: the rule on the announced time validated by the owner on 2026-12-11. */
export const DRY_PULSES_REWRITE_INSTRUCTION = `Réécris ta réponse en respectant cette règle : ${DURATION_RULE}`;

/** Added when the person asked for them, so their wish gets an answer (wording validated by the owner on 2026-12-11). */
export const ASKED_PULSES_REWRITE_NOTE = 'La personne a demandé ces pois chiches ou ces haricots : ne les écarte pas sans le lui dire. '
  + 'Dis-lui en une seule phrase qu’ils sont secs et demandent un trempage de plusieurs heures puis une longue cuisson. '
  + 'Donne-lui un plat faisable avec son stock pour ce repas. '
  + 'Propose-lui aussi de les mettre à tremper ce soir pour faire son plat demain.';

/** The rewrite of a reply: the rule alone when the chef brought them in, and the person's wish too when they asked. */
export function dryPulsesRewriteInstruction(asked: boolean): string {
  return asked ? `${DRY_PULSES_REWRITE_INSTRUCTION} ${ASKED_PULSES_REWRITE_NOTE}` : DRY_PULSES_REWRITE_INSTRUCTION;
}
