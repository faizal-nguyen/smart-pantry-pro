import { formatDate } from '@smart/shared';

/**
 * « Hier j'ai suivi tes recommandations… tu t'en souviens ? » (iPhone, 2026-12-10). Each conversation keeps its own
 * history: the model did not search the earlier ones and answered « je m'en souviens » with the advice it had given a
 * minute before, not the one it gave the day before for those pilons. When a message refers to what the assistant said
 * in an earlier exchange, the server searches the retained conversations itself (owner decision, 2026-12-10) and gives
 * the model what it found, or that it found nothing.
 */

/** « tu t'en souviens ? », « rappelle-toi »: the person asks the assistant to remember. */
const MEMORY_QUESTION = /\b(?:tu t en souviens|tu te souviens|te souviens|souviens[ -]toi|tu te rappelles|tu t en rappelles|rappelle[ -]toi)\b/u;
/** An earlier day or time, never « ce soir » or « tout à l'heure »: those may be this conversation. */
const EARLIER = /\b(?:hier|avant[ -]hier|l autre (?:jour|soir|fois)|la derniere fois|la fois derniere|la semaine derniere|le week[ -]end dernier)\b/u;
/** What the assistant said or gave: « tu m'avais conseillé », « j'ai suivi tes recommandations », « ta recette ». */
const ASSISTANT_SAID = new RegExp([
  '\\btu (?:m |m as |m avais |avais |as )?(?:dit|conseille|recommande|propose|donne|explique|parle)\\b',
  '\\b(?:suivi|applique|teste|essaye|essaie|refait|fait comme)\\b[^.?!]{0,25}\\b(?:tes|ton|ta)\\b',
  '\\b(?:tes|ton|ta) (?:conseils?|recommandations?|recette|methode)\\b',
].join('|'), 'u');

/** Words of the message that say how it went or that it was said, never what it was about. */
const NOT_TOPIC = new Set([
  'hier', 'avant', 'autre', 'jour', 'soir', 'fois', 'derniere', 'dernier', 'semaine', 'week', 'souviens', 'souvenir', 'rappelles',
  'rappelle', 'suivi', 'applique', 'teste', 'essaye', 'essaie', 'refait', 'comme', 'conseil', 'conseils', 'conseille', 'recommandation',
  'recommandations', 'recommande', 'propose', 'donne', 'explique', 'parle', 'recette', 'recettes', 'methode', 'trouve', 'trouvee',
  'trouves', 'trouvees', 'etait', 'etaient', 'sais', 'savais', 'pense', 'crois', 'avais', 'avait', 'vraiment', 'quand', 'mais', 'pour',
  'avec', 'dans', 'sans', 'plus', 'moins', 'tres', 'trop', 'bien', 'juste', 'encore', 'alors', 'donc', 'aussi', 'tout', 'toute', 'tous',
  'cette', 'celle', 'celui', 'ceux', 'sont', 'etre', 'avoir', 'fait', 'faire', 'chef', 'besoin', 'voulais', 'voudrais', 'merci', 'cuisine',
  'cuisiner', 'cuisson', 'cuit', 'cuite', 'cuits', 'cuites', 'mange', 'manger', 'plat', 'repas', 'seche', 'seches', 'fade', 'brule',
  'brulee', 'moelleux', 'juteux', 'juicy', 'croustillant', 'rate', 'ratee', 'molle', 'sorti', 'sortie', 'reste', 'restee', 'devenu',
  'devenue', 'quoi', 'comment', 'pourquoi', 'combien', 'quel', 'quelle', 'quels', 'quelles', 'votre', 'notre', 'leur', 'leurs',
]);
const MIN_TOPIC_LENGTH = 4;
const MAX_QUERIES = 3;
/** Found messages given to the model, each cut to the handler's 400 characters. */
const MAX_FOUND = 6;

function plain(text: string): string {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/['’]/g, ' ');
}

/** The message refers to what the assistant said in an earlier exchange. */
export function pastExchangeAsked(transcript: string): boolean {
  const text = plain(transcript);
  return MEMORY_QUESTION.test(text) || (EARLIER.test(text) && ASSISTANT_SAID.test(text));
}

/** The topic words to search for, singular so « pilon » also finds « pilons »: « poulet », « pilon ». */
export function pastExchangeQueries(transcript: string): string[] {
  const words: string[] = plain(transcript).match(/[a-z]+/g) ?? [];
  const topics = words.filter(word => word.length >= MIN_TOPIC_LENGTH && !NOT_TOPIC.has(word))
    .map(word => word.length > MIN_TOPIC_LENGTH && /[sx]$/.test(word) ? word.slice(0, -1) : word);
  return [...new Set(topics)].slice(0, MAX_QUERIES);
}

export interface PastMatch {
  conversation_id: string;
  message_id: string;
  role: string;
  snippet: string;
  created_at?: string;
}
export type PastSearch = (query: string) => Promise<{ matches: PastMatch[]; historyKept: boolean }>;
export interface PastExchanges {
  queries: string[];
  historyKept: boolean;
  found: PastMatch[];
}

/**
 * Searches every query, keeps the messages of other conversations (this one is already in view), those that match
 * the most queries first, then the latest, and returns them oldest first.
 */
export async function findPastExchanges(transcript: string, conversationId: string | undefined, search: PastSearch): Promise<PastExchanges | null> {
  const queries = pastExchangeQueries(transcript);
  if (!queries.length) return null;
  const hits = new Map<string, { match: PastMatch; score: number }>();
  let historyKept = true;
  for (const query of queries) {
    const result = await search(query);
    historyKept &&= result.historyKept;
    for (const match of result.matches) {
      if (match.conversation_id === conversationId) continue;
      const hit = hits.get(match.message_id);
      hits.set(match.message_id, { match, score: (hit?.score ?? 0) + 1 });
    }
  }
  const byTime = (a: PastMatch, b: PastMatch) => (a.created_at ?? '').localeCompare(b.created_at ?? '');
  const found = [...hits.values()].sort((a, b) => b.score - a.score || byTime(b.match, a.match))
    .slice(0, MAX_FOUND).map(hit => hit.match).sort(byTime);
  return { queries, historyKept, found };
}

const WHO: Record<string, string> = { user: 'la personne', assistant: 'toi', summary: 'résumé' };
/** « mercredi 9 décembre »: the day in Paris, so the model can tell « hier » from last week. */
function dayOf(createdAt: string | undefined): string {
  return (createdAt && formatDate(createdAt, 'weekdayDayMonth')) || 'date inconnue';
}

/** The block added to the agent prompt: what the search found, or why there is nothing to show. */
export function pastExchangesContext(past: PastExchanges): string {
  const searched = past.queries.map(query => `« ${query} »`).join(', ');
  if (!past.historyKept) {
    return 'ÉCHANGES PASSÉS\nLa personne parle d’un échange passé, mais l’historique de ses conversations n’est pas conservé : tu ne vois pas ce qui s’est dit avant cette conversation.';
  }
  if (!past.found.length) {
    return `ÉCHANGES PASSÉS\nLa personne parle d’un échange passé. Le serveur a cherché ${searched} dans vos autres conversations et n’a rien trouvé.`;
  }
  const lines = past.found.map(match => `- ${dayOf(match.created_at)}, ${WHO[match.role] ?? match.role} : « ${match.snippet.replace(/\s+/g, ' ').trim()} »`);
  return `ÉCHANGES PASSÉS\nLa personne parle d’un échange passé. Le serveur a cherché ${searched} dans vos autres conversations et a trouvé (extraits, du plus ancien au plus récent) :\n${lines.join('\n')}`;
}
