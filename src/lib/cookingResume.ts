import { calendarDaysUntil, formatDate, formatTime } from '@smart/shared';
import type { CookingSession } from '@/services/cookingSessions';

/** How long a cooking may be left alone, with no timer running, before it stops leading the home. */
export const STALE_COOKING_MS = 24 * 60 * 60 * 1000;
const CLOSED: CookingSession['state'][] = ['done', 'abandoned'];

/** Left alone for a day with no timer running, or of unknown age. A confirmation to check never is. */
function leftAlone(session: CookingSession, nowMs: number): boolean {
  if (session.state === 'pending') return false;
  if (session.timers.some(timer => timer.ends_at != null && timer.ends_at > nowMs)) return false;
  const last = Date.parse(session.updated_at);
  return !Number.isFinite(last) || nowMs - last >= STALE_COOKING_MS;
}

/**
 * The open cookings of `owner` (critique of 2026-12-07, P1 « cuisine périmée »): a confirmation to
 * check leads, else the most recent cooking touched within the day; those left alone go to « À
 * vérifier ». Sessions come newest first, as the device keeps them.
 */
export function sortOpenCookings(sessions: CookingSession[], owner: string, now: Date): { lead: CookingSession | null; stale: CookingSession[] } {
  const nowMs = now.getTime(), open = sessions.filter(session => session.owner === owner && !CLOSED.includes(session.state));
  const lead = open.find(session => session.state === 'pending') ?? open.find(session => !leftAlone(session, nowMs)) ?? null;
  return { lead, stale: open.filter(session => session !== lead && leftAlone(session, nowMs)) };
}

/** « commencée aujourd’hui à 17:30 », « commencée hier à 21:10 », « commencée le 11 octobre »; empty when unreadable. */
export function cookingStarted(createdAt: string, now: Date): string {
  const days = calendarDaysUntil(createdAt, now);
  if (days == null) return '';
  if (days === 0) return `commencée aujourd’hui à ${formatTime(createdAt)}`;
  if (days === -1) return `commencée hier à ${formatTime(createdAt)}`;
  return `commencée le ${formatDate(createdAt, 'dayMonth')}`;
}
