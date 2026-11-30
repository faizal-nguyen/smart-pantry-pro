import { useCallback, useEffect, useReducer, useRef } from 'react';
import { applyStep, type StockStep } from '@/lib/stockSteps';

/** The pause after the last step before the correction leaves (V11-05 E5). */
export const STEP_DELAY_MS = 1500;
const CHANGED_ELSEWHERE = 'Ce lot a changé ailleurs : la quantité affichée est la sienne. Refais ton geste si besoin.';

interface SteppedLot { id: string; quantity: number }
interface StockStepsOptions {
  /** Writes the lot's new quantity in one adjust_inventory, on the version read. */
  save: (id: string, quantity: number) => Promise<{ command_id: string }>;
  refetch: () => Promise<unknown>;
  onConfirmed: (commandId: string) => void;
  onRefused: (message: string) => void;
  delayMs?: number;
}

const isConflict = (failure: unknown) => (failure as { code?: string } | null)?.code === 'CONFLICT';

/**
 * V11-05 E5 — quick steps on stock rows. Each step shows at once; after a pause the lot's new
 * quantity leaves in one correction. Lots are written one after the other (the stock hook takes
 * one write at a time). A lot changed elsewhere is read again and the step is not replayed.
 */
export function useStockSteps({ save, refetch, onConfirmed, onRefused, delayMs = STEP_DELAY_MS }: StockStepsOptions) {
  const values = useRef(new Map<string, number>());
  const confirmed = useRef(new Map<string, number>());
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const queue = useRef<Promise<void>>(Promise.resolve());
  const latest = useRef({ save, refetch, onConfirmed, onRefused });
  latest.current = { save, refetch, onConfirmed, onRefused };
  const [, render] = useReducer((count: number) => count + 1, 0);

  useEffect(() => {
    const pendingTimers = timers.current;
    return () => pendingTimers.forEach(clearTimeout);
  }, []);

  const forget = (id: string) => { values.current.delete(id); confirmed.current.delete(id); };

  const write = useCallback(async (id: string) => {
    const value = values.current.get(id);
    if (value === undefined) return;
    if (value === confirmed.current.get(id)) { forget(id); render(); return; }
    try {
      const result = await latest.current.save(id, value);
      // A step pressed during the write stays pending and leaves after it, from the confirmed value.
      if (values.current.get(id) === value) forget(id); else confirmed.current.set(id, value);
      latest.current.onConfirmed(result.command_id);
    } catch (failure) {
      forget(id);
      const timer = timers.current.get(id);
      if (timer) { clearTimeout(timer); timers.current.delete(id); }
      if (isConflict(failure)) {
        await latest.current.refetch().catch(() => undefined);
        latest.current.onRefused(CHANGED_ELSEWHERE);
      } else {
        latest.current.onRefused(failure instanceof Error ? failure.message : 'Correction non confirmée.');
      }
    } finally {
      render();
    }
  }, []);

  const step = useCallback((lot: SteppedLot, kind: StockStep) => {
    const current = values.current.get(lot.id) ?? lot.quantity;
    if (!confirmed.current.has(lot.id)) confirmed.current.set(lot.id, lot.quantity);
    values.current.set(lot.id, applyStep(current, kind));
    clearTimeout(timers.current.get(lot.id));
    timers.current.set(lot.id, setTimeout(() => {
      timers.current.delete(lot.id);
      queue.current = queue.current.then(() => write(lot.id));
    }, delayMs));
    render();
  }, [delayMs, write]);

  return {
    step,
    /** The quantity to show: the one stepped to, or the lot's. */
    shown: (lot: SteppedLot) => values.current.get(lot.id) ?? lot.quantity,
    isPending: (id: string) => values.current.has(id),
  };
}
