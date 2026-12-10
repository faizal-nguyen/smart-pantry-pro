import { findCookingDurations, formatNumber, type CookingDuration } from '@smart/shared';
import { TIMER_MAX_MS, type CookingTimer } from '@/lib/cookingTimers';

/**
 * V11-03 E5 — what the timers of a cooking say: shared by the current screen and the cooking mode of
 * the new interface (refonte 2026-12-10), taken out of `components/kitchen/CookingTimers.tsx` unchanged.
 */
export const DEFAULT_TIMER_MINUTES = '5';
export const ALARM_BANNER_LINES = 3;
const MAX_PROPOSED = 4;

/** « 4 min 05 s »: what is left, read in full. */
export const timerClock = (ms: number): string => `${Math.floor(ms / 60000)} min ${String(Math.floor(ms / 1000) % 60).padStart(2, '0')} s`;
export const timerMinutesText = (minutes: number): string => formatNumber(minutes, { maximumFractionDigits: 2, useGrouping: false });

/** « 30 s », « 15 min », « 1 h 30 », « 2 h ». */
export function shortDuration(minutes: number): string {
  if (minutes < 1) return `${Math.round(minutes * 60)} s`;
  if (minutes < 60) return `${timerMinutesText(minutes)} min`;
  const hours = Math.floor(minutes / 60), rest = Math.round(minutes % 60);
  return rest ? `${hours} h ${String(rest).padStart(2, '0')}` : `${hours} h`;
}

/** What the step proposes: at most four, each duration once, up to 24 h; a range starts on its shorter bound. */
export function proposedDurations(stepText: string): CookingDuration[] {
  const kept: CookingDuration[] = [];
  for (const duration of findCookingDurations(stepText)) {
    if (duration.minMinutes * 60000 > TIMER_MAX_MS || kept.some(item => item.minMinutes === duration.minMinutes)) continue;
    kept.push(duration);
  }
  return kept.slice(0, MAX_PROPOSED);
}

export const timerName = (timer: CookingTimer): string => `Étape ${timer.step + 1}${timer.label ? ` · ${timer.label}` : ''}`;

export function finishedSince(timer: CookingTimer, now: number): string {
  const minutes = Math.floor(Math.max(0, now - (timer.ends_at ?? now)) / 60000);
  if (minutes < 1) return 'Terminé';
  if (minutes < 60) return `Terminé depuis ${minutes} min`;
  return `Terminé depuis ${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`;
}

/** The title of the alarm banner: « Minuteur terminé », « 2 minuteurs terminés ». */
export const dueTitle = (count: number): string => count === 1 ? 'Minuteur terminé' : `${count} minuteurs terminés`;
