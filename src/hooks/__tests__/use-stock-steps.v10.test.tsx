import { act, renderHook } from '@testing-library/react';
import { ApiError } from '@/lib/apiError';
import { useStockSteps } from '../useStockSteps';

const RICE = { id: 'rice', quantity: 2, unit: 'paquet', stock_version: 3 };
const FLOUR = { id: 'flour', quantity: 500, unit: 'g', stock_version: 7 };
const confirmed = (id: string, version: number) => ({ command_id: `cmd-${id}-${version}`, changes: [{ id, stock_version: version }] });
const options = () => ({
  save: jest.fn(async (id: string, _quantity: number, version: number) => confirmed(id, version + 1)),
  refetch: jest.fn(async () => undefined),
  onConfirmed: jest.fn(),
  onRefused: jest.fn(),
});
beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });
/** Moves the clock, then lets the queued writes and their replies settle. */
const flush = async (ms = 1500) => { await act(async () => { jest.advanceTimersByTime(ms); for (let tick = 0; tick < 10; tick += 1) await Promise.resolve(); }); };
const settle = async () => { await act(async () => { for (let tick = 0; tick < 10; tick += 1) await Promise.resolve(); }); };

test('steps show at once, then leave together as one correction after a pause', async () => {
  const given = options();
  const { result } = renderHook(() => useStockSteps(given));
  act(() => { result.current.step(RICE, 'plus'); result.current.step(RICE, 'plus'); });
  act(() => { jest.advanceTimersByTime(1000); result.current.step(RICE, 'plus'); });
  expect(result.current.shown(RICE)).toBe(5);
  expect(result.current.isPending(RICE.id)).toBe(true);
  expect(result.current.hasPending).toBe(true);
  await flush(1499);
  expect(given.save).not.toHaveBeenCalled();
  await flush(1);
  expect(given.save).toHaveBeenCalledTimes(1);
  expect(given.save).toHaveBeenCalledWith('rice', 5, 3);
  expect(given.onConfirmed).toHaveBeenCalledWith('cmd-rice-4');
  expect(result.current.isPending(RICE.id)).toBe(false);
});

// Review 2026-11-30: the version was read when sending, so a change made elsewhere meanwhile was overwritten.
test('the version is the one of the first step: a lot read again meanwhile is still checked against it', async () => {
  const given = options();
  const { result } = renderHook(() => useStockSteps(given));
  act(() => { result.current.step(RICE, 'plus'); });
  act(() => { result.current.step({ ...RICE, quantity: 10, stock_version: 5 }, 'plus'); });
  await flush();
  expect(given.save).toHaveBeenCalledWith('rice', 4, 3);
});

test('steps that cancel out send nothing', async () => {
  const given = options();
  const { result } = renderHook(() => useStockSteps(given));
  act(() => { result.current.step(RICE, 'plus'); result.current.step(RICE, 'minus'); });
  await flush();
  expect(given.save).not.toHaveBeenCalled();
  expect(result.current.isPending(RICE.id)).toBe(false);
});

test('two lots are written one after the other, never together', async () => {
  const given = options();
  let release: () => void = () => undefined;
  given.save.mockImplementationOnce(() => new Promise(resolve => { release = () => resolve(confirmed('rice', 4)); }));
  const { result } = renderHook(() => useStockSteps(given));
  act(() => { result.current.step(RICE, 'minus'); result.current.step(FLOUR, 'half'); });
  await flush();
  expect(given.save).toHaveBeenCalledTimes(1);
  expect(given.save).toHaveBeenLastCalledWith('rice', 1, 3);
  await act(async () => { release(); for (let tick = 0; tick < 10; tick += 1) await Promise.resolve(); });
  await settle();
  expect(given.save).toHaveBeenCalledTimes(2);
  expect(given.save).toHaveBeenLastCalledWith('flour', 250, 7);
});

test('a lot changed elsewhere is read again and the step is not replayed', async () => {
  const given = options();
  given.save.mockRejectedValueOnce(new ApiError('Le stock ou l’achat a changé.', { status: 409, code: 'CONFLICT' }));
  const { result } = renderHook(() => useStockSteps(given));
  act(() => { result.current.step(FLOUR, 'empty'); });
  await flush();
  await settle();
  expect(given.refetch).toHaveBeenCalledTimes(1);
  expect(given.onRefused).toHaveBeenCalledWith('Ce lot a changé ailleurs : la quantité affichée est la sienne. Refais ton geste si besoin.');
  expect(given.save).toHaveBeenCalledTimes(1);
  expect(result.current.shown(FLOUR)).toBe(500);
  expect(result.current.isPending(FLOUR.id)).toBe(false);
});

test('a refusal that wrote nothing says why and shows the confirmed value again', async () => {
  const given = options();
  given.save.mockRejectedValueOnce(new Error('Une modification du stock est déjà en cours.'));
  const { result } = renderHook(() => useStockSteps(given));
  act(() => { result.current.step(RICE, 'plus'); });
  await flush();
  await settle();
  expect(given.onRefused).toHaveBeenCalledWith('Une modification du stock est déjà en cours.');
  expect(given.refetch).not.toHaveBeenCalled();
  expect(result.current.shown(RICE)).toBe(2);
});

// Review 2026-11-30: a lost reply kept the saved intention, and every later step of the lot was refused.
test('an outcome unknown keeps the value waiting, to send again as it was', async () => {
  const given = options();
  given.save.mockRejectedValueOnce(new ApiError('Connexion interrompue.', { status: 0 }));
  const { result } = renderHook(() => useStockSteps(given));
  act(() => { result.current.step(RICE, 'plus'); });
  await flush();
  await settle();
  expect(given.onRefused).toHaveBeenCalledWith('La correction de ce lot n’est pas confirmée : renvoie-la quand la connexion revient.');
  expect(result.current.shown(RICE)).toBe(3);
  expect(result.current.isFailed(RICE.id)).toBe(true);
  act(() => { result.current.step(RICE, 'plus'); });
  expect(result.current.shown(RICE)).toBe(3);
  await act(async () => { result.current.retry(RICE.id); for (let tick = 0; tick < 10; tick += 1) await Promise.resolve(); });
  expect(given.save).toHaveBeenCalledTimes(2);
  expect(given.save).toHaveBeenLastCalledWith('rice', 3, 3);
  expect(result.current.isFailed(RICE.id)).toBe(false);
});

test('a step pressed while its lot is being written leaves after it, on the version that write gave', async () => {
  const given = options();
  let release: () => void = () => undefined;
  given.save.mockImplementationOnce(() => new Promise(resolve => { release = () => resolve(confirmed('rice', 4)); }));
  const { result } = renderHook(() => useStockSteps(given));
  act(() => { result.current.step(RICE, 'plus'); });
  await flush();
  act(() => { result.current.step(RICE, 'plus'); });
  expect(result.current.shown(RICE)).toBe(4);
  await act(async () => { release(); for (let tick = 0; tick < 10; tick += 1) await Promise.resolve(); });
  expect(result.current.isPending(RICE.id)).toBe(true);
  await flush();
  await settle();
  expect(given.save).toHaveBeenLastCalledWith('rice', 4, 4);
});

// Review 2026-11-30: another write could land between a step and its pause, then be overwritten by it.
test('flush sends every waiting step at once, and resolves once they are written', async () => {
  const given = options();
  const { result } = renderHook(() => useStockSteps(given));
  act(() => { result.current.step(RICE, 'plus'); result.current.step(FLOUR, 'half'); });
  let done = false;
  await act(async () => { await result.current.flush().then(() => { done = true; }); });
  expect(done).toBe(true);
  expect(given.save.mock.calls.map(call => call[0])).toEqual(['rice', 'flour']);
  await flush();
  expect(given.save).toHaveBeenCalledTimes(2);
});

test('leaving the page sends the waiting steps instead of dropping them', async () => {
  const given = options();
  const { result, unmount } = renderHook(() => useStockSteps(given));
  act(() => { result.current.step(RICE, 'plus'); });
  unmount();
  await settle();
  expect(given.save).toHaveBeenCalledWith('rice', 3, 3);
});
