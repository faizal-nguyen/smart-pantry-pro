import { DURATION_RULE } from './assistantVoice.js';

/**
 * A meal for today built on dry chickpeas or beans: they need hours of soaking, then a long cooking. The rule on the
 * announced time held one bench pass in two (« compte environ 1 h 45, trempage compris », then « au moins 8 h » of
 * soaking; iPhone 2026-12-11: a Japanese curry in 40 min with dry chickpeas). Such a reply is rewritten once.
 */
const SAME_DAY = /\b(?:ce soir|ce midi|aujourd hui|maintenant|tout de suite|tonight)\b/u;
const PULSE = '(?:pois chiches?|haricots?(?:\\s+(?:rouges?|blancs?|noirs?|tarbais|mungo|azuki))?|flageolets?|lingots?|cocos?)';
const DRY_PULSES = new RegExp(`\\b${PULSE}\\b`, 'u');
// The proposal itself: soaking or cooking them, or a quantity of them in its ingredients.
const STEP = /(?:^|[\d.)\-•*:]\s*|\bpuis\s+|\bet\s+)(?:fais|mets|laisse|lance|cuis|plonge|ajoute|rince|egoutte|verse|couvre|porte)\b/u;
const DRY_QUANTITY = new RegExp(`\\b\\d+\\s*(?:g|kg|grammes?)\\s+(?:de\\s+)?${PULSE}\\s+secs?\\b`, 'u');
// Dry said of them, or their soaking; not the verb « sèche » said of drained canned ones (bench semaine.01).
const DRY = new RegExp(`${PULSE}\\s+secs?\\b|\\b(?:sont|soient|sont-ils)\\s+secs\\b|\\btremp`, 'u');
// Another day, or a reason not to cook them now: not a proposal for today.
const DEFERRED = /\b(?:demain|la veille|plus tard|une autre fois|prochaine|pas pour ce soir|pas ce soir|ne seront pas prets?|en conserve|deja cuits?|cuits d avance|bocal)\b/u;

function plain(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[’']/g, ' ');
}

function sentences(text: string): string[] {
  return plain(text).split(/(?<=[.!?])\s+|\n+/u).map(sentence => sentence.trim()).filter(Boolean);
}

/** Whether the request is for a meal today, in its own words or in the requests of the thread just before. */
export function asksForToday(requests: readonly string[]): boolean {
  return requests.some(request => SAME_DAY.test(plain(request)));
}

/** Whether a reply proposes dry chickpeas or beans for a meal today. */
export function dryPulsesForToday(reply: string): boolean {
  return sentences(reply).some(sentence => DRY_PULSES.test(sentence) && !DEFERRED.test(sentence) &&
    (DRY_QUANTITY.test(sentence) || (STEP.test(sentence) && DRY.test(sentence))));
}

/** The rewrite asked: the rule on the announced time validated by the owner on 2026-12-11. */
export const DRY_PULSES_REWRITE_INSTRUCTION = `Réécris ta réponse en respectant cette règle : ${DURATION_RULE}`;
