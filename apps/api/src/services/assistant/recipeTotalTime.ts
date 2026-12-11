/**
 * A card's time can leave out what its steps take. The bench card of the tandoori chicken announces 45 minutes for a
 * marinade of at least 30 minutes, 20 to 25 minutes of cooking and a 5-minute rest, and the chef kept writing « 45 minutes,
 * marinade comprise » despite the rule on the announced time (bench 2026-12-11, repas.11 to .15). When the steps alone
 * outlast the card, or wait for a night, read_recipe gives the whole time: the model copies it instead of adding.
 */
import { findCookingDurations, formatNumber, type CookingDuration } from '@smart/shared';

/** The times a card declares, in minutes. */
export interface CardTimes { prep_time?: number | null; cook_time?: number | null; rest_time?: number | null }

/** read_recipe `total_time`: the whole time of a recipe whose steps outlast its card. */
export interface TotalTime {
  /** The card's preparation, then what the steps last, rounded up to five minutes. */
  minutes: number;
  /** The upper bound, when a step gives a range (« 20 à 25 minutes »). */
  max_minutes?: number;
  /** « 1 h 10 à 1 h 15 ». */
  text: string;
  /** Preparation, cooking and rest as the card declares them. */
  card_minutes: number;
  /** The durations added, as the steps write them. */
  from_steps: string[];
  /** Long waits the steps give without a figure (« une nuit »), left out of the total. */
  not_counted?: string[];
}

interface Span { low: number; high: number }
interface Counted { text: string; span: Span; beside: boolean }
interface Scan { added: Span; last: Span | null; from_steps: string[] }

const ROUNDING = 5;
/** « 1 à 12 heures », « de 30 minutes à 24 heures »: past twice its lower bound, a range is a window and its lower bound is planned. */
const WINDOW_RATIO = 2;
// Never added: « toutes les 10 minutes » repeats a gesture; « dont 5 minutes à couvert » is inside the duration before it;
// « à 12 h 30 », « vers 20 h » is a clock time and « à 5 minutes de la fin » a moment; « jusqu'à 12 heures », « maximum 24 h »
// is a limit; « Cuisson : 25 min » repeats the card.
const NOT_ADDED_BEFORE = /(?:toutes\s+les|(?<!\p{L})dont|(?<![\p{L}’'])(?:à|vers)|jusqu['’]\s?à|maximum|(?:temps|durée|préparation|cuisson|total)[^.;:!?\n]{0,25}:)\s*$/iu;
// « 5 minutes avant la fin », « 24 heures au maximum », « (2 h à l'avance) »: a moment, a limit, a reminder.
const NOT_ADDED_AFTER = /^\s*(?:avant\s+la\s+fin|(?:au\s+)?maximum|max(?!\p{L})|à\s+l['’]avance)/iu;
// After a duration of its sentence, « ou 2 heures », « voire 2 h », « (idéalement une nuit) » is another choice; « 10 ou 15
// minutes » is one duration.
const CHOICE = /(?:(?<!\d\s*)(?<!\p{L})ou|voire|idéalement)\s*\(?\s*$/iu;
// « retourner après 15 minutes », « retirer les os au bout d'1 heure » is a moment of a cooking; a sentence that opens on it
// (« Après 10 minutes, ajouter les légumes ») goes on from it.
const MOMENT = /(?<!\p{L})(?:après|au\s+bout\s+d(?:e|['’]))\s*$/iu;
const OPENING = /^\s*(?:après|au\s+bout\s+d(?:e|['’]))\s*$/iu;
// A tip, an option or a variant is no step of the meal: « Astuce : encore meilleur après 1-2 h de repos », « Si possible,
// laisser mariner une nuit ».
const OPTIONAL = /(?<!\p{L})(?:astuce|facultati(?:f|ve)|optionnel(?:le)?|en\s+option|variante|si\s+possible)(?!\p{L})/iu;
// « Pendant ce temps, cuire le riz 15 minutes » runs beside the duration before it; « cuire pendant 15 minutes » does not.
const ALONGSIDE = /(?<!\p{L})(?:(?:pendant|durant)\s+(?:ce\s+temps|que(?!\p{L})|qu['’]|la\s|le\s|les\s|l['’])|en\s+même\s+temps|en\s+parall[eè]le|parall[eè]lement|simultan[ée]ment)/giu;
const THEN = /(?<!\p{L})(?:puis|ensuite)(?!\p{L})/iu;
// A wait given in words only, counted out of the total…
const LONG_WAIT = /(?<!\p{L})(?:(?:toute\s+)?(?:une|la)\s+nuit|la\s+veille|plusieurs\s+heures|quelques\s+heures|jusqu['’]au\s+lendemain)(?!\p{L})/giu;
// …when its sentence waits (« peut se préparer la veille » is no step to wait for) and it is no other choice (« ou une nuit »).
const WAITING = /(?<!\p{L})(?:tremp\p{L}*|marin\p{L}*|repos\p{L}*|lev(?:er|ée?s?)|pouss(?:er|ée?s?)|mac[ée]r\p{L}*|d[ée]gorg\p{L}*|refroidi\p{L}*|r[ée]frig[ée]r\p{L}*|au\s+(?:frais|frigo|r[ée]frig[ée]rateur|cong[ée]lateur))(?!\p{L})/iu;

const known = (value: unknown): number | null => typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;

/** The card's declared minutes; null when it gives no time at all. */
function cardMinutes(card: CardTimes): number | null {
  const times = [card.prep_time, card.cook_time, card.rest_time].map(known).filter((value): value is number => value !== null);
  return times.length ? times.reduce((sum, value) => sum + value, 0) : null;
}

/** A sentence ends at . ; ! ? or a line break; not the point of « 1.5 h » or « 1 c. à soupe », followed by a digit or a small letter. */
function boundary(text: string, at: number): boolean {
  return /[.;!?\n]/.test(text[at]) && !(text[at] === '.' && /^\s*[\p{Ll}\d]/u.test(text.slice(at + 1)));
}
function sentenceStart(text: string, index: number): number {
  let start = index;
  while (start > 0 && !boundary(text, start - 1)) start -= 1;
  return start;
}
function sentenceEnd(text: string, index: number): number {
  let end = index;
  while (end < text.length && !boundary(text, end)) end += 1;
  return end;
}

/** A marker of a parallel task before the duration, in its sentence, with no « puis » between them. */
function alongside(before: string): boolean {
  const marker = [...before.matchAll(ALONGSIDE)].pop();
  return !!marker && !THEN.test(before.slice((marker.index ?? 0) + marker[0].length));
}

/** What a duration adds to the meal: both bounds of a range, the lower one of a window. */
function planned(duration: CookingDuration): Span {
  const high = duration.maxMinutes ?? duration.minMinutes;
  return { low: duration.minMinutes, high: high > WINDOW_RATIO * duration.minMinutes ? duration.minMinutes : high };
}

/** Whether a duration adds to the meal, read in its sentence; `follows`: a duration of that sentence was added before it. */
function adds(step: string, duration: CookingDuration, start: number, follows: boolean): boolean {
  const end = duration.index + duration.text.length, stop = sentenceEnd(step, end);
  const before = step.slice(start, duration.index);
  // « 30 secondes » changes nothing to a meal's time.
  return (duration.maxMinutes ?? duration.minMinutes) >= 1 && !OPTIONAL.test(step.slice(start, stop))
    && !NOT_ADDED_BEFORE.test(before) && !NOT_ADDED_AFTER.test(step.slice(end, stop))
    && !(follows && CHOICE.test(before)) && !(MOMENT.test(before) && !OPENING.test(before));
}

/** The durations of a step that add to the meal, in their order. */
function stepDurations(step: string): Counted[] {
  const counted: Counted[] = [];
  let lastSentence = -1;
  for (const duration of findCookingDurations(step)) {
    const start = sentenceStart(step, duration.index);
    if (!adds(step, duration, start, lastSentence === start)) continue;
    counted.push({ text: duration.text, span: planned(duration), beside: alongside(step.slice(start, duration.index)) });
    lastSentence = start;
  }
  return counted;
}

/** A duration after the others: in a row, or beside the last one, adding only what outlasts it. */
function withDuration(scan: Scan, { text, span, beside }: Counted): Scan {
  if (!beside || !scan.last) {
    return { added: { low: scan.added.low + span.low, high: scan.added.high + span.high }, last: span, from_steps: [...scan.from_steps, text] };
  }
  const extra = { low: Math.max(0, span.low - scan.last.low), high: Math.max(0, span.high - scan.last.high) };
  if (!extra.high) return scan;
  return { added: { low: scan.added.low + extra.low, high: scan.added.high + extra.high },
    last: { low: Math.max(span.low, scan.last.low), high: Math.max(span.high, scan.last.high) }, from_steps: [...scan.from_steps, text] };
}

function longWaits(steps: readonly string[]): string[] {
  const found = steps.flatMap(step => [...step.matchAll(LONG_WAIT)].filter(match => {
    const index = match.index ?? 0, start = sentenceStart(step, index), sentence = step.slice(start, sentenceEnd(step, index));
    return WAITING.test(sentence) && !OPTIONAL.test(sentence) && !CHOICE.test(step.slice(start, index));
  }).map(match => match[0].toLowerCase().replace(/\s+/g, ' ')));
  return [...new Set(found)];
}

const roundUp = (minutes: number) => Math.ceil(minutes / ROUNDING) * ROUNDING;
/** « 45 min », « 1 h », « 1 h 05 ». */
function clock(minutes: number): string {
  if (minutes < 60) return `${formatNumber(minutes)} min`;
  const rest = minutes % 60;
  return `${formatNumber(Math.floor(minutes / 60))} h${rest ? ` ${String(rest).padStart(2, '0')}` : ''}`;
}

/**
 * The whole time of a recipe, when its steps last longer than its card or wait for a night: the card's preparation, then
 * the longer of its cooking and rest or of the durations its steps write. Null when the card already covers its steps.
 */
export function totalTimeFromSteps(card: CardTimes, steps: readonly string[]): TotalTime | null {
  const declared = cardMinutes(card);
  if (declared === null) return null;
  const scan = steps.flatMap(stepDurations).reduce<Scan>(withDuration, { added: { low: 0, high: 0 }, last: null, from_steps: [] });
  const notCounted = longWaits(steps);
  if (scan.added.high <= declared && !notCounted.length) return null;
  const prep = known(card.prep_time) ?? 0;
  const inner = (known(card.cook_time) ?? 0) + (known(card.rest_time) ?? 0);
  const low = roundUp(prep + Math.max(inner, scan.added.low));
  const high = roundUp(prep + Math.max(inner, scan.added.high));
  if (!high) return null;
  return { minutes: low, ...(high > low ? { max_minutes: high } : {}), text: high > low ? `${clock(low)} à ${clock(high)}` : clock(low),
    card_minutes: declared, from_steps: scan.from_steps, ...(notCounted.length ? { not_counted: notCounted } : {}) };
}
