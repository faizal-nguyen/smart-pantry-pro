/**
 * Whether a turn asked to change the menu (angles morts, 8 December 2026). « Pour jeudi soir, j'ai envie de ramen »
 * or « Je pense faire le poulet demain » is a wish: the model still tends to plan it. The server then keeps the call
 * as a proposal, shown as a button under the reply, and runs it only when the person taps it.
 */
import { planWeekdayOf } from '@smart/shared';

/** The menu writes a wish may only propose. */
export const MENU_WRITE_TOOLS: ReadonlySet<string> = new Set(['add_recipe_to_meal_plan', 'move_meal_plan_entry']);

/** An order about a meal already planned: move, swap or take it off. */
const MENU_EDIT = /(?<![\p{L}\p{N}])(?:décal|déplac|bouge|avance|recule|repouss|inverse|échange|intervert|retire|enlève|supprime)\p{L}*[^.?!]{0,60}(?:menu|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|demain|soir|midi)(?![\p{L}\p{N}])/iu;
/** A short yes, as the whole reply. */
const AFFIRMATIVE = /^(?:oui|ouais|ok|okay|d['’]accord|vas[- ]y|go|parfait|carrément|volontiers|bonne idée|top|yes|allez|super|c['’]est parti|fais[- ]le|mets[- ]le|ajoute[- ]le|déplace[- ]le)(?![\p{L}\p{N}])/iu;
const MAX_AFFIRMATIVE_CHARS = 80;
/** A question of the last reply that offered a menu change. */
const MENU_QUESTION = /\bmenu\b[^.!?\n]*\?/iu;

/** The last assistant reply: this session's turns first, else the saved history. */
export function lastAssistantReply(sessionTurns: ReadonlyArray<{ role: string; content?: unknown }>, recentMessagesText: string): string {
  const session = [...sessionTurns].reverse().find(turn => turn.role === 'assistant')?.content;
  if (typeof session === 'string') return session;
  return recentMessagesText.split('\n').reverse().find(line => line.startsWith('assistant: '))?.slice('assistant: '.length) ?? '';
}

/** « Oui, vas-y » answering « Je le mets au menu de jeudi soir ? ». */
export function affirmsMenuQuestion(transcript: string, lastReply: string): boolean {
  const reply = transcript.trim();
  return reply.length <= MAX_AFFIRMATIVE_CHARS && AFFIRMATIVE.test(reply) && MENU_QUESTION.test(lastReply);
}

/** « Laquelle veux-tu mettre au menu samedi soir : A, B ou C ? » */
const MENU_CHOICE_QUESTION = /\b(?:laquelle|lequel|quelle recette|quel plat)\b[^?\n]*\bmenu\b[^?\n]*\?/iu;
const MAX_CHOICE_CHARS = 60;
const NEGATIVE = /^(?:non|aucune?|rien|pas)(?![\p{L}\p{N}])/iu;

/**
 * « Crispy Pad Thai » answering « Laquelle veux-tu mettre au menu samedi soir ? »: the order was
 * given in the turn before, the name only completes it (iPhone 2026-12-09, Pad Thai).
 */
export function answersMenuChoice(transcript: string, lastReply: string): boolean {
  const reply = transcript.trim();
  return reply.length > 0 && reply.length <= MAX_CHOICE_CHARS && !reply.includes('?') && !NEGATIVE.test(reply)
    && MENU_CHOICE_QUESTION.test(lastReply);
}

/**
 * The person's message our last reply answered (session turns, else saved history). The saved history
 * may already hold the current message after that reply: it is read before the reply, never after.
 */
export function messageBeforeLastReply(sessionTurns: ReadonlyArray<{ role: string; content?: unknown }>, recentMessagesText: string): string {
  const replyAt = sessionTurns.map(turn => turn.role).lastIndexOf('assistant');
  if (replyAt >= 0) {
    const asked = sessionTurns.slice(0, replyAt).reverse().find(turn => turn.role === 'user')?.content;
    return typeof asked === 'string' ? asked : '';
  }
  const lines = recentMessagesText.split('\n');
  const savedReplyAt = lines.map(line => line.startsWith('assistant: ')).lastIndexOf(true);
  return lines.slice(0, Math.max(savedReplyAt, 0)).reverse().find(line => line.startsWith('user: '))?.slice('user: '.length) ?? '';
}

/** An explicit menu order: a planning command (`recipeAction`), a move or removal, a tapped choice, or a yes to our offer. */
export function menuChangeRequested(input: { transcript: string; lastReply: string; recipeAction: boolean; chosen: boolean }): boolean {
  return input.chosen || input.recipeAction || MENU_EDIT.test(input.transcript) || affirmsMenuQuestion(input.transcript, input.lastReply)
    || answersMenuChoice(input.transcript, input.lastReply);
}

/** What add_recipe_to_meal_plan returns that the reply names. */
export interface MenuAddResult {
  recipe_name?: unknown;
  date?: unknown;
  meal_type?: unknown;
  servings?: unknown;
}

/** « Crispy Pad Thai est au menu samedi soir, pour 6 personnes. »: a menu add written without a model reply. */
export function menuAddedLine(result: MenuAddResult, today: string, fallbackName = ''): string | null {
  const name = (typeof result.recipe_name === 'string' && result.recipe_name) || fallbackName;
  if (!name || typeof result.date !== 'string' || typeof result.meal_type !== 'string') return null;
  const servings = typeof result.servings === 'number' ? `, pour ${result.servings} personnes` : '';
  return `${name} est au menu ${menuSlotLabel(result.date, result.meal_type, today)}${servings}.`;
}

const MEAL_WORDS: Record<string, string> = { breakfast: 'matin', lunch: 'midi', dinner: 'soir', snack: 'au goûter' };
const TODAY_WORDS: Record<string, string> = { breakfast: 'ce matin', lunch: 'ce midi', dinner: 'ce soir', snack: 'cet après-midi' };
const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const DAY_MS = 86_400_000;
const WEEK_DAYS = 7;

/** « ce soir », « demain midi », « jeudi soir », « le 18 décembre soir ». */
export function menuSlotLabel(date: string, mealType: string, today: string): string {
  const days = Math.round((Date.parse(`${date}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / DAY_MS);
  const meal = MEAL_WORDS[mealType] ?? '';
  if (days === 0) return TODAY_WORDS[mealType] ?? 'aujourd’hui';
  if (days === 1) return `demain ${meal}`.trim();
  if (days > 1 && days < WEEK_DAYS) return `${planWeekdayOf(date)} ${meal}`.trim();
  const [, month, day] = date.split('-').map(Number);
  return `le ${day} ${MONTHS[month - 1]} ${meal}`.trim();
}

export interface MenuProposal {
  /** Told to the writer of the reply, who must not claim the change. */
  note: string;
  /** Written when the reply is empty or claims the change anyway. */
  fallback: string;
  choice: { label: string; reply: string; action: { tool: string; args: Record<string, unknown> } };
}

/** The button that puts a proposed meal on the menu, or moves a planned one (planned `from`), when tapped. */
export function menuProposal(tool: string, args: Record<string, unknown>, recipeName: string, today: string,
  from?: { date: string; meal_type: string }): MenuProposal | null {
  if (!MENU_WRITE_TOOLS.has(tool) || typeof args.date !== 'string' || typeof args.meal_type !== 'string') return null;
  const slot = menuSlotLabel(args.date, args.meal_type, today);
  const move = tool === 'move_meal_plan_entry';
  const label = move ? `Déplacer au menu ${slot}` : `Mettre au menu ${slot}`;
  const planned = move && from ? `${recipeName} est prévu ${menuSlotLabel(from.date, from.meal_type, today)}. ` : '';
  return {
    note: `Le menu n'a pas été modifié : la personne n'a rien demandé. Un bouton « ${label} » s'affiche sous ta réponse. Propose-le, sans écrire que c'est fait.`,
    fallback: move
      ? `${planned}Je te propose de le déplacer ${slot} : touche « ${label} » si c’est bon pour toi.`
      : `Je te propose ${recipeName} ${slot}. Touche « ${label} » si tu veux que je l’ajoute.`,
    choice: { label, reply: `${move ? 'Déplace' : 'Mets'} ${recipeName} au menu ${slot}`, action: { tool, args } },
  };
}

/** The reply says the menu changed (« je l'ai mis au menu », « j'ai décalé… »). */
/**
 * « Le dahl est au menu de samedi soir » after an order to plan it: a claim of the result. Checked only on a turn that
 * asked for a menu change and wrote none (blind spots 2026-12-08, portions.01); « est déjà prévu au menu » is a read.
 */
export const MENU_STATE_CLAIM = /(?<![\p{L}])(?:est|sont)\s+(?:maintenant\s+|bien\s+|désormais\s+)?(?:au|dans (?:le|ton))\s+menu(?![\p{L}])|(?<![\p{L}])je\s+(?:te\s+)?(?:le\s+|la\s+|les\s+)?(?:mets|place|planifie|programme|ajoute|inscris)(?![\p{L}])[^.?!\n]{0,80}(?<![\p{L}])menu(?![\p{L}])[^.?!\n]*(?=[.!\n]|$)/iu;
export const MENU_CHANGE_CLAIM = /(?<![\p{L}])(?:mis|ajouté|planifié|programmé|placé|déplacé|décalé|inscrit)e?s?(?![\p{L}])[^.!?]{0,40}(?<![\p{L}])menu(?![\p{L}])|(?<![\p{L}])(?:j['’]ai|je t['’]ai|je l['’]ai)\s+(?:mis|ajouté|planifié|programmé|placé|déplacé|décalé)/iu;
