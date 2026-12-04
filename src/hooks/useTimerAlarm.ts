import { useCallback, useEffect, useRef, useState } from 'react';
import { kitchenAlarm, type KitchenAlarm } from '@/lib/kitchenAlarm';
import type { CookingTimer } from '@/lib/cookingTimers';

/** An end first seen later than this (phone unlocked, tab back) is caught up silently. */
export const ALARM_GRACE_MS = 5000;
/** The sound stops by itself after a minute; the timer stays unacknowledged. */
export const ALARM_MAX_MS = 60000;

export interface TimerAlarm {
  ringing: boolean;
  /** Stops the sound now (« J'ai vu »); the caller records the acknowledgement. */
  silence: () => void;
}

const pageHidden = () => typeof document !== 'undefined' && document.visibilityState === 'hidden';

/**
 * V11-03 E5 (D9) — rings when a timer this page saw running reaches zero, while the page is shown,
 * not acknowledged, at most 5 s after its end: one sound for every timer. Nothing on reload, nor for
 * an end that came while the page was hidden (phone locked), however soon it is shown again. Stops on an acknowledgement (from any tab), a removed timer, a hidden
 * page, an abandoned cooking (`active` false), leaving the page, or after a minute. A timer rings
 * once in the life of the page.
 */
export function useTimerAlarm(timers: readonly CookingTimer[], now: number, active: boolean, alarm: KitchenAlarm = kitchenAlarm): TimerAlarm {
  const seenRunning = useRef(new Set<string>()), rung = useRef(new Set<string>());
  const ring = useRef<{ ids: Set<string>; since: number } | null>(null);
  // Back on the page, `now` is still the last tick before it was hidden: nothing is decided on it.
  const latestNow = useRef(now), shownAgainAt = useRef<number | null>(null);
  const [ringing, setRinging] = useState(false), [visible, setVisible] = useState(() => !pageHidden());

  const silence = useCallback(() => {
    ring.current = null;
    alarm.stop();
    setRinging(false);
  }, [alarm]);

  useEffect(() => {
    const onVisibility = () => {
      const shown = !pageHidden();
      if (shown) shownAgainAt.current = latestNow.current;
      setVisible(shown);
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  useEffect(() => { latestNow.current = now; }, [now]);

  useEffect(() => () => alarm.stop(), [alarm]);

  useEffect(() => {
    const fresh = shownAgainAt.current === null || now > shownAgainAt.current;
    if (fresh && shownAgainAt.current !== null) {
      // First tick after coming back: what ended while the page was hidden is caught up silently.
      for (const timer of timers) if (timer.ends_at != null && timer.ends_at <= now) rung.current.add(timer.id);
      shownAgainAt.current = null;
    }
    const ended: string[] = [];
    for (const timer of timers) {
      if (timer.ends_at == null) continue;
      if (timer.ends_at > now) { seenRunning.current.add(timer.id); continue; }
      const live = seenRunning.current.has(timer.id) && !rung.current.has(timer.id) && now - timer.ends_at < ALARM_GRACE_MS;
      if (live && fresh && active && visible && timer.acknowledged_at == null) ended.push(timer.id);
    }
    if (ended.length) {
      ended.forEach(id => rung.current.add(id));
      if (!ring.current) alarm.start();
      ring.current = { ids: new Set([...(ring.current?.ids ?? []), ...ended]), since: now };
      setRinging(true);
      return;
    }
    const current = ring.current;
    if (!current) return;
    const unseen = timers.some(timer => current.ids.has(timer.id) && timer.acknowledged_at == null);
    if (!active || !visible || !unseen || now - current.since >= ALARM_MAX_MS) silence();
  }, [timers, now, active, visible, alarm, silence]);

  return { ringing, silence };
}
