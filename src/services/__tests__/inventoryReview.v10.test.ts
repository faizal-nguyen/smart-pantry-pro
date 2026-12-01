import { ApiError } from '@/lib/api';
import type { StockCommand, StockCommandResult } from '@smart/shared';
import { executeStockCommand, getStockCommandResult, undoStockCommand } from '../stockCommands';
import {
  abandonReview, chooseLot, chooseLots, readReviewProgress, refreshSegment, resumeReview, sendSegment, startReview, undoSegment, type ReviewProgress,
} from '../inventoryReview';

const A = '00000000-0000-4000-8000-000000000001';
const lotId = (n: number) => `20000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const row = (n: number, extra: Record<string, unknown> = {}) => ({ id: lotId(n), product_id: '10000000-0000-4000-8000-000000000001', quantity: 1, unit: 'kg',
  location: 'Placard', expiry_date: null, stock_version: 2, product: { name: `Lot ${String(n).padStart(4, '0')}`, unit_type: 'kg' }, ...extra });
let mockPages: unknown[][] = [];
let mockCurrent: unknown[] = [];
let mockReadFails = false;
const mockRanges: Array<[number, number]> = [];
jest.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => {
  const query: Record<string, unknown> = {};
  let byId = false;
  for (const name of ['select', 'eq', 'order']) query[name] = () => query;
  query.in = () => { byId = true; return query; };
  query.range = (from: number, to: number) => { mockRanges.push([from, to]); return query; };
  query.then = (resolve: (value: unknown) => unknown) => Promise.resolve(byId ? (mockReadFails ? { data: null, error: { message: 'offline' } } : { data: mockCurrent, error: null })
    : { data: mockPages.shift() ?? [], error: null }).then(resolve);
  return query;
} } }));
jest.mock('../stockCommands', () => ({ executeStockCommand: jest.fn(), getStockCommandResult: jest.fn(), undoStockCommand: jest.fn() }));
jest.mock('@/lib/api', () => ({ ApiError: class extends Error { status: number; code: string; constructor(message: string, options: { status: number; code: string }) { super(message); this.status = options.status; this.code = options.code; } } }));
const KEY = `v10-draft:${A}:inventory-review`;
const confirmed = (command: StockCommand, extra: Partial<StockCommandResult> = {}): StockCommandResult =>
  ({ command_id: command.command_id, command_type: 'review_inventory', status: 'confirmed', affected_tables: ['inventory'], ...extra });

async function started(count = 3): Promise<ReviewProgress> {
  mockPages = [Array.from({ length: count }, (_, index) => row(index + 1))];
  return startReview(A);
}
let commandCount = 0;
beforeEach(() => {
  localStorage.clear(); jest.clearAllMocks(); mockPages = []; mockCurrent = []; mockRanges.length = 0; mockReadFails = false;
  Object.defineProperty(crypto, 'randomUUID', { configurable: true, value: () => `40000000-0000-4000-8000-${String(++commandCount).padStart(12, '0')}` });
});

test('the review starts from every lot of the account, page after page until an empty one, its plan frozen on this device', async () => {
  mockPages = [Array.from({ length: 1000 }, (_, index) => row(index + 1)), [row(1001), row(1002, { quantity: 0 })], []];
  const progress = await startReview(A);
  expect(mockRanges).toEqual([[0, 999], [1000, 1999], [1002, 2001]]);
  expect(progress.plan.segments).toHaveLength(Math.ceil(1001 / 20));
  expect(readReviewProgress(A)).toEqual(progress);
  expect(JSON.parse(localStorage.getItem(KEY)!).owner).toBe(A);
});

test('a segment is kept with its command before it is sent; once confirmed, the segment is done', async () => {
  let progress = await started();
  const segment = progress.plan.segments[0];
  progress = chooseLots(A, progress, segment.key, 'keep-rest');
  jest.mocked(executeStockCommand).mockImplementationOnce(async command => {
    expect(readReviewProgress(A)?.pending?.command).toEqual(command);
    return confirmed(command);
  });
  const { progress: after } = await sendSegment(A, progress, segment.key);
  expect(executeStockCommand).toHaveBeenCalledWith(expect.objectContaining({ command_type: 'review_inventory', payload: { items: [
    { id: lotId(1), expected_version: 2, action: 'keep' }, { id: lotId(2), expected_version: 2, action: 'keep' }, { id: lotId(3), expected_version: 2, action: 'keep' }] } }), A);
  expect(after.pending).toBeNull();
  expect(after.confirmed[segment.key]).toEqual({ command_id: expect.any(String) });
  await expect(sendSegment(A, { ...after, chosen: {} }, segment.key)).rejects.toThrow('Choisis une action pour chaque lot de ce segment.');
});

test('a lost reply is checked by its receipt when the review resumes: sent again only when the server never had it', async () => {
  let progress = chooseLots(A, await started(), (await started()).plan.segments[0].key, 'keep-rest');
  const key = progress.plan.segments[0].key;
  jest.mocked(executeStockCommand).mockRejectedValueOnce(new Error('Réseau coupé'));
  await expect(sendSegment(A, progress, key)).rejects.toThrow('Réseau coupé');
  progress = readReviewProgress(A)!;
  const sent = progress.pending!.command;
  await expect(abandonReview(A, progress)).rejects.toThrow('Un segment attend encore sa confirmation');
  jest.mocked(getStockCommandResult).mockRejectedValueOnce(new ApiError('Pas de reçu', { status: 404, code: 'COMMAND_NOT_FOUND' }));
  jest.mocked(executeStockCommand).mockImplementationOnce(async command => confirmed(command));
  progress = await resumeReview(A, progress);
  expect(jest.mocked(executeStockCommand).mock.calls[1][0]).toEqual(sent);
  expect(progress.confirmed[key]).toEqual({ command_id: sent.command_id });
});

test('a segment confirmed then undone elsewhere comes back to review, never taken as confirmed', async () => {
  let progress = await started();
  const key = progress.plan.segments[0].key;
  progress = chooseLots(A, progress, key, 'keep-rest');
  jest.mocked(executeStockCommand).mockRejectedValueOnce(new Error('Réseau coupé'));
  await expect(sendSegment(A, progress, key)).rejects.toThrow();
  progress = readReviewProgress(A)!;
  jest.mocked(getStockCommandResult).mockResolvedValueOnce(confirmed(progress.pending!.command, { reversed_by_command_id: '40000000-0000-4000-8000-000000000009' }));
  mockCurrent = [row(1, { stock_version: 4 }), row(2, { stock_version: 4 }), row(3, { stock_version: 4 })];
  progress = await resumeReview(A, progress);
  expect(progress.confirmed[key]).toBeUndefined();
  expect(progress.pending).toBeNull();
  expect(progress.chosen).toEqual({});
  expect(progress.plan.segments[0].lots.map(lot => lot.version)).toEqual([4, 4, 4]);
});

test('a conflict reads the segment again: only the lots changed since lose their choice and are told; the others keep theirs', async () => {
  let progress = await started();
  const key = progress.plan.segments[0].key;
  progress = chooseLots(A, progress, key, 'keep-rest');
  jest.mocked(executeStockCommand).mockRejectedValueOnce(new ApiError('Conflit', { status: 409, code: 'CONFLICT' }));
  mockCurrent = [row(1), row(2, { stock_version: 5, quantity: 0.5 })];
  await expect(sendSegment(A, progress, key)).rejects.toThrow('2 lots ont changé depuis : vérifie-les, puis confirme de nouveau.');
  progress = readReviewProgress(A)!;
  expect(progress.pending).toBeNull();
  expect(Object.keys(progress.chosen)).toEqual([lotId(1)]);
  expect(progress.drifts).toEqual({ [lotId(2)]: { kind: 'changed', quantity: 0.5, unit: 'kg', location: 'Placard' }, [lotId(3)]: { kind: 'gone' } });
  expect(progress.plan.segments[0].lots.find(lot => lot.id === lotId(2))?.version).toBe(5);
});

test('« Annuler ce segment » undoes it: its lots back to review, on the stock as read after the undo', async () => {
  let progress = await started();
  const key = progress.plan.segments[0].key;
  progress = chooseLots(A, progress, key, 'keep-rest');
  jest.mocked(executeStockCommand).mockImplementationOnce(async command => confirmed(command));
  progress = (await sendSegment(A, progress, key)).progress;
  // A « J'en ai encore » without a location has nothing to restore: the undo leaves its lot as the
  // segment wrote it, and says nothing of it. Its version is the one read after the undo.
  jest.mocked(undoStockCommand).mockResolvedValueOnce({ command_id: 'u', command_type: 'undo_stock', status: 'confirmed', affected_tables: ['inventory'], changes: [] });
  mockCurrent = [row(1, { stock_version: 3 }), row(2, { stock_version: 3 }), row(3, { stock_version: 3 })];
  progress = await undoSegment(A, progress, key);
  expect(undoStockCommand).toHaveBeenCalledWith(expect.any(String));
  expect(progress.confirmed[key]).toBeUndefined();
  expect(progress.chosen).toEqual({});
  expect(progress.plan.segments[0].lots.map(lot => lot.version)).toEqual([3, 3, 3]);
  await abandonReview(A, progress);
  expect(readReviewProgress(A)).toBeNull();
});

test('opening a segment not yet sent tells the lots changed since the plan; a choice settles the mark', async () => {
  let progress = await started();
  const key = progress.plan.segments[0].key;
  progress = chooseLot(A, progress, lotId(1), { action: 'consumed' });
  mockCurrent = [row(1, { stock_version: 3, quantity: 0.4 }), row(2), row(3, { stock_version: 3, location: 'Frigo' })];
  const opened = await refreshSegment(A, progress, key);
  expect(opened.lots.get(lotId(1))?.quantity).toBe(0.4);
  expect(Object.keys(opened.progress.chosen)).toEqual([]);
  expect(opened.progress.drifts).toEqual({ [lotId(1)]: { kind: 'changed', quantity: 0.4, unit: 'kg', location: 'Placard' },
    [lotId(3)]: { kind: 'moved', quantity: 1, unit: 'kg', location: 'Frigo' } });
  expect(readReviewProgress(A)).toEqual(opened.progress);
  // « Le reste : j'en ai encore » leaves out the lots told as changed: each asks for its own choice.
  expect(Object.keys(chooseLots(A, opened.progress, key, 'keep-rest').chosen)).toEqual([lotId(2)]);
  progress = chooseLot(A, opened.progress, lotId(1), { action: 'keep' });
  expect(progress.chosen[lotId(1)]).toEqual({ version: 3, choice: { action: 'keep' } });
  expect(Object.keys(progress.drifts)).toEqual([lotId(3)]);
  // Opened again on the same stock: nothing new to tell, nothing written.
  const before = localStorage.getItem(`v10-draft:${A}:inventory-review`);
  expect((await refreshSegment(A, progress, key)).progress).toEqual(progress);
  expect(localStorage.getItem(`v10-draft:${A}:inventory-review`)).toBe(before);
});

test('a progress kept for another account, or in another shape, is not taken', () => {
  localStorage.setItem(KEY, JSON.stringify({ owner: '00000000-0000-4000-8000-000000000002' }));
  expect(() => readReviewProgress(A)).toThrow('L’inventaire en cours ne peut pas être relu.');
});

// Review 2026-12-01.
test('a lot read twice while the stock grows during the read is planned once', async () => {
  mockPages = [[row(1), row(2)], [row(2), row(3)], []];
  const progress = await startReview(A);
  expect(progress.plan.segments[0].lots.map(lot => lot.id)).toEqual([lotId(1), lotId(2), lotId(3)]);
});

test('a waiting command refused when sent again on resuming waits no more: its lots changed since are told', async () => {
  let progress = chooseLots(A, await started(), 'placard:0', 'keep-rest');
  jest.mocked(executeStockCommand).mockRejectedValueOnce(new Error('Réseau coupé'));
  await expect(sendSegment(A, progress, 'placard:0')).rejects.toThrow('Réseau coupé');
  progress = readReviewProgress(A)!;
  jest.mocked(getStockCommandResult).mockRejectedValueOnce(new ApiError('Pas de reçu', { status: 404, code: 'COMMAND_NOT_FOUND' }));
  jest.mocked(executeStockCommand).mockRejectedValueOnce(new ApiError('Conflit', { status: 409, code: 'CONFLICT' }));
  mockCurrent = [row(1), row(2), row(3, { stock_version: 3 })];
  await expect(resumeReview(A, progress)).rejects.toThrow('Un lot a changé depuis : vérifie-le, puis confirme de nouveau.');
  const stored = readReviewProgress(A)!;
  expect(stored.pending).toBeNull();
  expect(Object.keys(stored.drifts)).toEqual([lotId(3)]);
  await expect(abandonReview(A, stored)).resolves.toBeUndefined();
});

test('a conflict whose lots cannot be read again still clears the waiting command', async () => {
  const progress = chooseLots(A, await started(), 'placard:0', 'keep-rest');
  jest.mocked(executeStockCommand).mockRejectedValueOnce(new ApiError('Conflit', { status: 409, code: 'CONFLICT' }));
  mockReadFails = true;
  await expect(sendSegment(A, progress, 'placard:0')).rejects.toThrow('Ces lots ne peuvent pas être relus. Réessaie.');
  expect(readReviewProgress(A)!.pending).toBeNull();
});

test('a conflict without any lot changed says so, without counting « 0 lots »', async () => {
  const progress = chooseLots(A, await started(), 'placard:0', 'keep-rest');
  jest.mocked(executeStockCommand).mockRejectedValueOnce(new ApiError('Conflit', { status: 409, code: 'CONFLICT' }));
  mockCurrent = [row(1), row(2), row(3)];
  await expect(sendSegment(A, progress, 'placard:0')).rejects.toThrow('Le stock a changé pendant l’envoi : vérifie ce segment, puis confirme de nouveau.');
});

test('a confirmed segment undone since on another device comes back to review when it opens', async () => {
  let progress = chooseLots(A, await started(), 'placard:0', 'keep-rest');
  jest.mocked(executeStockCommand).mockImplementationOnce(async command => confirmed(command));
  progress = (await sendSegment(A, progress, 'placard:0')).progress;
  jest.mocked(getStockCommandResult).mockImplementationOnce(async id => ({ command_id: id, command_type: 'review_inventory', status: 'confirmed',
    affected_tables: ['inventory'], reversed_by_command_id: '40000000-0000-4000-8000-000000000099' }));
  mockCurrent = [row(1, { stock_version: 4 }), row(2, { stock_version: 4 }), row(3, { stock_version: 4 })];
  const opened = await refreshSegment(A, progress, 'placard:0');
  expect(opened.reopened).toBe(true);
  expect(opened.progress.confirmed['placard:0']).toBeUndefined();
  expect(opened.progress.plan.segments[0].lots.map(lot => lot.version)).toEqual([4, 4, 4]);
  expect(readReviewProgress(A)).toEqual(opened.progress);
  // Still confirmed: kept as it is.
  jest.mocked(executeStockCommand).mockImplementationOnce(async command => confirmed(command));
  const again = (await sendSegment(A, chooseLots(A, opened.progress, 'placard:0', 'keep-rest'), 'placard:0')).progress;
  jest.mocked(getStockCommandResult).mockImplementationOnce(async id => ({ command_id: id, command_type: 'review_inventory', status: 'confirmed', affected_tables: ['inventory'] }));
  expect((await refreshSegment(A, again, 'placard:0')).reopened).toBe(false);
});

test('an undo done whose lots cannot be read again still takes the segment back to review', async () => {
  let progress = chooseLots(A, await started(), 'placard:0', 'keep-rest');
  jest.mocked(executeStockCommand).mockImplementationOnce(async command => confirmed(command));
  progress = (await sendSegment(A, progress, 'placard:0')).progress;
  jest.mocked(undoStockCommand).mockResolvedValueOnce({ command_id: 'u', command_type: 'undo_stock', status: 'confirmed', affected_tables: ['inventory'] });
  mockReadFails = true;
  await expect(undoSegment(A, progress, 'placard:0')).rejects.toThrow('Segment annulé, mais ses lots n’ont pas pu être relus : ouvre-le de nouveau.');
  expect(readReviewProgress(A)!.confirmed['placard:0']).toBeUndefined();
});

test('a slow read of a segment does not write over what was kept meanwhile', async () => {
  const progress = await started(25);
  let release: () => void = () => undefined;
  mockCurrent = Array.from({ length: 20 }, (_, index) => row(index + 1, { stock_version: 3 }));
  const gate = new Promise<void>(resolve => { release = resolve; });
  const { supabase } = jest.requireMock('@/integrations/supabase/client') as { supabase: { from: () => Record<string, unknown> } };
  const from = supabase.from;
  supabase.from = () => { const query = from(); const then = query.then as (resolve: (value: unknown) => unknown) => Promise<unknown>;
    query.then = (resolve: (value: unknown) => unknown) => gate.then(() => then(resolve)); return query; };
  const slow = refreshSegment(A, progress, 'placard:0');
  supabase.from = from;
  // Meanwhile, the other segment is chosen and kept.
  const other = chooseLots(A, progress, 'placard:1', 'keep-rest');
  release();
  const opened = await slow;
  expect(Object.keys(opened.progress.chosen)).toEqual(Object.keys(other.chosen));
  expect(readReviewProgress(A)!.chosen).toEqual(other.chosen);
});
