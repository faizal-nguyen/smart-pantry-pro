/** unavailable: no Web Audio here; locked: waiting for a gesture (« Activer le son du minuteur »); ready: it can ring. */
export type AlarmSound = 'unavailable' | 'locked' | 'ready';

export interface KitchenAlarm {
  /** Allows the sound; call it from a gesture (iPhone, Chrome). */
  prime: () => void;
  /** Rings until `stop`; started twice, it rings once. */
  start: () => void;
  stop: () => void;
  sound: () => AlarmSound;
}

interface ParamLike {
  setValueAtTime: (value: number, time: number) => unknown;
  exponentialRampToValueAtTime: (value: number, time: number) => unknown;
}
interface OscillatorLike { type: string; frequency: ParamLike; connect: (node: never) => unknown; start: (when: number) => void; stop: (when: number) => void }
interface GainLike { gain: ParamLike; connect: (node: never) => unknown }
interface AudioContextLike {
  state: string;
  currentTime: number;
  destination: unknown;
  resume: () => Promise<void>;
  createOscillator: () => OscillatorLike;
  createGain: () => GainLike;
}
export interface AlarmEnvironment {
  AudioContext?: new () => AudioContextLike;
  navigator?: { vibrate?: (pattern: number | number[]) => boolean; audioSession?: { type: string } };
}

const CYCLE_MS = 1600;
// Two short beeps, the second higher: heard over a hood, never mistaken for a notification.
const BEEPS = [{ hz: 880, after: 0 }, { hz: 1320, after: 0.22 }] as const;
const BEEP_S = 0.16;
const VOLUME = 0.6;
const SILENT = 0.0001;
const VIBRATION = [200, 100, 200];

/**
 * V11-03 E5 — the end of a timer, heard: Web Audio beeps, no sound file. Vibrates where the device
 * can (never on an iPhone). While ringing, the audio session plays through the silent switch
 * (Safari 17+), then is given back.
 */
export function createKitchenAlarm(env: AlarmEnvironment): KitchenAlarm {
  let context: AudioContextLike | null = null, broken = false;
  let cycle: ReturnType<typeof setInterval> | null = null;

  const audio = (): AudioContextLike | null => {
    if (context || broken || !env.AudioContext) return context;
    try { context = new env.AudioContext(); } catch { broken = true; }
    return context;
  };
  const prime = () => {
    const ctx = audio();
    if (ctx && ctx.state !== 'running') void ctx.resume().catch(() => undefined);
  };
  const beep = (ctx: AudioContextLike, at: number, hz: number) => {
    const oscillator = ctx.createOscillator(), volume = ctx.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(hz, at);
    volume.gain.setValueAtTime(SILENT, at);
    volume.gain.exponentialRampToValueAtTime(VOLUME, at + 0.01);
    volume.gain.exponentialRampToValueAtTime(SILENT, at + BEEP_S);
    oscillator.connect(volume as never);
    volume.connect(ctx.destination as never);
    oscillator.start(at);
    oscillator.stop(at + BEEP_S + 0.02);
  };
  const vibrate = (pattern: number | number[]) => {
    try { env.navigator?.vibrate?.(pattern); } catch { /* No vibration: the sound and the banner remain. */ }
  };
  const audioSession = (type: 'playback' | 'auto') => {
    const session = env.navigator?.audioSession;
    if (!session) return;
    try { session.type = type; } catch { /* Older Safari: the silent switch mutes the sound. */ }
  };
  const ring = () => {
    const ctx = context;
    // A context closed or broken by the system must not throw from the alarm: the banner remains.
    try { if (ctx?.state === 'running') BEEPS.forEach(({ hz, after }) => beep(ctx, ctx.currentTime + after, hz)); } catch { /* No sound this time. */ }
    vibrate(VIBRATION);
  };

  return {
    prime,
    start() {
      if (cycle) return;
      audioSession('playback');
      prime();
      ring();
      cycle = setInterval(ring, CYCLE_MS);
    },
    stop() {
      if (!cycle) return;
      clearInterval(cycle);
      cycle = null;
      vibrate(0);
      audioSession('auto');
    },
    sound() {
      if (broken || !env.AudioContext) return 'unavailable';
      return context?.state === 'running' ? 'ready' : 'locked';
    },
  };
}

function browserEnvironment(): AlarmEnvironment {
  if (typeof window === 'undefined') return {};
  // Safari before 14.1 names it webkitAudioContext.
  const scope = window as unknown as { AudioContext?: AlarmEnvironment['AudioContext']; webkitAudioContext?: AlarmEnvironment['AudioContext']; navigator: AlarmEnvironment['navigator'] };
  return { AudioContext: scope.AudioContext ?? scope.webkitAudioContext, navigator: scope.navigator };
}

/** The page's one alarm: one audio context, one sound for every timer. */
export const kitchenAlarm: KitchenAlarm = createKitchenAlarm(browserEnvironment());
