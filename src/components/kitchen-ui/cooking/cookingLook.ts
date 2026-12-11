import type { CookingSession } from '@/services/cookingSessions';
import { cn } from '@/lib/utils';

/**
 * Refonte 2026-12-10 — le mode cuisine de la nouvelle interface (prototype validé, écran Cooking) : les
 * repères partagés par ses vues.
 */

/** Le titre principal de chaque état : il reçoit le focus quand l'état change (sauf les étapes, qui ont le leur). */
export const COOKING_HEADING_ID = 'cooking-heading';
/** « Abandonner cette cuisine » : le focus y revient quand sa feuille se ferme sans abandon. */
export const ABANDON_BUTTON_ID = 'cooking-abandon';
/** Le titre des minuteurs : le focus s'y pose quand la bannière « J'ai vu » disparaît. */
export const TIMERS_TITLE_ID = 'cooking-timers-title';
/** Le texte d'une cuisine sans étapes, comme l'écran actuel. */
export const NO_STEP_TEXT = 'Prépare le repas puis vérifie les ingrédients réellement utilisés.';
/** Au-delà, une seule barre de progression : des segments trop fins ne se lisent plus. */
export const MAX_PROGRESS_SEGMENTS = 12;
/** Le glissement horizontal qui change d'étape : distance ou vitesse. */
export const SWIPE_DISTANCE = 70;
export const SWIPE_VELOCITY = 500;

/**
 * Le glissement horizontal : 1 vers l'étape suivante, -1 vers la précédente, 0 s'il est trop court ou qu'il
 * n'y a pas d'étape de ce côté. Il ne termine jamais la cuisine : la fin passe par le bouton du bas.
 */
export function swipeStep(offsetX: number, velocityX: number, step: number, count: number): -1 | 0 | 1 {
  if ((offsetX < -SWIPE_DISTANCE || velocityX < -SWIPE_VELOCITY) && step < count - 1) return 1;
  if ((offsetX > SWIPE_DISTANCE || velocityX > SWIPE_VELOCITY) && step > 0) return -1;
  return 0;
}

/** « Étape 2 sur 5 » ; une cuisine sans étapes en compte une. */
export function stepPosition(session: Pick<CookingSession, 'step' | 'steps'>): { number: number; total: number } {
  const total = session.steps.length || 1;
  return { number: Math.min(session.step + 1, total), total };
}

/** Combien de segments sont pleins : aucun avant de commencer, l'étape en cours pendant, tous ensuite. */
export function filledSteps(session: Pick<CookingSession, 'state' | 'step' | 'steps'>): number {
  const { number, total } = stepPosition(session);
  if (session.state === 'prepared') return 0;
  if (session.state === 'in_progress' || session.state === 'abandoned') return number;
  return total;
}

export const primaryAction = 'flex h-[60px] min-w-0 flex-1 items-center justify-center gap-2 rounded-full bg-ink px-6 text-k18 font-bold text-page disabled:opacity-40';
export const roundAction = 'grid size-[60px] shrink-0 place-items-center rounded-full bg-canvas text-ink disabled:opacity-30';
export const eyebrow = 'text-k14 font-semibold text-ink-3';
export const pageTitle = 'text-k30 !font-extrabold leading-[1.08] !tracking-[-0.035em] text-ink outline-none break-words';

/** Une pastille de choix : enfoncée, elle passe à l'encre. */
export const reviewChip = (pressed: boolean): string => cn(
  'inline-flex min-h-11 items-center rounded-full px-4 text-k14 font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ink/40 disabled:opacity-50',
  pressed ? 'bg-ink text-page' : 'bg-elevated text-ink shadow-card ring-1 ring-inset ring-ink/10',
);
