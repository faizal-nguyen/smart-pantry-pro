import { useId, useMemo, useState } from 'react';
import { cookingDurationLabel, findCookingDurations, formatNumber, type CookingDuration } from '@smart/shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { TIMER_MAX_MS, createTimer, timerExpired, timerRemaining, toggleTimer, type CookingTimer } from '@/lib/cookingTimers';
import type { AlarmSound } from '@/lib/kitchenAlarm';

const DEFAULT_MINUTES = '5';
const BANNER_LINES = 3;
const MAX_PROPOSED = 4;

interface CookingTimersProps {
  timers: readonly CookingTimer[];
  /** The step shown; a timer started here belongs to it. */
  step: number;
  /** Its text: the durations it gives are proposed, never started by themselves. */
  stepText: string;
  /** The start row, during the steps only. */
  canStart: boolean;
  now: number;
  sound: AlarmSound;
  onChange: (timers: CookingTimer[]) => void;
  /** « J'ai vu »: stops the sound and records every finished timer as seen. */
  onAcknowledge: () => void;
  /** Allows the sound; called from gestures only. */
  onPrime: () => void;
  onError: (message: string) => void;
}

const clock = (ms: number) => `${Math.floor(ms / 60000)} min ${String(Math.floor(ms / 1000) % 60).padStart(2, '0')} s`;
const minutesText = (minutes: number) => formatNumber(minutes, { maximumFractionDigits: 2, useGrouping: false });
/** « 30 s », « 15 min », « 1 h 30 », « 2 h ». */
function shortDuration(minutes: number): string {
  if (minutes < 1) return `${Math.round(minutes * 60)} s`;
  if (minutes < 60) return `${minutesText(minutes)} min`;
  const hours = Math.floor(minutes / 60), rest = Math.round(minutes % 60);
  return rest ? `${hours} h ${String(rest).padStart(2, '0')}` : `${hours} h`;
}
/** What the step proposes: at most four, each duration once, up to 24 h; a range starts on its shorter bound. */
function proposedDurations(stepText: string): CookingDuration[] {
  const kept: CookingDuration[] = [];
  for (const duration of findCookingDurations(stepText)) {
    if (duration.minMinutes * 60000 > TIMER_MAX_MS || kept.some(item => item.minMinutes === duration.minMinutes)) continue;
    kept.push(duration);
  }
  return kept.slice(0, MAX_PROPOSED);
}
const timerName = (timer: CookingTimer) => `Étape ${timer.step + 1}${timer.label ? ` · ${timer.label}` : ''}`;

function finishedSince(timer: CookingTimer, now: number): string {
  const minutes = Math.floor(Math.max(0, now - (timer.ends_at ?? now)) / 60000);
  if (minutes < 1) return 'Terminé';
  if (minutes < 60) return `Terminé depuis ${minutes} min`;
  return `Terminé depuis ${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`;
}

/**
 * V11-03 E5 — the timers of a cooking: named by their step, the time left, « En pause », or how long
 * ago they ended. A banner above the phone's navigation says a timer ended until « J'ai vu ». The
 * signal sounds only while the page is shown, screen on: said beside the running timers.
 */
export default function CookingTimers({ timers, step, stepText, canStart, now, sound, onChange, onAcknowledge, onPrime, onError }: CookingTimersProps) {
  const helpId = useId();
  // The page draws every second: the step is read again only when it changes.
  const proposed = useMemo(() => proposedDurations(stepText), [stepText]);
  // Each step keeps what was typed for it; otherwise its first duration, else 5 minutes.
  const [minutesByStep, setMinutesByStep] = useState<Record<number, string>>({});
  const minutes = minutesByStep[step] ?? (proposed[0] ? minutesText(proposed[0].minMinutes) : DEFAULT_MINUTES);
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
  const ranges = proposed.filter(duration => duration.maxMinutes !== undefined);
  const toggle = (timer: CookingTimer) => {
    if (timer.ends_at == null) onPrime();
    onChange(timers.map(item => item.id === timer.id ? toggleTimer(item, Date.now()) : item));
  };

  return <>
    <section className="space-y-3" aria-label="Minuteurs">
      <h2 className="font-semibold">{canStart ? 'Minuteur de cette étape' : 'Minuteurs'}</h2>
      {canStart && proposed.length > 0 && <div className="space-y-2">
        <div className="flex flex-wrap gap-2">
          {proposed.map((duration, index) => <Button key={duration.index} className="min-h-11" variant="outline" aria-describedby={duration.maxMinutes === undefined ? undefined : `${helpId}-${index}`}
            onClick={() => start(duration.minMinutes * 60000, cookingDurationLabel(stepText, duration))}>Démarrer {shortDuration(duration.minMinutes)}</Button>)}
        </div>
        {ranges.map(duration => <p key={duration.index} id={`${helpId}-${proposed.indexOf(duration)}`} className="text-sm text-muted-foreground">{duration.text} : le minuteur prend la durée la plus courte.</p>)}
      </div>}
      {canStart && <div className="flex flex-wrap gap-2">
        <Input aria-label="Durée du minuteur en minutes" className="w-24 h-11" inputMode="decimal" value={minutes} onChange={event => setMinutesByStep({ ...minutesByStep, [step]: event.target.value })} />
        <Button className="min-h-11" variant="outline" onClick={startTyped}>Démarrer le minuteur</Button>
      </div>}
      {timers.map(timer => {
        const finished = timerExpired(timer, now), paused = timer.ends_at == null, left = timerRemaining(timer, now);
        // The name on its own line: on a phone it no longer shares a narrow column with the time and the buttons.
        return <div key={timer.id} className="space-y-2 rounded-lg border p-3">
          <p className="break-words">{timerName(timer)}</p>
          <div className="flex flex-wrap items-center gap-2">
            <span role="timer" className="mr-auto text-lg font-semibold tabular-nums">{finished ? finishedSince(timer, now) : paused ? `En pause · ${clock(left)}` : clock(left)}</span>
            {!finished && <Button className="min-h-11" variant="outline" onClick={() => toggle(timer)}>{paused ? 'Reprendre' : 'Pause'}</Button>}
            <Button className="min-h-11" variant="ghost" onClick={() => onChange(timers.filter(item => item.id !== timer.id))}>Retirer le minuteur</Button>
          </div>
        </div>;
      })}
      {running && sound !== 'unavailable' && <p className="text-sm text-muted-foreground">Le signal sonne seulement si cette page reste affichée, écran allumé.</p>}
      {running && sound === 'locked' && <Button className="min-h-11" variant="outline" onClick={onPrime}>Activer le son du minuteur</Button>}
      {timers.length > 0 && sound === 'unavailable' && <p className="text-sm text-muted-foreground">Son indisponible sur cet appareil : garde un œil sur le minuteur.</p>}
    </section>
    {due.length > 0 && <div className="kitchen-timer-alarm">
      <div role="alert">
        <p className="kitchen-timer-alarm-title">{due.length === 1 ? 'Minuteur terminé' : `${due.length} minuteurs terminés`}</p>
        <ul className="kitchen-timer-alarm-list">
          {due.slice(0, BANNER_LINES).map(timer => <li key={timer.id}>{timerName(timer)}</li>)}
          {due.length > BANNER_LINES && <li>et {due.length - BANNER_LINES} autres</li>}
        </ul>
      </div>
      <Button className="min-h-11 w-full" onClick={onAcknowledge}>J’ai vu</Button>
    </div>}
  </>;
}
