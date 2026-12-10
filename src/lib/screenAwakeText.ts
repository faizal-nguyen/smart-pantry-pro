import type { ScreenWakeLockState } from '@/hooks/useScreenWakeLock';

/** V11-03 E5 — whether the screen stays on while cooking: a quiet line, never an alert. */
export const SCREEN_AWAKE_TEXT: Record<Exclude<ScreenWakeLockState, 'off'>, string> = {
  active: 'Écran maintenu allumé.',
  unsupported: 'L’écran peut s’éteindre : cet appareil ne permet pas de le garder allumé.',
  refused: 'L’écran peut s’éteindre : le téléphone ne l’a pas permis, par exemple en mode économie d’énergie.',
};
