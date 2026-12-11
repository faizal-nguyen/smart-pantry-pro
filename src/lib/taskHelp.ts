/**
 * Refonte 2026-12-10 — « Aide pour cette tâche » lives in the top bar (RoutineHeader). A screen that hides
 * the bar (the cooking mode of the new interface takes the whole screen) opens the same help, with the
 * same context, through this event; the focus comes back to the button that asked for it.
 */
export const OPEN_TASK_HELP_EVENT = 'kitchen-open-task-help';

export interface OpenTaskHelpDetail { opener: HTMLElement | null }

export function openTaskHelp(opener: HTMLElement | null): void {
  window.dispatchEvent(new CustomEvent<OpenTaskHelpDetail>(OPEN_TASK_HELP_EVENT, { detail: { opener } }));
}

/**
 * The screens of the new interface shown without the top bar and the tab bar: the cooking mode, and the
 * recipe editor (a form with its own « Annuler » and « Enregistrer », as an edit screen on iOS).
 */
export function isImmersiveRoute(pathname: string): boolean {
  return /^\/kitchen\/cooking\/[^/]+\/?$/.test(pathname) || /^\/kitchen\/recipes\/[^/]+\/edit\/?$/.test(pathname);
}
