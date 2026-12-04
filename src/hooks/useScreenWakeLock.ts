import { useCallback, useEffect, useRef, useState } from 'react';

/** off: not wanted, or not asked yet; unsupported: no API on this device; refused: asked, not granted or taken back. */
export type ScreenWakeLockState = 'off' | 'unsupported' | 'active' | 'refused';

export interface ScreenWakeLock {
  state: ScreenWakeLockState;
  /** Asks again; call it from a gesture (« Garder l'écran allumé »). */
  retry: () => void;
}

interface WakeLockSentinelLike {
  released: boolean;
  release: () => Promise<void>;
  addEventListener: (type: 'release', listener: () => void) => void;
}
interface WakeLockLike { request: (type: 'screen') => Promise<WakeLockSentinelLike> }

function wakeLockApi(): WakeLockLike | null {
  if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) return null;
  const api = (navigator as Navigator & { wakeLock?: WakeLockLike }).wakeLock;
  return api && typeof api.request === 'function' ? api : null;
}

const pageHidden = () => typeof document !== 'undefined' && document.visibilityState === 'hidden';
const releaseQuietly = (lock: WakeLockSentinelLike) => { if (!lock.released) void lock.release().catch(() => undefined); };

/**
 * V11-03 E5 — keeps the screen on while `wanted`, where the device allows it (Screen Wake Lock).
 * Asked only while the page is shown, and asked again when it comes back: the browser takes the
 * lock back from a hidden page. A lock taken back while the page is shown (battery saver) is said
 * as refused. A lock granted after the page stopped wanting it is released at once.
 */
export function useScreenWakeLock(wanted: boolean): ScreenWakeLock {
  const [status, setStatus] = useState<'idle' | 'active' | 'refused'>('idle');
  const lock = useRef<WakeLockSentinelLike | null>(null);
  // Each start and stop opens a new generation: an answer from an older one is stale.
  const generation = useRef(0), asking = useRef<number | null>(null), wantedNow = useRef(wanted);

  const acquire = useCallback(async () => {
    const api = wakeLockApi();
    if (!api || !wantedNow.current || pageHidden()) return;
    if (lock.current && !lock.current.released) return;
    const ticket = generation.current;
    if (asking.current === ticket) return;
    asking.current = ticket;
    try {
      const granted = await api.request('screen');
      if (ticket !== generation.current) { releaseQuietly(granted); return; }
      lock.current = granted;
      granted.addEventListener('release', () => {
        if (lock.current !== granted) return;
        lock.current = null;
        // Hidden: the browser always takes it back, asked again on return. Shown: the phone refused it.
        if (!pageHidden()) setStatus('refused');
      });
      setStatus('active');
    } catch {
      if (ticket === generation.current) setStatus('refused');
    } finally {
      if (asking.current === ticket) asking.current = null;
    }
  }, []);

  useEffect(() => {
    wantedNow.current = wanted;
    if (!wanted || !wakeLockApi()) return;
    const onVisibility = () => { if (!pageHidden()) void acquire(); };
    void acquire();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      generation.current += 1;
      const held = lock.current;
      lock.current = null;
      if (held) releaseQuietly(held);
      setStatus('idle');
    };
  }, [wanted, acquire]);

  const retry = useCallback(() => { void acquire(); }, [acquire]);
  const state: ScreenWakeLockState = !wanted ? 'off' : !wakeLockApi() ? 'unsupported' : status === 'idle' ? 'off' : status;
  return { state, retry };
}
