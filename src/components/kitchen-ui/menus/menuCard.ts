/**
 * Le contrat des cartes de repas des Menus : ce que la page leur permet (actions) et la saisie au
 * pointeur sur la grille d'ordinateur (V11-01 E3b, E3d). Sorti de l'ancienne MenuEntryCard, retirée
 * avec l'ancienne interface (2026-12-12).
 */
import type { MenuEntryView } from '@/hooks/useWeeklyMenu';
import type { MenuSlotRef } from '@/lib/menuEdit';

/** The type a held meal travels under: the app's own, never its name as plain text. */
export const MENU_ENTRY_DRAG_TYPE = 'application/x-smart-menu-entry';

/** What the page lets a card do; dialogs open once, in the page. */
export interface MenuCardActions {
  /** The week as loaded: servings bounds, and the meal a leftover comes from. */
  entries: MenuEntryView[];
  /** The meal an edit is running on; while one runs, every card's edits wait (one at a time). */
  busyId: string | null;
  onServings: (entry: MenuEntryView, servings: number) => void;
  onMove: (entry: MenuEntryView) => void;
  onLeftover: (entry: MenuEntryView) => void;
  onRemove: (entry: MenuEntryView) => void;
  /** V11-01 E3d: a meal dropped on a slot of the computer grid; an occupied one swaps (as « Déplacer… »). */
  onDrop?: (entry: MenuEntryView, slot: MenuSlotRef, occupant: MenuEntryView | null) => void;
}

/** V11-01 E3d: a card of the computer grid, held by the pointer. */
export interface CardDrag {
  enabled: boolean;
  dragging: boolean;
  onStart: () => void;
  onEnd: () => void;
}
