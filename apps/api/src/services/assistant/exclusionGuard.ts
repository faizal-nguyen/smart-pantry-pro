/**
 * The profile's allergies and excluded ingredients never appear in an answer, not even as optional, « à part » or
 * for another guest (angles morts, 8 December 2026: a pad thaï kept the excluded peanuts « facultatives »). The app
 * cannot tell an allergy from a dislike among exclusions: both are strict. Avoided ingredients stay preferences.
 * Saying « sans X », or replacing X, is allowed.
 */
const normalize = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[’']/g, ' ');

/** Names of one ingredient: excluding any of them excludes them all. */
const SYNONYMS: ReadonlyArray<ReadonlyArray<string>> = [
  ['arachide', 'cacahuete', 'cacahouete', 'peanut'],
  ['crevette', 'gambas'],
];
/** A family excluded as such covers its members; a member excluded alone does not exclude its family. */
const FAMILIES: Readonly<Record<string, ReadonlyArray<string>>> = {
  'fruits a coque': ['noix', 'noisette', 'amande', 'cajou', 'pistache', 'noix de pecan', 'noix de macadamia'],
  crustace: ['crevette', 'gambas', 'homard', 'langoustine', 'crabe', 'ecrevisse'],
  gluten: ['ble', 'farine de ble', 'seigle', 'orge', 'epeautre'],
};

/** Names that contain an excluded word without being it: coconut milk is not milk, nutmeg is not a nut. */
const NOT_THE_SAME: Readonly<Record<string, ReadonlyArray<string>>> = {
  noi: ['de coco', 'de muscade'],
  lait: ['de coco', 'd amande', 'd avoine', 'de soja', 'de riz', 'vegetal'],
  beurre: ['de cacahuete', 'de cacahouete', 'd arachide', 'de cajou'],
  creme: ['de coco', 'de soja', 'd avoine'],
};
/** A mention that excludes or replaces the ingredient, in the same clause: « Sans attendre, ajoute les X » still uses X. */
const NEGATION_BEFORE = /(?:\bsans|\bpas de|\bpas d|\bni|\baucune?|\bzero|\bexclu\w*|\bretir\w*|\bremplac\w*|\bevit\w*|\ballergi\w*|\bau lieu d\w*|\ba la place d\w*|\bplutot que|\bpas les?|\bpas des|\bwithout|\bno|\bskip\w*|\bleave out|\binstead of|\bomit\w*|\bswap\w*)\b[^.;:,\n]{0,25}$/u;
const NEGATION_AFTER = /^[^.;,\n]{0,15}\b(?:exclu\w*|retir\w*|ecart\w*|interdit\w*|free)\b/u;
/** « La satay est à base de cacahuètes », « peut contenir des traces de noix »: a fact about a dish, not an ingredient to use. */
const INFORMS_BEFORE = /(?:\bcontien\w*|\bcontenir|\ba base d\w*|\bil y a|\bfaite?s? (?:avec|de|a)|\bse fai\w* (?:avec|a)|\brenferm\w*|\btraces? d\w*|\bcompos\w* d\w*|\bcontain\w*|\bmade (?:with|from)|\btraces? of)\b[^.;:\n]{0,25}$/u;
const CONTEXT_CHARS = 40;
/**
 * The same fact told further in its sentence: « la satay contient des cacahuètes, souvent sous forme de beurre de
 * cacahuète » (allergene.01: the second mention got the answer rewritten into « noix de cajou »). A cooking verb in
 * between makes it a use again.
 */
const INFORMS_IN_CLAUSE = /\b(?:contien\w*|contenir|a base d\w*|il y a|renferm\w*|traces? d\w*|compos\w* d\w*|contain\w*|made (?:with|from)|traces? of)\b/u;
const COOKING_USE = /\b(?:ajout\w*|parsem\w*|verse\w*|melang\w*|incorpor\w*|utilis\w*|mets|mettre|garni\w*|saupoudr\w*|fais|add|sprinkle|use|top)\b/u;
function informedInClause(value: string, index: number): boolean {
  const before = value.slice(0, index);
  const clause = before.slice(Math.max(...['.', '!', '?', ';', ':', '\n'].map(mark => before.lastIndexOf(mark))) + 1);
  const fact = INFORMS_IN_CLAUSE.exec(clause);
  return !!fact && !COOKING_USE.test(clause.slice(fact.index));
}

/** Whether the words around a match only rule it out (« sans X », « remplace X par… », « X exclus »). */
export function negatedAt(text: string, index: number, length: number): boolean {
  const before = normalize(text.slice(Math.max(0, index - CONTEXT_CHARS), index));
  const after = normalize(text.slice(index + length, index + length + CONTEXT_CHARS));
  return NEGATION_BEFORE.test(before) || NEGATION_AFTER.test(after);
}

const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const stem = (value: string) => value.replace(/(?:s|x)$/u, '');

/** The allergies and excluded ingredients of a confirmed profile, deduplicated. */
export function strictExclusionTerms(settings: { allergies?: unknown; excludedIngredients?: unknown } | null | undefined): string[] {
  const terms = [settings?.allergies, settings?.excludedIngredients].flatMap(list => Array.isArray(list) ? list : [])
    .filter((term): term is string => typeof term === 'string' && term.trim().length > 1).map(term => term.trim());
  return [...new Set(terms)];
}

function variants(term: string): string[] {
  const base = stem(normalize(term).trim());
  const synonyms = SYNONYMS.find(names => names.some(name => stem(name) === base)) ?? [];
  const family = Object.entries(FAMILIES).find(([name]) => stem(name) === base)?.[1] ?? [];
  return [...new Set([base, ...synonyms, ...family].map(stem))];
}

/**
 * The excluded terms a reply names as something to use. A term the person asked about (`asked`: « la satay, il y a
 * des cacahuètes ? ») may be named as a fact about a dish (« elle est à base de cacahuètes »): erasing that fact would
 * remove the warning they asked for (blind spots 2026-12-08, allergene.01).
 */
export function excludedMentions(text: string, terms: string[], options: { asked?: readonly string[] } = {}): string[] {
  const value = normalize(text);
  return terms.filter(term => variants(term).some(variant => {
    const informs = options.asked?.includes(term) ?? false;
    const exceptions = (NOT_THE_SAME[variant] ?? []).map(name => ` ${escape(name)}`).join('|');
    const pattern = new RegExp(`(?<![\\p{L}])${escape(variant)}(?:s|x)?(?![\\p{L}])${exceptions ? `(?!${exceptions})` : ''}`, 'gu');
    for (const match of value.matchAll(pattern)) {
      const index = match.index ?? 0;
      if (negatedAt(value, index, match[0].length)) continue;
      if (informs && (INFORMS_BEFORE.test(value.slice(Math.max(0, index - CONTEXT_CHARS), index)) || informedInClause(value, index))) continue;
      return true;
    }
    return false;
  }));
}

/** Asked once of the writer when a reply named an excluded ingredient. */
export function exclusionRewriteInstruction(terms: string[]): string {
  return `Réécris cette réponse sans ${terms.join(', ')} : ces ingrédients sont exclus du profil. Retire-les partout, y compris en facultatif, `
    + 'à part, en garniture ou pour un autre convive, et remplace-les par un ingrédient qui joue le même rôle quand il en faut un. Tu peux écrire '
    + '« sans … » une fois. Garde tout le reste, le ton et la mise en forme. Réponds seulement par la réponse réécrite.';
}

/** Shown when the rewrite still names an excluded ingredient, or failed. */
export function exclusionFallback(terms: string[]): string {
  return `Je n’ai pas réussi à préparer cette réponse sans ${terms.join(', ')}, exclus de ton profil. Redemande-moi, je les écarterai.`;
}
