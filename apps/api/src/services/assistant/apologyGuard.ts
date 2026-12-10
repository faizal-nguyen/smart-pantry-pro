/**
 * A reply that only owns a mistake and brings nothing (iPhone 2026-12-10): « Tu manques d'intelligence… » got
 * « Tu as raison… J'aurais dû… », and « T'es chef non ? » got « c'était une erreur de ma part ». No figure, no gesture,
 * no proposal, no question. Such a reply is rewritten once, with the instruction validated by the owner (2026-12-10).
 */

const OWNING = /\b(?:tu as (?:bien )?raison|t as raison|vous avez raison|j aurais du|j aurais pu|je n aurais pas du|c etait une erreur|c est une erreur|erreur de ma part|mon erreur|je (?:m en )?excuse|excuse[- ]moi|desolee?|pardon|mea culpa|je reconnais|c est mon role)\b/u;
/** An instruction to the cook, at the start of a sentence or a clause: « Lance le riz », « …, puis sers ». */
const GESTURE = /(?:^|[.!:;\n]\s*|\bpuis\s+|\bet\s+)(?:lance|fais|mets|ajoute|vise|chauffe|prechauffe|coupe|verse|laisse|sers|prends|cuis|enfourne|retourne|melange|garde|sors|pose|egoutte|rince|commence|prepare|essaie|utilise|remplace|marine|emince|hache|fris|saisis|verifie|pese|arrose|couvre|reduis|baisse|seche|frotte|rape|presse)\b/mu;
const LIST_LINE = /^\s*(?:[-*•]|\d+[.)])\s/mu;
/** Past this length a reply holds more than an apology. */
const MAX_APOLOGY_CHARS = 700;

function plain(text: string): string {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/['’]/g, ' ');
}

/** The reply owns a mistake and gives nothing else: no figure, no list, no question, no instruction. */
export function apologyOnly(reply: string): boolean {
  const text = plain(reply).trim();
  if (!text || text.length > MAX_APOLOGY_CHARS || !OWNING.test(text)) return false;
  return !/\d/u.test(text) && !text.includes('?') && !LIST_LINE.test(reply) && !GESTURE.test(text);
}

/** The rewrite instruction validated by the owner on 2026-12-10. */
export const APOLOGY_REWRITE_INSTRUCTION =
  'Ta réponse ne fait que reconnaître une erreur, sans rien apporter. Réécris-la : une phrase au plus pour reconnaître ce qui était faux, '
  + 'puis la réponse corrigée et complète (le repas avec ce qui l’accompagne, les quantités et l’ordre des gestes, ou le protocole entier avec ses chiffres).';
