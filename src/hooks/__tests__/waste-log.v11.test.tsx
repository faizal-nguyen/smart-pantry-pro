// Retrait de l'ancienne interface (2026-12-12) : ces garde-fous n'étaient vérifiés qu'à travers l'ancien écran
// « Mes analyses » ; la nouvelle section des pertes (LossesSection) simule le crochet. On le teste donc seul.
import { act, renderHook, waitFor } from '@testing-library/react';
import { useWasteLog } from '../useWasteLog';
import { dispatchAgentDbChanged } from '@/lib/agentEvents';
import { deleteWasteEvent, readWasteLog } from '@/services/wasteLog';
import type { WasteEvent } from '@/lib/wasteSummary';

const OWNER = '00000000-0000-4000-8000-000000000001';
jest.mock('../useAuthenticatedUser', () => ({ useAuthenticatedUser: () => ({ id: '00000000-0000-4000-8000-000000000001' }) }));
jest.mock('@/services/wasteLog', () => ({ readWasteLog: jest.fn(), deleteWasteEvent: jest.fn() }));
const read = jest.mocked(readWasteLog);
const remove = jest.mocked(deleteWasteEvent);

const waste = (id: string): WasteEvent => ({
  id, product_name: `Produit ${id}`, category: 'Légumes', quantity: 1, unit_type: 'pièce', reason: 'expired', notes: null,
  estimated_cost_eur: null, occurred_at: '2026-11-24T10:00:00Z',
});
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((ok, ko) => { resolve = ok; reject = ko; });
  return { promise, resolve, reject };
}
const ids = (events: WasteEvent[]) => events.map(event => event.id);

beforeEach(() => {
  read.mockReset().mockResolvedValue([]);
  remove.mockReset().mockResolvedValue(undefined);
});

test('pendant la lecture, rien ne passe pour « aucune perte » ; puis les déclarations du compte', async () => {
  const first = deferred<WasteEvent[]>();
  read.mockReturnValueOnce(first.promise);
  const { result } = renderHook(() => useWasteLog());
  expect(result.current).toMatchObject({ status: 'loading', events: [] });
  expect(read).toHaveBeenCalledWith(OWNER);
  await act(async () => first.resolve([waste('w1'), waste('w2')]));
  expect(result.current.status).toBe('ready');
  expect(ids(result.current.events)).toEqual(['w1', 'w2']);
});

test('une lecture ratée est une erreur sans chiffres ; réessayer repasse par le chargement jusqu’à la réponse', async () => {
  read.mockRejectedValueOnce(new Error('réseau'));
  const { result } = renderHook(() => useWasteLog());
  await waitFor(() => expect(result.current.status).toBe('error'));
  expect(result.current.events).toEqual([]);
  const again = deferred<WasteEvent[]>();
  read.mockReturnValueOnce(again.promise);
  let retried!: Promise<void>;
  act(() => { retried = result.current.retry(); });
  expect(result.current.status).toBe('loading');
  await act(async () => { again.resolve([waste('w1')]); await retried; });
  expect(result.current.status).toBe('ready');
  expect(ids(result.current.events)).toEqual(['w1']);
});

test('une lecture lancée avant une suppression ne fait pas revenir la ligne : la lecture d’après l’emporte', async () => {
  read.mockResolvedValueOnce([waste('w1'), waste('w2')]);
  const { result } = renderHook(() => useWasteLog());
  await waitFor(() => expect(result.current.status).toBe('ready'));
  // Une déclaration faite ailleurs lance une relecture discrète, encore sans réponse.
  const stale = deferred<WasteEvent[]>();
  const fresh = deferred<WasteEvent[]>();
  read.mockReturnValueOnce(stale.promise).mockReturnValueOnce(fresh.promise);
  act(() => dispatchAgentDbChanged(['food_waste_events']));
  // Discrète : les chiffres restent affichés pendant la relecture.
  expect(ids(result.current.events)).toEqual(['w1', 'w2']);
  await act(async () => { await result.current.remove('w1'); });
  expect(remove).toHaveBeenCalledWith(OWNER, 'w1');
  expect(ids(result.current.events)).toEqual(['w2']);
  // L'ancienne réponse, qui contient encore w1, arrive après : elle est ignorée.
  await act(async () => stale.resolve([waste('w1'), waste('w2')]));
  expect(ids(result.current.events)).toEqual(['w2']);
  await act(async () => fresh.resolve([waste('w2'), waste('w3')]));
  expect(ids(result.current.events)).toEqual(['w2', 'w3']);
});

test('un rafraîchissement raté est signalé plutôt que de laisser des chiffres peut-être périmés', async () => {
  read.mockResolvedValueOnce([waste('w1')]);
  const { result } = renderHook(() => useWasteLog());
  await waitFor(() => expect(result.current.status).toBe('ready'));
  read.mockRejectedValueOnce(new Error('réseau'));
  act(() => dispatchAgentDbChanged(['food_waste_events']));
  await waitFor(() => expect(result.current.status).toBe('error'));
  expect(result.current.events).toEqual([]);
});

test('un changement d’une autre table ne relit pas les pertes', async () => {
  const { result } = renderHook(() => useWasteLog());
  await waitFor(() => expect(result.current.status).toBe('ready'));
  act(() => dispatchAgentDbChanged(['inventory']));
  expect(read).toHaveBeenCalledTimes(1);
});

test('une suppression ratée est rejetée et garde la déclaration', async () => {
  read.mockResolvedValueOnce([waste('w1')]);
  const { result } = renderHook(() => useWasteLog());
  await waitFor(() => expect(result.current.status).toBe('ready'));
  remove.mockRejectedValueOnce(new Error('refus'));
  await act(async () => { await expect(result.current.remove('w1')).rejects.toThrow('refus'); });
  expect(ids(result.current.events)).toEqual(['w1']);
  expect(read).toHaveBeenCalledTimes(1);
});
