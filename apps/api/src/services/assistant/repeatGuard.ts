/**
 * A reply that says again what the previous one said (decision of the owner, 2026-12-09). The prompt
 * forbids it, and the measured answers still repeated « protéines et calcium » or « nature pour éviter
 * le sucre » from one turn to the next (iPhone, kéfir et lait ribot), with Luna and with Sol. This finds
 * the repeated sentences; the agent then asks for one rewrite, and keeps the reply if it fails.
 */

/** A sentence counts when it carries this many content words; shorter ones (« Oui, le kéfir. ») never do. */
const MIN_COUNTED_WORDS = 4;
/** Words a repeated sentence shares with the previous reply, and the share of its own words they make. */
const MIN_SHARED_WORDS = 5;
const MIN_SHARED_RATIO = 0.6;
/** The share of a reply's counted sentences that must repeat before it is rewritten. */
const REPEATED_SHARE = 0.3;
/**
 * A point that says again this many figures of the previous reply, and none new, is enough to rewrite it (owner decision,
 * 2026-12-10): « pars sur 180 °C, vérifie dès 16 min et retire-les à 74 °C » made 20 % of the answer to « T'es chef… ».
 */
const MIN_REPEATED_FIGURES = 2;
/** French words are compared by their first letters, so « sucres » meets « sucré » and « varient » meets « varie ». */
const STEM_LENGTH = 5;
const MIN_WORD_LENGTH = 4;
const MAX_QUOTED_POINTS = 3;
const MAX_QUOTED_CHARS = 160;

const STOPWORDS = new Set([
  'dans', 'pour', 'avec', 'sans', 'mais', 'plus', 'moins', 'tres', 'bien', 'elle', 'elles', 'leur', 'leurs', 'cette', 'cela', 'ceci',
  'comme', 'tout', 'tous', 'toute', 'toutes', 'aussi', 'donc', 'alors', 'ainsi', 'quand', 'peut', 'peux', 'sont', 'etre', 'avoir',
  'fait', 'faire', 'votre', 'notre', 'nous', 'vous', 'entre', 'encore', 'deja', 'selon', 'partie', 'chose', 'quelque', 'celui', 'celle',
  'ceux', 'avant', 'apres', 'sous', 'chez', 'vers', 'depuis', 'pendant', 'surtout', 'souvent', 'parfois', 'meme', 'autre', 'autres',
]);

/** « redis-moi », « c'est quoi déjà ? »: the person asks to hear it again. */
const REPEAT_ASKED = /\b(?:redire|redis|redit|repete|repeter|rappelle|rappeler|resume|resumer|encore une fois|c est quoi deja|deja \?)/u;
// « T'es sûre ? Ou tu inventes ? »: the answer holds what is established, so it says part of it again (2026-12-09).
const DOUBT_ASKED = /\b(?:t es sure?|tu es sure?|es[- ]tu sure?|t en es sure?|tu en es sure?|tu es certaine?|t es certaine?|tu inventes?|tu te trompes?|c est vrai \?|vraiment \?|ta source|tes sources|quelle source|d ou tu sors)/u;

function plain(text: string): string {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/['’]/g, ' ');
}

function sentences(text: string): string[] {
  return text.replace(/\*\*/g, '').split(/(?<=[.!?…])\s+|\n+/u)
    .map(sentence => sentence.replace(/^\s*(?:[-•]|\d+\.)\s*/u, '').trim()).filter(Boolean);
}

function stems(sentence: string): Set<string> {
  const words: string[] = plain(sentence).match(/[a-z]+/g) ?? [];
  return new Set(words.filter(word => word.length >= MIN_WORD_LENGTH && !STOPWORDS.has(word)).map(word => word.slice(0, STEM_LENGTH)));
}

function numbers(text: string): Set<string> {
  return new Set(text.match(/\d+(?:[.,]\d+)?/g) ?? []);
}

/**
 * The words and the figures of a sentence. A figure said again (« 180 °C », « 16 min », « 74 °C ») is a point said again:
 * comparing words only, « pars sur 180 °C, vérifie dès 16 min et retire-les à 74 °C » shared too few of them (2026-12-10).
 */
function tokens(sentence: string): Set<string> {
  return new Set([...stems(sentence), ...[...numbers(sentence)].map(value => `#${value}`)]);
}

/** A recipe given again for six, or with a swap, keeps its steps: its ingredient lines or numbered steps mark it. */
const RECIPE_LINE = /^\s*(?:[-•]\s*\d|\d+\.\s)/gmu;
const MIN_RECIPE_LINES = 2;
export function looksLikeRecipe(reply: string): boolean {
  return (reply.match(RECIPE_LINE) ?? []).length >= MIN_RECIPE_LINES;
}

export function repetitionAsked(transcript: string): boolean {
  return REPEAT_ASKED.test(plain(transcript));
}

/** The person doubts what was just said: the answer may say again what it holds. */
export function doubtAsked(transcript: string): boolean {
  return DOUBT_ASKED.test(plain(transcript));
}

/**
 * The sentences of `reply` that say again what `previous` said, when they make enough of the reply
 * to call it a repeat; otherwise none. A sentence with a number the previous reply lacked is an
 * update (« finalement on sera trois »), never a repeat. Nor is a sentence that takes up the words of
 * the person's question: it answers it (« et si je n'ai pas de lait de coco ? » → « remplace le lait
 * de coco par 400 ml de lait, avec les lentilles et les tomates »).
 */
export function repeatedSentences(reply: string, previous: string, question = ''): string[] {
  if (!reply.trim() || !previous.trim()) return [];
  const before = new Set(sentences(previous).flatMap(sentence => [...tokens(sentence)]));
  const beforeNumbers = numbers(previous);
  const asked = stems(question);
  const counted = sentences(reply).filter(sentence => tokens(sentence).size >= MIN_COUNTED_WORDS);
  const said = (clause: string): boolean => {
    if (tokens(clause).size < MIN_COUNTED_WORDS) return false;
    if ([...numbers(clause)].some(value => !beforeNumbers.has(value))) return false;
    if ([...stems(clause)].some(stem => asked.has(stem))) return false;
    const own = tokens(clause);
    const shared = [...own].filter(stem => before.has(stem)).length;
    return shared >= MIN_SHARED_WORDS && shared / own.size >= MIN_SHARED_RATIO;
  };
  // « …, retire-les quand le cœur atteint 74 °C ; laisse-les reposer 5 min » holds two points: the sentence repeats when
  // one of them does, and the new « 5 min » of the other no longer hides it (2026-12-10). The share still counts sentences.
  const repeated = counted.flatMap(sentence => sentence.split(/(?<=;)\s+/u).filter(said).slice(0, 1));
  const figures = repeated.some(point => [...numbers(point)].filter(value => beforeNumbers.has(value)).length >= MIN_REPEATED_FIGURES);
  return counted.length && (figures || repeated.length / counted.length >= REPEATED_SHARE) ? repeated : [];
}

/** The rewrite instruction validated by the owner on 2026-12-09, with the repeated points quoted. */
export function repetitionRewriteInstruction(points: readonly string[]): string {
  const quoted = points.slice(0, MAX_QUOTED_POINTS).map(point => point.length > MAX_QUOTED_CHARS ? point.slice(0, MAX_QUOTED_CHARS).trimEnd() + '…' : point);
  return `Ta réponse redit des points de ta réponse précédente : « ${quoted.join(' », « ')} ». `
    + 'Réécris-la en gardant seulement ce qui est nouveau pour la personne : une précision, un repère, un geste ou une suite. '
    + 'Si tu n’as rien de neuf, réponds en une phrase et propose une piste.';
}

/**
 * The previous reply whole: from this session's turns first, else from the saved exchanges, where
 * a reply runs over several lines and the current message may already follow it.
 */
export function previousReplyText(sessionTurns: ReadonlyArray<{ role: string; content?: unknown }>, recentMessagesText: string): string {
  const session = [...sessionTurns].reverse().find(turn => turn.role === 'assistant')?.content;
  if (typeof session === 'string') return session;
  const lines = recentMessagesText.split('\n');
  const start = lines.map(line => line.startsWith('assistant: ')).lastIndexOf(true);
  if (start < 0) return '';
  const end = lines.findIndex((line, index) => index > start && line.startsWith('user: '));
  return lines.slice(start, end < 0 ? undefined : end).join('\n').slice('assistant: '.length);
}
