/**
 * PRP V11-07 — reading a week plan the chef wrote. Its slot headings (« **Mercredi midi — Palak paneer** »)
 * say which dish goes where; under an idea outside the library (« (idée hors bibliothèque) »), the chef
 * spells out a recipe: servings and duration, one line of ingredients, numbered steps. The server keeps
 * the library meals of their slots; the app offers to save each idea as a recipe, which the person reviews.
 */

/** Indexed like Date.getUTCDay(). */
export const PLAN_WEEKDAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'] as const;
export type PlanWeekday = typeof PLAN_WEEKDAYS[number];
export type PlanMealType = 'lunch' | 'dinner';

export interface PlanHeading {
  weekday: PlanWeekday;
  meal_type: PlanMealType;
  /** The dish as written, without its idea marker. */
  dish: string;
  is_idea: boolean;
  /** Where the slot's block starts (its heading) and ends (next heading, next section or end), in the text. */
  start: number;
  end: number;
}

export interface ParsedIdeaIngredient { name: string; quantity: number | null; unit: string | null }
export interface ParsedIdea {
  title: string;
  servings: number | null;
  minutes: number | null;
  ingredients: ParsedIdeaIngredient[];
  steps: string[];
}

const MEAL_WORDS: Record<string, PlanMealType> = { midi: 'lunch', dejeuner: 'lunch', soir: 'dinner', diner: 'dinner' };
const HEADING = new RegExp(`^(${PLAN_WEEKDAYS.join('|')})\\s+(midi|dejeuner|soir|diner)\\s*[—–:-]\\s*(.+)$`);
/** « ### Courses », or a bold section title alone on its line: the end of a slot's block. */
const SECTION = /^(#{1,6}\s|\*\*\s*(a decongeler|courses|a verifier|le compte)\b)/;
const IDEA_MARKER = /\s*\(\s*id[ée]e\s+hors\s+biblioth[èe]que\s*\)\s*/i;
/** A servings line is short: « **2 personnes · 30 min** », « Pour 4 — 1 h 15 ». */
const SERVINGS_LINE_MAX = 60;
const STEP = /^(\d+)[.)]\s+(.+)$/;
const BULLET = /^[-•*]\s+/;
const NUMBER_WORDS: Record<string, number> = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, '½': 0.5 };
const UNIT = '(kg|g|mg|cl|ml|dl|l|c\\.?\\s*à\\s*soupe|c\\.?\\s*à\\s*café|cuillères?\\s+à\\s+(?:soupe|café)|gousses?|pincées?|tranches?|boîtes?|sachets?|bottes?|brins?|feuilles?)';
const INGREDIENT = new RegExp(`^(\\d+\\/\\d+|\\d+(?:[.,]\\d+)?|½|(?:une?|deux|trois|quatre|cinq|six)(?=\\s))\\s*(?:${UNIT}(?=[\\s.]|$)\\.?)?\\s*(?:de\\s+|d['’]\\s*)?(.+)$`, 'i');

/** Lowercase without accents, same length as the input for French text: positions carry over. */
const plain = (text: string) => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const unmarked = (line: string) => line.replace(/[*#_]/g, '').trim();

export const planWeekdayOf = (date: string): PlanWeekday => PLAN_WEEKDAYS[new Date(`${date}T12:00:00Z`).getUTCDay()];

function headingOf(line: string): Omit<PlanHeading, 'start' | 'end'> | null {
  const clean = unmarked(line);
  const match = plain(clean).match(HEADING);
  if (!match) return null;
  const written = clean.slice(match[0].length - match[3].length).trim();
  return { weekday: match[1] as PlanWeekday, meal_type: MEAL_WORDS[match[2]], dish: written.replace(IDEA_MARKER, ' ').trim(),
    is_idea: IDEA_MARKER.test(written) };
}

/** Every slot heading of a written plan, with the span of its block. */
export function planHeadings(text: string): PlanHeading[] {
  const found: PlanHeading[] = [];
  let offset = 0;
  for (const line of text.split('\n')) {
    const heading = headingOf(line);
    const ends = heading !== null || SECTION.test(plain(line.trim()));
    if (ends && found.length && found[found.length - 1].end < 0) found[found.length - 1].end = offset;
    if (heading) found.push({ ...heading, start: offset, end: -1 });
    offset += line.length + 1;
  }
  if (found.length && found[found.length - 1].end < 0) found[found.length - 1].end = text.length;
  return found;
}

function quantityOf(written: string): number | null {
  const word = NUMBER_WORDS[written.toLowerCase()];
  if (word !== undefined) return word;
  const [numerator, denominator] = written.split('/');
  const value = denominator ? Number(numerator) / Number(denominator) : Number(written.replace(',', '.'));
  return Number.isFinite(value) && value > 0 ? value : null;
}

/** « 300 g de gambas crues » → 300, g, gambas crues ; « le reste de coriandre » keeps its words. */
export function parseIdeaIngredient(segment: string): ParsedIdeaIngredient {
  const text = segment.replace(BULLET, '').replace(/[.;]+$/, '').trim();
  // « un peu de sel » names no amount.
  const match = /^un peu\b/i.test(text) ? null : text.match(INGREDIENT);
  if (!match) return { name: text, quantity: null, unit: null };
  return { name: match[3].trim(), quantity: quantityOf(match[1]), unit: match[2] ? match[2].replace(/\s+/g, ' ').toLowerCase() : null };
}

function servingsOf(line: string): { servings: number | null; minutes: number | null } | null {
  const text = plain(unmarked(line));
  if (text.length > SERVINGS_LINE_MAX) return null;
  const servings = text.match(/(\d+)\s*(?:personnes?|pers\b|portions?)|pour\s+(\d+)/);
  const hours = text.match(/(\d+)\s*h(?:\s*(\d+))?/);
  const minutes = text.match(/(\d+)\s*min/);
  if (!servings && !hours && !minutes) return null;
  const total = hours ? Number(hours[1]) * 60 + Number(hours[2] ?? 0) : minutes ? Number(minutes[1]) : null;
  return { servings: servings ? Number(servings[1] ?? servings[2]) : null, minutes: total };
}

/** The recipe an idea block spells out. What it cannot read stays empty, for the person to fill in. */
export function parseIdeaBlock(block: string): ParsedIdea {
  const lines = block.split('\n').map(line => line.trim()).filter(Boolean);
  const heading = lines.length ? headingOf(lines[0]) : null;
  const title = heading ? heading.dish : unmarked(lines[0] ?? '').replace(IDEA_MARKER, ' ').trim();
  const body = lines.slice(1);
  // The line that counts people wins over a line that only gives a time.
  const counted = body.findIndex(line => servingsOf(line)?.servings != null);
  const servingsAt = counted >= 0 ? counted : body.findIndex(line => servingsOf(line) !== null);
  const firstStep = body.findIndex(line => STEP.test(line));
  const stepsFrom = firstStep < 0 ? body.length : firstStep;
  // Ingredients sit between the servings line and the steps; without a servings line, only a list counts.
  const between = servingsAt >= 0 && servingsAt < stepsFrom ? body.slice(servingsAt + 1, stepsFrom) : body.slice(0, stepsFrom).filter(line => BULLET.test(line));
  const ingredients = between.flatMap(line => BULLET.test(line) ? [line] : line.replace(/^ingr[ée]dients?\s*:\s*/i, '').split(/\s*;\s*|,\s+/))
    .map(segment => segment.trim()).filter(Boolean).map(parseIdeaIngredient);
  const steps = body.slice(stepsFrom).flatMap(line => { const match = line.match(STEP); return match ? [match[2].trim()] : []; });
  const timing = servingsAt >= 0 ? servingsOf(body[servingsAt]) : null;
  return { title, servings: timing?.servings ?? null, minutes: timing?.minutes ?? null, ingredients, steps };
}
