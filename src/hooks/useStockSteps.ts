import { useCallback, useEffect, useReducer, useRef } from 'react';
import { applyStep, type StockStep } from '@/lib/stockSteps';
import { isRolledBackStatus } from '@/lib/apiError';

/** The pause after the last step before the correction leaves (V11-05 E5). */
export const STEP_DELAY_MS = 1500;
const CHANGED_ELSEWHERE = 'Ce lot a changé ailleurs : la quantité affichée est la sienne. Refais ton geste si besoin.';
const UNKNOWN_OUTCOME = 'La correction de ce lot n’est pas confirmée : renvoie-la quand la connexion revient.';

interface SteppedLot { id: string; quantity: number; stock_version?: number }
interface StepWrite { command_id: string; changes?: Array<{ id: string; stock_version: number }> }
interface StockStepsOptions {
  /** Writes the lot's new quantity in one adjust_inventory, on the version given. */
  save: (id: string, quantity: number, expectedVersion: number) => Promise<StepWrite>;
  refetch: () => Promise<unknown>;
  onConfirmed: (commandId: string) => void;
  onRefused: (message: string) => void;
  delayMs?: number;
}

const isConflict = (failure: unknown) => (failure as { code?: string } | null)?.code === 'CONFLICT';
/**
 * A failure of the API itself (it carries an HTTP status, 0 when the network is down) whose outcome is
 * unknown: the saved intention stays, to be sent again as it was. A local refusal has no status.
 */
const outcomeUnknown = (failure: unknown) => {
  const { status, code } = (failure ?? {}) as { status?: unknown; code?: string };
  return typeof status === 'number' && !isRolledBackStatus(status, code);
};

/**
 * V11-05 E5 — quick steps on stock rows. Each step shows at once; after a pause the lot's new
 * quantity leaves in one correction, on the version read at the first step, so a change made
 * elsewhere meanwhile is refused, read again, and never overwritten. Lots are written one after
 * the other (the stock hook takes one write at a time). `flush` sends every waiting step at once:
 * the page calls it before any other write of the stock. Leaving the page sends them too.
 */
export function useStockSteps({ save, refetch, onConfirmed, onRefused, delayMs = STEP_DELAY_MS }: StockStepsOptions) {
  const values = useRef(new Map<string, number>());
  const confirmed = useRef(new Map<string, number>());
  const versions = useRef(new Map<string, number>());
  const failed = useRef(new Set<string>());
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const queue = useRef<Promise<void>>(Promise.resolve());
  const latest = useRef({ save, refetch, onConfirmed, onRefused });
  latest.current = { save, refetch, onConfirmed, onRefused };
  const [, render] = useReducer((count: number) => count + 1, 0);

  const forget = (id: string) => { values.current.delete(id); confirmed.current.delete(id); versions.current.delete(id); failed.current.delete(id); };
  const stopTimer = (id: string) => {
    const timer = timers.current.get(id);
    if (timer) { clearTimeout(timer); timers.current.delete(id); }
  };

  const write = useCallback(async (id: string) => {
    const value = values.current.get(id), version = versions.current.get(id);
    if (value === undefined || version === undefined) return;
    if (value === confirmed.current.get(id)) { forget(id); render(); return; }
    try {
      const result = await latest.current.save(id, value, version);
      failed.current.delete(id);
      // A step pressed during the write stays waiting and leaves after it, on the version it gave.
      if (values.current.get(id) === value) forget(id);
      else {
        confirmed.current.set(id, value);
        versions.current.set(id, result.changes?.find(change => change.id === id)?.stock_version ?? version + 1);
      }
      latest.current.onConfirmed(result.command_id);
    } catch (failure) {
      stopTimer(id);
      if (outcomeUnknown(failure)) {
        // The value sent is kept as it was: sent again, its saved intention replays the same command.
        values.current.set(id, value);
        failed.current.add(id);
        latest.current.onRefused(UNKNOWN_OUTCOME);
      } else {
        forget(id);
        if (isConflict(failure)) {
          await latest.current.refetch().catch(() => undefined);
          latest.current.onRefused(CHANGED_ELSEWHERE);
        } else {
          latest.current.onRefused(failure instanceof Error ? failure.message : 'Correction non confirmée.');
        }
      }
    } finally {
      render();
    }
  }, []);

  const enqueue = useCallback((id: string) => {
    queue.current = queue.current.then(() => write(id));
    return queue.current;
  }, [write]);

  const step = useCallback((lot: SteppedLot, kind: StockStep) => {
    if (failed.current.has(lot.id)) return;
    if (!values.current.has(lot.id)) {
      confirmed.current.set(lot.id, lot.quantity);
      versions.current.set(lot.id, lot.stock_version ?? 0);
    }
    values.current.set(lot.id, applyStep(values.current.get(lot.id) ?? lot.quantity, kind));
    stopTimer(lot.id);
    timers.current.set(lot.id, setTimeout(() => { timers.current.delete(lot.id); void enqueue(lot.id); }, delayMs));
    render();
  }, [delayMs, enqueue]);

  /** Sends every waiting step now; resolves once they, and any write under way, are done. */
  const flush = useCallback(() => {
    for (const id of [...timers.current.keys()]) { stopTimer(id); void enqueue(id); }
    return queue.current;
  }, [enqueue]);

  const retry = useCallback((id: string) => {
    if (!failed.current.delete(id)) return;
    render();
    void enqueue(id);
  }, [enqueue]);

  // Leaving the page sends what waits, instead of dropping a step already shown.
  useEffect(() => () => { void flush(); }, [flush]);

  const hasPending = values.current.size > 0;
  // Closing the tab cannot wait for a write: the browser asks first.
  useEffect(() => {
    if (!hasPending) return undefined;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [hasPending]);

  return {
    step,
    flush,
    retry,
    hasPending,
    /** The quantity to show: the one stepped to, or the lot's. */
    shown: (lot: SteppedLot) => values.current.get(lot.id) ?? lot.quantity,
    isPending: (id: string) => values.current.has(id),
    /** The correction sent has no known outcome: shown as sent, to send again. */
    isFailed: (id: string) => failed.current.has(id),
  };
}
