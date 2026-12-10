/**
 * Advice and know-how questions (« kéfir ou lait ribot ? », « pourquoi ma béchamel fait des grumeaux ? »)
 * are written by the advice role, the stronger model (owner decision, 2026-12-09: Luna answered without
 * a real criterion; Sol said « Garde le yaourt nature : plus épais, il fait mieux adhérer les épices »).
 * Meals, recipes from the stock, menus, lists and every order stay on the everyday dialogue model.
 */

/** A choice between two things, asked as a question: « huile ou beurre ? ». */
const TWO_OPTIONS = /\b[a-z]+(?:\s+[a-z]+){0,4}\s+ou\s+[a-z]+(?:\s+[a-z]+){0,4}\s*\?/u;
const KNOW_HOW = new RegExp([
  '\\bpourquoi\\b',
  // « Comment je fais mon dahl ? » asks for a recipe, not a know-how: « faire » is left out.
  '\\bcomment (?:on |je |tu |faire |bien )?(?:reussi[rt]?|cuire|cui[st]|saisi[rt]?|garde[rs]?|conserve[rs]?|choisi[rt]?|eviter|rattrape[rs]?|epaissi[rt]?|attendri[rt]?|eplucher|couper)',
  '\\b(?:difference entre|vaut[ -]il mieux|vaut mieux|bienfaits?|sante|nutritif|nutrition|proteines?|vitamines?|astuces?|conseils?)\\b',
  '\\bc est (?:bien|bon|mieux|sain|grave|normal)\\b',
  '\\best[ -]ce (?:bien|bon|grave|normal|sain)\\b',
  '\\bcombien de (?:temps|minutes)\\b.*\\b(?:garde|conserve|cuire|cuisson|repos|mariner|cuit)',
  // « combien de minutes et quelle température au Ninja ? » (iPhone, 2026-12-09)
  '\\b(?:quelle|a quelle) temperatures?\\b',
  // « Combien de temps au Ninja ? » with a photo of the dish went to the everyday model (iPhone, 2026-12-10).
  '\\bcombien de (?:temps|minutes)\\b.*\\b(?:ninja|air ?fryer|airfryer|friteuse|four|cocotte|poele|plancha|barbecue|bbq|micro[ -]?ondes|autocuiseur|cookeo|vapeur)\\b',
].join('|'), 'u');
/**
 * A dish that went wrong: « je l'ai trouvé un peu sec et pas juicy » (iPhone, 2026-12-10). The cook needs a diagnosis,
 * so it goes to the advice role even when it says « j'ai cuisiné », unless it also orders something.
 */
const FAILED_DISH = new RegExp([
  '\\b(?:trouve|trouvee?s?|etait|etaient|est|sont|reste|restee?s?|devenue?s?|sortie?s?)\\b[^.?!]{0,30}\\b(?:secs?|seche?s?|durs?|dure?s?|caoutchouteu(?:x|se)|brulee?s?|trop cuite?s?|pas assez cuite?s?|pas cuite?s?|fades?|pas juicy|pas juteu(?:x|se)|pas moelleu(?:x|se)|pas croustillante?s?|molle?s?|mous|detrempee?s?|pateu(?:x|se)|grumeleu(?:x|se)|ratee?s?)\\b',
  '\\bj ai (?:un peu |completement |encore )?rate\\b',
].join('|'), 'u');
/** A cooking gesture asked as a question: « je le fais mariner d'abord dans le lait ribot ? ». */
const GESTURE_QUESTION = /\b(?:mariner|marinade|saisir|blanchir|dorer|reposer|decongeler|congeler|saler|braiser|mijoter|frire|emulsionner|fouetter|petrir|attendrir)\b[^?]*\?/u;
/** Orders, meals and menus: the everyday model and its tools handle them. */
const ORDER = /\b(?:ajoute|rajoute|retire|enleve|supprime|mets|planifie|enregistre|achete|range|retiens|oublie)\b/u;
const NOT_ADVICE = new RegExp([
  ORDER.source,
  '\\bj ai (?:cuisine|mange|achete|jete|utilise|fini)\\b',
  // « Au petit-déjeuner » is a moment of the day, not a meal to plan.
  '\\b(?:au menu|liste|courses|stock|placard|recettes?|idees?|plats?|repas|manger|mange|diner|(?<!petit[ -])dejeuner|ce soir|demain|cette semaine|calories?)\\b',
  '^(?:non|oui|ok)\\b',
].join('|'), 'u');
/** A follow-up stays advice when it is short: a long message is a new request. */
const MAX_FOLLOW_UP_CHARS = 120;

function plain(text: string): string {
  // A « 📷 » line describes a joined photo (a dish, groceries): its words are not the question (2026-12-09).
  const question = text.split('\n').filter(line => !line.trim().startsWith('📷')).join('\n');
  // « où » is not « ou »: « dis-moi où je range le beurre ? » offers no choice.
  return question.replace(/\bo[ùÙ]/gu, 'lieu').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/['’]/g, ' ').trim();
}

export function isAdviceQuestion(transcript: string): boolean {
  const text = plain(transcript);
  if (!text) return false;
  if (FAILED_DISH.test(text)) return !ORDER.test(text);
  if (NOT_ADVICE.test(text)) return false;
  return TWO_OPTIONS.test(text) || KNOW_HOW.test(text) || GESTURE_QUESTION.test(text);
}

/** This message, or a short follow-up of an advice question (« parce qu'en général je mettais du yaourt nature »). */
export function adviceTurn(transcript: string, previousQuestion: string): boolean {
  if (isAdviceQuestion(transcript)) return true;
  const text = plain(transcript);
  return !!text && text.length <= MAX_FOLLOW_UP_CHARS && !NOT_ADVICE.test(text) && isAdviceQuestion(previousQuestion);
}
