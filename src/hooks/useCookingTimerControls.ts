import { useMemo, useState } from 'react';
import { cookingDurationLabel, type CookingDuration } from '@smart/shared';
import { createTimer, timerExpired, toggleTimer, type CookingTimer } from '@/lib/cookingTimers';
import { DEFAULT_TIMER_MINUTES, proposedDurations, timerMinutesText } from '@/lib/cookingTimerText';

export interface CookingTimerControlsInput {
  timers: readonly CookingTimer[];
  /** The step shown; a timer started here belongs to it. */
  step: number;
  /** Its text: the durations it gives are proposed, never started by themselves. */
  stepText: string;
  now: number;
  onChange: (timers: CookingTimer[]) => void;
  /** Allows the sound; called from gestures only. */
  onPrime: () => void;
  onError: (message: string) => void;
}

export interface CookingTimerControls {
  /** The durations the step gives, at most four. */
  proposed: CookingDuration[];
  /** Those given as a range (« 20 à 25 minutes »): the timer takes the shorter bound, said beside it. */
  ranges: CookingDuration[];
  /** What the duration field holds for this step. */
  minutes: string;
  setMinutes: (value: string) => void;
  running: boolean;
  /** Finished and not seen: the banner lists them until « J'ai vu ». */
  due: CookingTimer[];
  startProposed: (duration: CookingDuration) => void;
  startTyped: () => void;
  toggle: (timer: CookingTimer) => void;
  remove: (timer: CookingTimer) => void;
}

/**
 * V11-03 E5 — starting, pausing and removing the timers of a cooking (mode cuisine), taken out of the
 * former `components/kitchen/CookingTimers.tsx` (removed with the old interface, 2026-12-12).
 */
export function useCookingTimerControls({ timers, step, stepText, now, onChange, onPrime, onError }: CookingTimerControlsInput): CookingTimerControls {
  // The page draws every second: the step is read again only when it changes.
  const proposed = useMemo(() => proposedDurations(stepText), [stepText]);
  // Each step keeps what was typed for it; otherwise its first duration, else 5 minutes.
  const [minutesByStep, setMinutesByStep] = useState<Record<number, string>>({});
  const minutes = minutesByStep[step] ?? (proposed[0] ? timerMinutesText(proposed[0].minMinutes) : DEFAULT_TIMER_MINUTES);
  const running = timers.some(timer => timer.ends_at != null && !timerExpired(timer, now));
  const due = timers.filter(timer => timerExpired(timer, now) && timer.acknowledged_at == null);

  const start = (durationMs: number, label?: string) => {
    try {
      const timer = createTimer({ id: crypto.randomUUID(), step, durationMs, label });
      onPrime();
      onChange([...timers, timer]);
    } catch (failure) { onError(failure instanceof Error ? failure.message : 'Minuteur non démarré.'); }
  };
  const startTyped = () => {
    const typed = Number(minutes.replace(',', '.'));
    // A duration of the step typed again keeps its name.
    const same = proposed.find(duration => duration.minMinutes === typed);
    start(typed * 60000, same ? cookingDurationLabel(stepText, same) : undefined);
  };
  const toggle = (timer: CookingTimer) => {
    if (timer.ends_at == null) onPrime();
    onChange(timers.map(item => item.id === timer.id ? toggleTimer(item, Date.now()) : item));
  };
  return {
    proposed,
    ranges: proposed.filter(duration => duration.maxMinutes !== undefined),
    minutes,
    setMinutes: value => setMinutesByStep({ ...minutesByStep, [step]: value }),
    running,
    due,
    startProposed: duration => start(duration.minMinutes * 60000, cookingDurationLabel(stepText, duration)),
    startTyped,
    toggle,
    remove: timer => onChange(timers.filter(item => item.id !== timer.id)),
  };
}
