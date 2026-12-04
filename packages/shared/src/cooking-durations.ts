/** V11-03 E5 — a duration written in a step: « 15 minutes », « 1 h 30 », « 20 à 25 minutes ». */
export interface CookingDuration {
  /** The words of the step, exactly: `step.slice(index, index + text.length) === text`. */
  text: string;
  index: number;
  minMinutes: number;
  /** The upper bound of a range only. */
  maxMinutes?: number;
}

const WORD_NUMBERS: Record<string, number> = {
  un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12,
  quinze: 15, vingt: 20, trente: 30, quarante: 40, cinquante: 50, soixante: 60,
};
interface Grammar { patterns: RegExp[]; oneDuration: RegExp; rangeParts: RegExp }
let grammar: Grammar | null = null;

/**
 * Built on the first step read, not when the module loads: built at load time, the expressions kept
 * this module in the app's first bundle, the cooking page being loaded on demand.
 */
function cookingGrammar(): Grammar {
  if (grammar) return grammar;
  const NUMBER = String.raw`(?:\d+(?:[.,]\d+)?|${Object.keys(WORD_NUMBERS).sort((a, b) => b.length - a.length).join('|')})`;
  const HOUR = String.raw`(?:heures?|h)`;
  const MINUTE = String.raw`(?:minutes?|min|mn)`;
  const SECOND = String.raw`(?:secondes?|sec|s)`;
  // No letter or digit around: « 5 haricots », « minutieusement » or « 1,5 » read from its middle are not durations.
  const START = String.raw`(?<![\p{L}\d.,])`;
  const END = String.raw`(?![\p{L}\d])`;
  // « 1 h », « 1 h 30 », « 1h30 », « 1 h 15 min », « 1 heure et demie », « 10 min », « 2 min 30 », « 30 secondes ».
  const DURATION = String.raw`${NUMBER}\s*(?:${HOUR}(?:\s*(?:et\s+)?demie|\s*\d{1,2}(?:\s*${MINUTE})?)?|${MINUTE}(?:\s*\d{1,2}(?:\s*${SECOND})?)?|${SECOND})${END}`;
  const SEPARATOR = String.raw`(?:\s*[-–—]\s*|\s+(?:à|a)\s+)`;
  grammar = {
    patterns: [
      new RegExp(String.raw`(?<!\p{L})entre\s+(?:${DURATION}|${NUMBER})\s+et\s+${DURATION}`, 'giu'),
      new RegExp(String.raw`${START}(?:${DURATION}|${NUMBER})${SEPARATOR}${DURATION}`, 'giu'),
      new RegExp(String.raw`(?<![\p{L}\d])(?:(?:trois|3)\s+quarts?\s+d['’]\s?heure|(?:(?:un|1)\s+)?quart\s+d['’]\s?heure|(?:(?:une|1)\s+)?demi[-\s]?heure)${END}`, 'giu'),
      new RegExp(String.raw`${START}${DURATION}`, 'giu'),
    ],
    oneDuration: new RegExp(String.raw`^(${NUMBER})\s*(?:(${HOUR})(?:\s*(?:et\s+)?(demie)|\s*(\d{1,2})(?:\s*${MINUTE})?)?|(${MINUTE})(?:\s*(\d{1,2})(?:\s*${SECOND})?)?|(${SECOND}))$`, 'iu'),
    rangeParts: new RegExp(String.raw`^(?:entre\s+)?(.+?)(?:\s+et\s+|${SEPARATOR})(.+)$`, 'iu'),
  };
  return grammar;
}

type Unit = 'hour' | 'minute' | 'second';
const UNIT_MINUTES: Record<Unit, number> = { hour: 60, minute: 1, second: 1 / 60 };

function numberValue(text: string): number {
  return WORD_NUMBERS[text.toLowerCase()] ?? Number(text.replace(',', '.'));
}

function oneDuration(text: string): { minutes: number; unit: Unit } | null {
  const match = cookingGrammar().oneDuration.exec(text.trim());
  if (!match) return null;
  const [, amount, hour, half, extraMinutes, minute, extraSeconds] = match;
  const value = numberValue(amount);
  if (hour) return { minutes: value * 60 + (half ? 30 : 0) + Number(extraMinutes ?? 0), unit: 'hour' };
  if (minute) return { minutes: value + Number(extraSeconds ?? 0) / 60, unit: 'minute' };
  return { minutes: value / 60, unit: 'second' };
}

function fixedDuration(text: string): number {
  const normalized = text.toLowerCase();
  if (normalized.includes('quarts') || /^(trois|3)\s/.test(normalized)) return 45;
  return normalized.includes('quart') ? 15 : 30;
}

function measure(text: string, pattern: number): Pick<CookingDuration, 'minMinutes' | 'maxMinutes'> | null {
  if (pattern === 2) return { minMinutes: fixedDuration(text) };
  if (pattern === 3) {
    const single = oneDuration(text);
    return single ? { minMinutes: single.minutes } : null;
  }
  const parts = cookingGrammar().rangeParts.exec(text);
  if (!parts) return null;
  const high = oneDuration(parts[2]);
  if (!high) return null;
  // A bare first number takes the unit of the second: « 20 à 25 minutes ».
  const low = oneDuration(parts[1])?.minutes ?? numberValue(parts[1].trim()) * UNIT_MINUTES[high.unit];
  if (!Number.isFinite(low)) return null;
  const [min, max] = low <= high.minutes ? [low, high.minutes] : [high.minutes, low];
  return min === max ? { minMinutes: min } : { minMinutes: min, maxMinutes: max };
}

/**
 * The durations a step gives, in their order: digits or French number words, hours, minutes and
 * seconds, ranges (« 20 à 25 minutes », « 20-25 min », « entre 20 et 25 minutes »), « une
 * demi-heure », « un quart d'heure ». A temperature, a weight or « quelques minutes » are no
 * duration. A clock time (« 12 h 30 ») is read as one: a known false positive.
 */
export function findCookingDurations(step: string): CookingDuration[] {
  const candidates: (CookingDuration & { pattern: number })[] = [];
  cookingGrammar().patterns.forEach((pattern, index) => {
    for (const match of step.matchAll(pattern)) {
      const value = measure(match[0], index);
      if (value && value.minMinutes > 0) candidates.push({ text: match[0], index: match.index ?? 0, pattern: index, ...value });
    }
  });
  candidates.sort((a, b) => a.index - b.index || b.text.length - a.text.length);
  const kept: CookingDuration[] = [];
  for (const { pattern: _pattern, ...candidate } of candidates) {
    const last = kept[kept.length - 1];
    if (!last || candidate.index >= last.index + last.text.length) kept.push(candidate);
  }
  return kept;
}

const CLAUSE_ENDS = /[.;:!?\n,()]/;

function clauseEnd(step: string, position: number): boolean {
  const char = step[position];
  if (!CLAUSE_ENDS.test(char)) return false;
  // « 1.5 h », « 1,5 heure »: a decimal separator ends nothing.
  return !((char === '.' || char === ',') && /\d/.test(step[position - 1] ?? '') && /\d/.test(step[position + 1] ?? ''));
}

/**
 * What the timer is for: the clause of the step around the duration (« Mijoter 5 minutes »),
 * capitalised. A clause longer than `max` keeps the words just before the duration's end, after an
 * ellipsis.
 */
export function cookingDurationLabel(step: string, duration: Pick<CookingDuration, 'index' | 'text'>, max = 60): string {
  const end = duration.index + duration.text.length;
  let start = duration.index, stop = end;
  while (start > 0 && !clauseEnd(step, start - 1)) start -= 1;
  while (stop < step.length && !clauseEnd(step, stop)) stop += 1;
  let label = step.slice(start, stop).replace(/\s+/g, ' ').trim();
  if (label.length > max) {
    const words = step.slice(start, end).replace(/\s+/g, ' ').trim().split(' ');
    let kept = '';
    for (let index = words.length - 1; index >= 0; index -= 1) {
      const next = kept ? `${words[index]} ${kept}` : words[index];
      if (next.length + 2 > max) break;
      kept = next;
    }
    label = `… ${kept}`;
  }
  return label.charAt(0).toUpperCase() + label.slice(1);
}
