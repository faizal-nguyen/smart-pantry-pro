import { z } from 'zod';

/** V11-03 E5 — the timers of a cooking session: pure, shared by the page, the alarm and the voice to come (V10-03E). */
export const TIMER_LABEL_MAX = 80;
export const TIMER_MAX_MS = 86_400_000;
/** `label` says what the timer is for, `acknowledged_at` when its end was seen (« J'ai vu »). Both optional: older sessions read as they are. */
export const TimerSchema = z.object({ id:z.string().uuid(),step:z.number().int().nonnegative(),duration_ms:z.number().positive(),ends_at:z.number().nullable(),remaining_ms:z.number().nonnegative(),
  label:z.string().max(TIMER_LABEL_MAX).optional(),acknowledged_at:z.number().nullable().optional() });
export type CookingTimer = z.infer<typeof TimerSchema>;

export function timerRemaining(timer: CookingTimer,now=Date.now()): number {
  return timer.ends_at == null ? timer.remaining_ms : Math.min(timer.duration_ms,Math.max(0,timer.ends_at-now));
}
/** A running timer whose end has come; a paused one never is. */
export function timerExpired(timer: CookingTimer,now=Date.now()): boolean {
  return timer.ends_at != null && timer.ends_at <= now;
}
/** A timer running from `now`; its label tidied and cut at 80 characters. */
export function createTimer({ id,step,durationMs,label,now=Date.now() }:{ id:string; step:number; durationMs:number; label?:string; now?:number }): CookingTimer {
  if (!Number.isFinite(durationMs) || durationMs<=0 || durationMs>TIMER_MAX_MS) throw new Error('Choisis une durée entre 1 seconde et 24 heures.');
  const tidy = label?.replace(/\s+/g,' ').trim();
  const named = tidy && tidy.length>TIMER_LABEL_MAX ? `${tidy.slice(0,TIMER_LABEL_MAX-1).trimEnd()}…` : tidy;
  return { id,step,duration_ms:durationMs,remaining_ms:durationMs,ends_at:now+durationMs,...(named ? { label:named } : {}) };
}
/** Pause keeps what is left; resume runs it again from `now`. A finished timer stays as it is. */
export function toggleTimer(timer: CookingTimer,now=Date.now()): CookingTimer {
  const left = timerRemaining(timer,now);
  if (left === 0) return timer;
  return { ...timer,remaining_ms:left,ends_at:timer.ends_at == null ? now+left : null };
}
/** « J'ai vu »: every finished timer not yet acknowledged is, at `now`; the others stay the same objects. */
export function acknowledgeTimers(timers: readonly CookingTimer[],now=Date.now()): CookingTimer[] {
  return timers.map(timer => timerExpired(timer,now) && timer.acknowledged_at == null ? { ...timer,acknowledged_at:now } : timer);
}
