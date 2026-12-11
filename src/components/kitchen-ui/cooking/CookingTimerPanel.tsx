import { useId } from 'react';
import { AnimateNumber } from 'motion-plus/react';
import { Pause, Play, X } from 'lucide-react';
import { APP_LOCALE, type CookingDuration } from '@smart/shared';
import { useCookingTimerControls } from '@/hooks/useCookingTimerControls';
import { timerExpired, timerRemaining, type CookingTimer } from '@/lib/cookingTimers';
import { ALARM_BANNER_LINES, dueTitle, finishedSince, shortDuration, timerClock, timerName } from '@/lib/cookingTimerText';
import type { AlarmSound } from '@/lib/kitchenAlarm';
import { cn } from '@/lib/utils';
import { Emoji } from '../Emoji';
import { Pressable } from '../Pressable';
import { TIMERS_TITLE_ID } from './cookingLook';

export interface CookingTimerPanelProps {
  timers: readonly CookingTimer[];
  step: number;
  stepText: string;
  /** Pendant les étapes seulement : on lance un minuteur. Ensuite, ceux qui tournent encore restent ici. */
  canStart: boolean;
  now: number;
  sound: AlarmSound;
  onChange: (timers: CookingTimer[]) => void;
  onPrime: () => void;
  onError: (message: string) => void;
}

const digits = { minimumIntegerDigits: 2 } as const;

/** « 04:05 », « 1:02:05 » : les chiffres défilent ; le temps est lu en entier à côté. */
function Clock({ ms }: { ms: number }) {
  const seconds = Math.ceil(ms / 1000);
  const hours = Math.floor(seconds / 3600), minutes = Math.floor(seconds / 60) % 60, rest = seconds % 60;
  return (
    <span aria-hidden="true" className="flex items-baseline text-k28 font-bold tracking-[-0.02em] tabular-nums">
      {hours > 0 && <><AnimateNumber locales={APP_LOCALE}>{hours}</AnimateNumber><span className="px-0.5">:</span></>}
      <AnimateNumber locales={APP_LOCALE} format={digits}>{minutes}</AnimateNumber>
      <span className="px-0.5">:</span>
      <AnimateNumber locales={APP_LOCALE} format={digits}>{rest}</AnimateNumber>
    </span>
  );
}

/**
 * Les minuteurs dans le mode cuisine (prototype validé : carte avec lecture/pause, minutes:secondes qui
 * défilent, progression en fond). Les durées que l'étape donne se lancent d'un geste, jamais seules ;
 * une autre durée se tape. Même logique que l'écran actuel (useCookingTimerControls).
 */
export function CookingTimerPanel({ timers, step, stepText, canStart, now, sound, onChange, onPrime, onError }: CookingTimerPanelProps) {
  const helpId = useId();
  const controls = useCookingTimerControls({ timers, step, stepText, now, onChange, onPrime, onError });
  const { proposed, ranges, running } = controls;
  return (
    <section aria-label="Minuteurs" className="mt-8">
      <h2 id={TIMERS_TITLE_ID} tabIndex={-1} className="text-k17 font-bold text-ink outline-none">{canStart ? 'Minuteur de cette étape' : 'Minuteurs'}</h2>
      {canStart && proposed.map((duration, index) => (
        <StartCard key={duration.index} duration={duration} describedBy={duration.maxMinutes === undefined ? undefined : `${helpId}-${index}`}
          onStart={() => controls.startProposed(duration)} />
      ))}
      {canStart && ranges.map(duration => (
        <p key={duration.index} id={`${helpId}-${proposed.indexOf(duration)}`} className="mt-2 text-k13 text-ink-3">{duration.text} : le minuteur prend la durée la plus courte.</p>
      ))}
      {canStart && (
        <div className="mt-3 flex items-center gap-2 rounded-[22px] bg-canvas p-2 pl-4">
          <label className="flex min-w-0 flex-1 items-center gap-2 text-k15 font-semibold text-ink-2">
            <span className="shrink-0">{proposed.length ? 'Autre durée' : 'Durée'}</span>
            <input aria-label="Durée du minuteur en minutes" inputMode="decimal" value={controls.minutes} onChange={event => controls.setMinutes(event.target.value)}
              className="h-11 w-16 min-w-0 rounded-[14px] bg-elevated text-center text-k17 font-bold text-ink shadow-card outline-none focus-visible:ring-2 focus-visible:ring-ink/40" />
            <span className="shrink-0">min</span>
          </label>
          <Pressable onClick={controls.startTyped} aria-label="Démarrer le minuteur" className="h-11 shrink-0 rounded-full bg-ink px-4 text-k15 font-bold text-page">Démarrer</Pressable>
        </div>
      )}
      {timers.length > 0 && (
        <ul className="mt-3 space-y-2">
          {timers.map(timer => <TimerCard key={timer.id} timer={timer} now={now} onToggle={() => controls.toggle(timer)} onRemove={() => controls.remove(timer)} />)}
        </ul>
      )}
      {running && sound !== 'unavailable' && <p className="mt-3 text-k13 text-ink-3">Le signal sonne seulement si cette page reste affichée, écran allumé.</p>}
      {running && sound === 'locked' && (
        <Pressable onClick={onPrime} className="mt-2 min-h-11 rounded-full bg-canvas px-4 text-k15 font-semibold text-ink">Activer le son du minuteur</Pressable>
      )}
      {timers.length > 0 && sound === 'unavailable' && <p className="mt-3 text-k13 text-ink-3">Son indisponible sur cet appareil : garde un œil sur le minuteur.</p>}
    </section>
  );
}

/** Une durée de l'étape, prête : un toucher la lance. */
function StartCard({ duration, describedBy, onStart }: { duration: CookingDuration; describedBy?: string; onStart: () => void }) {
  return (
    <Pressable onClick={onStart} aria-label={`Démarrer ${shortDuration(duration.minMinutes)}`} aria-describedby={describedBy}
      className="mt-3 flex h-[76px] w-full items-center gap-4 overflow-hidden rounded-[26px] bg-canvas px-4 text-left">
      <span className="grid size-11 shrink-0 place-items-center rounded-full bg-ink text-page" aria-hidden="true">
        <Play className="ml-0.5 size-5" fill="currentColor" />
      </span>
      <span className="min-w-0 flex-1" aria-hidden="true">
        <span className="block text-k14 font-medium text-ink-3">Lancer le minuteur</span>
        <Clock ms={duration.minMinutes * 60000} />
      </span>
      <Emoji name="stopwatch" size={36} />
    </Pressable>
  );
}

/** Un minuteur lancé : sa progression en fond, ce qu'il reste ou depuis quand il est fini. */
function TimerCard({ timer, now, onToggle, onRemove }: { timer: CookingTimer; now: number; onToggle: () => void; onRemove: () => void }) {
  const finished = timerExpired(timer, now), paused = timer.ends_at == null, left = timerRemaining(timer, now);
  const progress = finished ? 1 : 1 - left / timer.duration_ms;
  const spoken = finished ? finishedSince(timer, now) : paused ? `En pause · ${timerClock(left)}` : timerClock(left);
  return (
    <li className={cn('relative overflow-hidden rounded-[26px]', finished && timer.acknowledged_at == null ? 'bg-amber' : 'bg-canvas')}>
      <span aria-hidden="true" className="absolute inset-0 origin-left bg-ink/[0.06] transition-transform duration-1000 ease-linear motion-reduce:transition-none"
        style={{ transform: `scaleX(${progress})` }} />
      <div className="relative flex items-center gap-3 p-3">
        {finished
          ? <span className="grid size-12 shrink-0 place-items-center" aria-hidden="true"><Emoji name="stopwatch" size={34} /></span>
          : (
            <Pressable onClick={onToggle} aria-label={paused ? 'Reprendre' : 'Pause'} scale={0.9}
              className={cn('grid size-12 shrink-0 place-items-center rounded-full', paused ? 'bg-ink text-page' : 'bg-elevated text-ink shadow-card')}>
              {paused ? <Play className="ml-0.5 size-5" fill="currentColor" aria-hidden="true" /> : <Pause className="size-5" fill="currentColor" aria-hidden="true" />}
            </Pressable>
          )}
        <div className="min-w-0 flex-1">
          <p className="break-words text-k13 font-medium text-ink-3">{timerName(timer)}</p>
          {finished
            ? <p aria-hidden="true" className="text-k18 font-bold text-amber-ink">{spoken}</p>
            : <div className="flex items-baseline gap-2"><Clock ms={left} />{paused && <span aria-hidden="true" className="text-k13 font-semibold text-ink-3">En pause</span>}</div>}
          <p role="timer" className="sr-only">{spoken}</p>
        </div>
        <Pressable onClick={onRemove} aria-label="Retirer le minuteur" scale={0.9} className="grid size-11 shrink-0 place-items-center rounded-full text-ink-3">
          <X className="size-5" strokeWidth={2.4} aria-hidden="true" />
        </Pressable>
      </div>
    </li>
  );
}

/**
 * Un minuteur a fini : la bannière reste au-dessus des actions jusqu'à « J'ai vu », qui coupe le son et
 * l'enregistre. Le focus passe alors au titre des minuteurs.
 */
export function TimerAlarmBanner({ due, onAcknowledge }: { due: readonly CookingTimer[]; onAcknowledge: () => void }) {
  if (!due.length) return null;
  return (
    <div className="mb-3 flex items-center gap-3 rounded-[24px] bg-amber p-3 pl-4 shadow-float">
      <Emoji name="stopwatch" size={34} className="shrink-0" />
      <div role="alert" className="min-w-0 flex-1">
        <p className="text-k16 font-bold text-amber-ink">{dueTitle(due.length)}</p>
        <ul className="text-k13 text-ink-2 [overflow-wrap:anywhere]">
          {due.slice(0, ALARM_BANNER_LINES).map(timer => <li key={timer.id}>{timerName(timer)}</li>)}
          {due.length > ALARM_BANNER_LINES && <li>et {due.length - ALARM_BANNER_LINES} autres</li>}
        </ul>
      </div>
      <Pressable onClick={onAcknowledge} className="h-12 shrink-0 rounded-full bg-ink px-5 text-k16 font-bold text-page">J’ai vu</Pressable>
    </div>
  );
}
