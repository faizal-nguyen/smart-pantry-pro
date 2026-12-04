import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { createTimer, timerExpired, timerRemaining, toggleTimer, type CookingTimer } from '@/lib/cookingTimers';
import type { AlarmSound } from '@/lib/kitchenAlarm';

const DEFAULT_MINUTES = '5';
const BANNER_LINES = 3;

interface CookingTimersProps {
  timers: readonly CookingTimer[];
  /** The step shown; a timer started here belongs to it. */
  step: number;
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
export default function CookingTimers({ timers, step, canStart, now, sound, onChange, onAcknowledge, onPrime, onError }: CookingTimersProps) {
  const [minutesByStep, setMinutesByStep] = useState<Record<number, string>>({});
  const minutes = minutesByStep[step] ?? DEFAULT_MINUTES;
  const running = timers.some(timer => timer.ends_at != null && !timerExpired(timer, now));
  const due = timers.filter(timer => timerExpired(timer, now) && timer.acknowledged_at == null);

  const start = () => {
    try {
      const timer = createTimer({ id: crypto.randomUUID(), step, durationMs: Number(minutes.replace(',', '.')) * 60000 });
      onPrime();
      onChange([...timers, timer]);
    } catch (failure) { onError(failure instanceof Error ? failure.message : 'Minuteur non démarré.'); }
  };
  const toggle = (timer: CookingTimer) => {
    if (timer.ends_at == null) onPrime();
    onChange(timers.map(item => item.id === timer.id ? toggleTimer(item, Date.now()) : item));
  };

  return <>
    <section className="space-y-3" aria-label="Minuteurs">
      <h2 className="font-semibold">{canStart ? 'Minuteur de cette étape' : 'Minuteurs'}</h2>
      {canStart && <div className="flex flex-wrap gap-2">
        <Input aria-label="Durée du minuteur en minutes" className="w-24 h-11" inputMode="decimal" value={minutes} onChange={event => setMinutesByStep({ ...minutesByStep, [step]: event.target.value })} />
        <Button className="min-h-11" variant="outline" onClick={start}>Démarrer le minuteur</Button>
      </div>}
      {timers.map(timer => {
        const finished = timerExpired(timer, now), paused = timer.ends_at == null, left = timerRemaining(timer, now);
        return <div key={timer.id} className="flex flex-wrap items-center gap-2 rounded-lg border p-3">
          <span className="min-w-0 flex-1 break-words">{timerName(timer)}</span>
          <span role="timer" className="font-medium tabular-nums">{finished ? finishedSince(timer, now) : paused ? `En pause · ${clock(left)}` : clock(left)}</span>
          {!finished && <Button className="min-h-11" variant="outline" onClick={() => toggle(timer)}>{paused ? 'Reprendre' : 'Pause'}</Button>}
          <Button className="min-h-11" variant="ghost" onClick={() => onChange(timers.filter(item => item.id !== timer.id))}>Retirer le minuteur</Button>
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
