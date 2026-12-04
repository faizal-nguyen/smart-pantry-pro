import { ingredientNameTokens } from './quantities.js';

// Words that measure a part of an ingredient: « gousses d'ail » is the garlic (tokens, plural removed).
const PORTION_WORDS = new Set(['gousse', 'cuisse', 'filet', 'blanc', 'escalope', 'tranche', 'feuille', 'brin', 'branche', 'botte',
  'bouquet', 'pincee', 'zeste', 'morceau', 'boite', 'sachet', 'pot', 'cube', 'tige', 'tete', 'noisette', 'noi']);
const PORTION_LINKS = new Set(['de', 'd', 'du', 'des']);
const ARTICLES = new Set(['l', 'la', 'le', 'les']);
// Adjectives written before the noun: « gros sel » is salt, and « à gros bouillons » no ingredient.
const LEADING_ADJECTIVES = new Set(['gro', 'grosse', 'petit', 'petite', 'fin', 'fine', 'jeune', 'demi', 'grand', 'grande']);
// After the head noun, these words name another product: « lait de coco » is not « lait ».
const COMPLEMENT_WORDS = new Set(['de', 'd', 'du', 'des', 'a', 'au', 'aux', 'en', 'l', 'la', 'le', 'les']);
// Heads that name a preparation, not the ingredient: « la pâte » of a step is rarely « pâte feuilletée ».
const PREPARATION_HEADS = new Set(['pate', 'sauce', 'jus', 'eau', 'melange', 'creme', 'bouillon', 'fond', 'farce', 'marinade',
  'garniture', 'appareil', 'sirop', 'puree', 'coulis']);
// « mais » (but) and « maïs » share their tokens: the ingredient is confirmed on its accented spelling.
const HOMOGRAPHS: Record<string, RegExp> = { mai: /maïs/i };

interface Alias { tokens: string[]; group: string; derived: boolean }

function withoutLeadingAdjective(tokens: string[]): string[] {
  return tokens.length > 1 && LEADING_ADJECTIVES.has(tokens[0]) ? tokens.slice(1) : tokens;
}

/** The other ways a step names an ingredient: after a portion word, by its head noun. */
function derivedAliases(full: string[]): string[][] {
  const base = withoutLeadingAdjective(full), aliases: string[][] = [];
  if (base !== full) aliases.push(base);
  let noun = base;
  if (base.length > 2 && PORTION_WORDS.has(base[0]) && PORTION_LINKS.has(base[1])) {
    noun = base.slice(2);
    if (noun.length > 1 && ARTICLES.has(noun[0])) noun = noun.slice(1);
    aliases.push(noun);
  }
  const [head, next] = noun;
  if (noun.length > 1 && !COMPLEMENT_WORDS.has(next) && head.length >= 4 && !PREPARATION_HEADS.has(head) && !PORTION_WORDS.has(head)) aliases.push([head]);
  return aliases;
}

function containsRun(tokens: string[], run: string[]): boolean {
  for (let start = 0; start + run.length <= tokens.length; start++) if (run.every((token, offset) => tokens[start + offset] === token)) return true;
  return false;
}

/**
 * V11-03 E5 — the indexes of the ingredients a step names, in the order of the step; every
 * ingredient listed under the same name comes with it. Words are compared exactly, accents, case,
 * ligatures and plurals aside (`ingredientNameTokens`): « saler » is not « sel ». A name is also
 * found after a portion word (« gousses d'ail » → « ail ») and by the head noun of a noun and its
 * adjective (« huile végétale » → « huile »), unless another ingredient holds that word. The longest
 * name wins. A step that names none gives nothing rather than a wrong list.
 */
export function ingredientsInStep(step: string, ingredientNames: readonly string[]): number[] {
  const words = ingredientNameTokens(step);
  if (!words.length) return [];
  const fulls = ingredientNames.map(name => ingredientNameTokens(name));
  const groups = new Map<string, number[]>();
  fulls.forEach((tokens, index) => {
    if (!tokens.length) return;
    const key = tokens.join(' ');
    groups.set(key, [...(groups.get(key) ?? []), index]);
  });
  const aliases: Alias[] = [];
  for (const key of groups.keys()) {
    const full = key.split(' ');
    aliases.push({ tokens: full, group: key, derived: false });
    for (const tokens of derivedAliases(full)) aliases.push({ tokens, group: key, derived: true });
  }
  // A derived name is dropped when another ingredient holds it: « huile » beside « huile de sésame ».
  const usable = aliases.filter(alias => !alias.derived || ![...groups.keys()].some(other => other !== alias.group
    && (containsRun(other.split(' '), alias.tokens) || aliases.some(item => item.group === other && item.tokens.join(' ') === alias.tokens.join(' ')))))
    .filter(alias => alias.tokens.length > 1 || !HOMOGRAPHS[alias.tokens[0]] || HOMOGRAPHS[alias.tokens[0]].test(step))
    .sort((a, b) => b.tokens.length - a.tokens.length);
  const found: string[] = [];
  for (let position = 0; position < words.length;) {
    const match = usable.find(alias => alias.tokens.every((token, offset) => words[position + offset] === token));
    if (!match) { position += 1; continue; }
    if (!found.includes(match.group)) found.push(match.group);
    position += match.tokens.length;
  }
  return found.flatMap(group => groups.get(group) ?? []);
}
