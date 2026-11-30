import { act, renderHook } from '@testing-library/react';
import { useStockSteps } from '../useStockSteps';

const RICE = { id: 'rice', quantity: 2, unit: 'paquet' };
const FLOUR = { id: 'flour', quantity: 500, unit: 'g' };
const options = () => ({
  save: jest.fn(async (_id: string, _quantity: number) => ({ command_id: 'cmd-1' })),
  refetch: jest.fn(async () => undefined),
  onConfirmed: jest.fn(),
  onRefused: jest.fn(),
});
beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });
/** Moves the clock, then lets the queued writes and their replies settle. */
const flush = async (ms = 1500) => { await act(async () => { jest.advanceTimersByTime(ms); for (let tick = 0; tick < 10; tick += 1) await Promise.resolve(); }); };

test('steps show at once, then leave together as one correction after a pause', async () => {
  const given = options();
  const { result } = renderHook(() => useStockSteps(given));
  act(() => { result.current.step(RICE, 'plus'); result.current.step(RICE, 'plus'); });
  act(() => { jest.advanceTimersByTime(1000); result.current.step(RICE, 'plus'); });
  expect(result.current.shown(RICE)).toBe(5);
  expect(result.current.isPending(RICE.id)).toBe(true);
  await flush(1499);
  expect(given.save).not.toHaveBeenCalled();
  await flush(1);
  expect(given.save).toHaveBeenCalledTimes(1);
  expect(given.save).toHaveBeenCalledWith('rice', 5);
  expect(given.onConfirmed).toHaveBeenCalledWith('cmd-1');
  expect(result.current.isPending(RICE.id)).toBe(false);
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
  given.save.mockImplementationOnce(() => new Promise(resolve => { release = () => resolve({ command_id: 'cmd-rice' }); }));
  const { result } = renderHook(() => useStockSteps(given));
  act(() => { result.current.step(RICE, 'minus'); result.current.step(FLOUR, 'half'); });
  await flush();
  expect(given.save).toHaveBeenCalledTimes(1);
  expect(given.save).toHaveBeenLastCalledWith('rice', 1);
  await act(async () => { release(); for (let tick = 0; tick < 10; tick += 1) await Promise.resolve(); });
  await flush(0);
  expect(given.save).toHaveBeenCalledTimes(2);
  expect(given.save).toHaveBeenLastCalledWith('flour', 250);
});

test('a lot changed elsewhere is read again and the step is not replayed', async () => {
  const given = options();
  given.save.mockRejectedValueOnce(Object.assign(new Error('Le stock ou l’achat a changé.'), { code: 'CONFLICT', status: 409 }));
  const { result } = renderHook(() => useStockSteps(given));
  act(() => { result.current.step(FLOUR, 'empty'); });
  await flush();
  await flush(0);
  expect(given.refetch).toHaveBeenCalledTimes(1);
  expect(given.onRefused).toHaveBeenCalledWith('Ce lot a changé ailleurs : la quantité affichée est la sienne. Refais ton geste si besoin.');
  expect(given.save).toHaveBeenCalledTimes(1);
  expect(result.current.shown(FLOUR)).toBe(500);
  expect(result.current.isPending(FLOUR.id)).toBe(false);
});

test('another refusal says why and shows the confirmed value again', async () => {
  const given = options();
  given.save.mockRejectedValueOnce(new Error('Une modification du stock est déjà en cours.'));
  const { result } = renderHook(() => useStockSteps(given));
  act(() => { result.current.step(RICE, 'plus'); });
  await flush();
  await flush(0);
  expect(given.onRefused).toHaveBeenCalledWith('Une modification du stock est déjà en cours.');
  expect(given.refetch).not.toHaveBeenCalled();
  expect(result.current.shown(RICE)).toBe(2);
});

test('a step pressed while its lot is being written leaves after it, from the new value', async () => {
  const given = options();
  let release: () => void = () => undefined;
  given.save.mockImplementationOnce(() => new Promise(resolve => { release = () => resolve({ command_id: 'cmd-1' }); }));
  const { result } = renderHook(() => useStockSteps(given));
  act(() => { result.current.step(RICE, 'plus'); });
  await flush();
  act(() => { result.current.step(RICE, 'plus'); });
  expect(result.current.shown(RICE)).toBe(4);
  await act(async () => { release(); for (let tick = 0; tick < 10; tick += 1) await Promise.resolve(); });
  expect(result.current.isPending(RICE.id)).toBe(true);
  await flush();
  await flush(0);
  expect(given.save).toHaveBeenLastCalledWith('rice', 4);
});
