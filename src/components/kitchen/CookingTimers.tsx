import { useId } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { timerExpired, timerRemaining, type CookingTimer } from '@/lib/cookingTimers';
import type { AlarmSound } from '@/lib/kitchenAlarm';
import { ALARM_BANNER_LINES as BANNER_LINES, dueTitle, finishedSince, shortDuration, timerClock as clock, timerName } from '@/lib/cookingTimerText';
import { useCookingTimerControls } from '@/hooks/useCookingTimerControls';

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

/**
 * V11-03 E5 — the timers of a cooking: named by their step, the time left, « En pause », or how long
 * ago they ended. A banner above the phone's navigation says a timer ended until « J'ai vu ». The
 * signal sounds only while the page is shown, screen on: said beside the running timers.
 */
export default function CookingTimers({ timers, step, stepText, canStart, now, sound, onChange, onAcknowledge, onPrime, onError }: CookingTimersProps) {
  const helpId = useId();
  const { proposed, ranges, minutes, setMinutes, running, due, startProposed, startTyped, toggle, remove } =
    useCookingTimerControls({ timers, step, stepText, now, onChange, onPrime, onError });

  return <>
    <section className="space-y-3" aria-label="Minuteurs">
      <h2 className="font-semibold">{canStart ? 'Minuteur de cette étape' : 'Minuteurs'}</h2>
      {canStart && proposed.length > 0 && <div className="space-y-2">
        <div className="flex flex-wrap gap-2">
          {proposed.map((duration, index) => <Button key={duration.index} className="min-h-11" variant="outline" aria-describedby={duration.maxMinutes === undefined ? undefined : `${helpId}-${index}`}
            onClick={() => startProposed(duration)}>Démarrer {shortDuration(duration.minMinutes)}</Button>)}
        </div>
        {ranges.map(duration => <p key={duration.index} id={`${helpId}-${proposed.indexOf(duration)}`} className="text-sm text-muted-foreground">{duration.text} : le minuteur prend la durée la plus courte.</p>)}
      </div>}
      {canStart && <div className="flex flex-wrap gap-2">
        <Input aria-label="Durée du minuteur en minutes" className="w-24 h-11" inputMode="decimal" value={minutes} onChange={event => setMinutes(event.target.value)} />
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
            <Button className="min-h-11" variant="ghost" onClick={() => remove(timer)}>Retirer le minuteur</Button>
          </div>
        </div>;
      })}
      {running && sound !== 'unavailable' && <p className="text-sm text-muted-foreground">Le signal sonne seulement si cette page reste affichée, écran allumé.</p>}
      {running && sound === 'locked' && <Button className="min-h-11" variant="outline" onClick={onPrime}>Activer le son du minuteur</Button>}
      {timers.length > 0 && sound === 'unavailable' && <p className="text-sm text-muted-foreground">Son indisponible sur cet appareil : garde un œil sur le minuteur.</p>}
    </section>
    {due.length > 0 && <div className="kitchen-timer-alarm">
      <div role="alert">
        <p className="kitchen-timer-alarm-title">{dueTitle(due.length)}</p>
        <ul className="kitchen-timer-alarm-list">
          {due.slice(0, BANNER_LINES).map(timer => <li key={timer.id}>{timerName(timer)}</li>)}
          {due.length > BANNER_LINES && <li>et {due.length - BANNER_LINES} autres</li>}
        </ul>
      </div>
      <Button className="min-h-11 w-full" onClick={onAcknowledge}>J’ai vu</Button>
    </div>}
  </>;
}
