// Retrait de l'ancienne interface (2026-12-12) : les mesures du stock n'étaient vérifiées qu'à travers l'ancien
// écran « Mes analyses » ; la nouvelle (StockMeasures) simule le crochet. On le teste donc seul.
import { act, renderHook } from '@testing-library/react';
import { useStockInsights } from '../useStockInsights';

interface InventoryState { loading: boolean; error: Error | null; inventory: { id: string; quantity: number; expiry_date: string | null }[] }
const state: InventoryState = { loading: false, error: null, inventory: [] };
const refetchInventory = jest.fn();
jest.mock('../useInventory', () => ({ useInventory: () => ({ ...state, refetchInventory }) }));

const lot = (id: string, quantity: number, expiry_date: string | null) => ({ id, quantity, expiry_date });

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date('2026-11-25T10:00:00+01:00'));
  Object.assign(state, { loading: false, error: null, inventory: [] });
  refetchInventory.mockReset().mockResolvedValue(undefined);
});
afterEach(() => jest.useRealTimers());

test('pendant la lecture du stock, aucune mesure ne passe pour zéro', () => {
  state.loading = true;
  const { result } = renderHook(() => useStockInsights());
  expect(result.current).toMatchObject({ status: 'loading', insights: null });
});

test('les lots lus donnent leurs mesures sur la fenêtre de sept jours, lots vides exclus', () => {
  state.inventory = [lot('a', 1, '2026-11-26'), lot('b', 2, '2026-12-02'), lot('c', 1, '2026-12-03'), lot('d', 1, null), lot('e', 1, '2026-11-20'), lot('f', 0, '2026-11-26')];
  const { result } = renderHook(() => useStockInsights());
  expect(result.current.status).toBe('ready');
  expect(result.current.insights).toEqual({ lotsInStock: 5, expiringSoon: 2, undatedLots: 1, expiredLots: 1, horizon: '2026-12-02' });
});

test('une lecture ratée est une erreur ; réessayer reste en chargement jusqu’à la réponse', async () => {
  state.error = new Error('réseau');
  const { result } = renderHook(() => useStockInsights());
  expect(result.current).toMatchObject({ status: 'error', insights: null });
  let answer!: () => void;
  refetchInventory.mockReturnValueOnce(new Promise<void>(resolve => { answer = resolve; }));
  let retried!: Promise<void>;
  // `fetchInventory` efface l'erreur sans repasser par `loading` : le crochet reste en chargement lui-même.
  act(() => { retried = result.current.retry(); state.error = null; });
  expect(result.current).toMatchObject({ status: 'loading', insights: null });
  await act(async () => { answer(); await retried; });
  expect(result.current.status).toBe('ready');
});

test('une page restée ouverte après minuit déplace sa fenêtre au nouveau jour', () => {
  state.inventory = [lot('a', 1, '2026-12-03')];
  const { result } = renderHook(() => useStockInsights());
  expect(result.current.insights).toMatchObject({ expiringSoon: 0, horizon: '2026-12-02' });
  act(() => { jest.setSystemTime(new Date('2026-11-26T00:05:00+01:00')); jest.advanceTimersByTime(60_000); });
  expect(result.current.insights).toMatchObject({ expiringSoon: 1, horizon: '2026-12-03' });
});
