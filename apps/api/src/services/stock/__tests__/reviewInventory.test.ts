import type { SupabaseClient } from '@supabase/supabase-js';
import { REVIEW_INVENTORY_CAPABILITY, StockCommandSchema } from '@smart/shared';
import { StockCommandService } from '../StockCommandService.js';

// V11-05 E8: a segment of the inventory review in one command, its losses written and undone with it.
const USER = '00000000-0000-4000-8000-000000000001';
const ID = '40000000-0000-4000-8000-000000000001';
const UNDO = '40000000-0000-4000-8000-000000000002';
const LOT = '20000000-0000-4000-8000-000000000001';
const OTHER = '20000000-0000-4000-8000-000000000002';
const lot = (id: string, action: Record<string, unknown>) => ({ id, expected_version: 3, ...action });
const review = (items: unknown[]) => ({ command_id: ID, command_type: 'review_inventory', payload_version: 1, payload: { items } });

function client(capability: number, options: { receipt?: unknown; undone?: boolean } = {}) {
  const from = jest.fn(() => {
    const filters: Record<string, unknown> = {};
    const query = {
      select: () => query,
      eq: (key: string, value: unknown) => { filters[key] = value; return query; },
      maybeSingle: async () => {
        if (filters.reverses_command_id) return { data: options.undone ? { command_id: UNDO } : null, error: null };
        return { data: options.receipt ?? null, error: null };
      },
    };
    return query;
  });
  const rpc = jest.fn(async (name: string) => name === 'stock_routine_capabilities' ? { data: capability, error: null }
    : { data: { command_id: ID, command_type: 'review_inventory', status: 'confirmed', affected_tables: ['inventory', 'food_waste_events'], waste_ids: ['w'] }, error: null });
  return { supabase: { from, rpc } as unknown as SupabaseClient, rpc };
}

test('each lot of a segment is kept, set to a quantity, consumed or wasted, on its version', () => {
  expect(StockCommandSchema.safeParse(review([
    lot(LOT, { action: 'keep', location: 'Placard' }),
    lot(OTHER, { action: 'waste', quantity: 0.5, unit: 'kg', reason: 'spoiled', cost: 1.2, notes: 'moisi' }),
  ])).success).toBe(true);
  expect(StockCommandSchema.safeParse(review([lot(LOT, { action: 'waste', whole_lot: true, reason: 'expired' })])).success).toBe(true);
  expect(StockCommandSchema.safeParse(review([lot(LOT, { action: 'set_quantity', quantity: 0, unit: 'kg' }), lot(OTHER, { action: 'consumed' })])).success).toBe(true);
  for (const invalid of [
    review([]),
    review(Array.from({ length: 101 }, (_, index) => lot(`20000000-0000-4000-8000-${String(index).padStart(12, '0')}`, { action: 'keep' }))),
    review([lot(LOT, { action: 'keep' }), lot(LOT, { action: 'consumed' })]),
    review([{ id: LOT, action: 'keep' }]),
    review([lot(LOT, { action: 'jeter' })]),
    review([lot(LOT, { action: 'set_quantity', quantity: -1, unit: 'kg' })]),
    review([lot(LOT, { action: 'set_quantity', quantity: 1 })]),
    review([lot(LOT, { action: 'waste', quantity: 1, unit: 'kg' })]),
    review([lot(LOT, { action: 'waste', quantity: 1, unit: 'kg', reason: 'perdu' })]),
    review([lot(LOT, { action: 'waste', reason: 'other' })]),
    review([lot(LOT, { action: 'waste', whole_lot: true, quantity: 1, unit: 'kg', reason: 'other' })]),
    review([lot(LOT, { action: 'waste', quantity: 0, unit: 'kg', reason: 'other' })]),
    review([lot(LOT, { action: 'waste', quantity: 1, unit: 'kg', reason: 'other', cost: 100001 })]),
    review([lot(LOT, { action: 'waste', quantity: 1, unit: 'kg', reason: 'other', notes: 'x'.repeat(501) })]),
    review([lot(LOT, { action: 'waste', whole_lot: true, reason: 'other', location: 'Placard' })]),
    review([lot(LOT, { action: 'consumed', location: 'Placard' })]),
    review([lot(LOT, { action: 'keep', location: '  ' })]),
    review([lot(LOT, { action: 'keep', location: 'x'.repeat(101) })]),
    review([lot(LOT, { action: 'keep', user_id: USER })]),
  ]) expect(StockCommandSchema.safeParse(invalid).success).toBe(false);
});

test('a database below capability 9 keeps the segment instead of writing it', async () => {
  expect(REVIEW_INVENTORY_CAPABILITY).toBe(9);
  const old = client(8);
  await expect(new StockCommandService(old.supabase).execute(USER, review([lot(LOT, { action: 'keep' })])))
    .rejects.toMatchObject({ code: 'MIGRATION_REQUIRED', status: 503 });
  expect(old.rpc).not.toHaveBeenCalledWith('execute_stock_command', expect.anything());
  const ready = client(9);
  const result = await new StockCommandService(ready.supabase).execute(USER, review([lot(LOT, { action: 'keep' })]));
  expect(result.waste_ids).toEqual(['w']);
});

test('the receipt of a command undone since says so: a segment is never taken as confirmed when it was undone', async () => {
  const receipt = { command_type: 'review_inventory', payload: review([lot(LOT, { action: 'keep' })]).payload,
    result: { command_id: ID, command_type: 'review_inventory', status: 'confirmed', affected_tables: ['inventory'] } };
  const undone = new StockCommandService(client(9, { receipt, undone: true }).supabase);
  await expect(undone.getResult(USER, ID)).resolves.toMatchObject({ command_id: ID, reversed_by_command_id: UNDO });
  // Sent again under its identity: the same receipt, with its undo.
  await expect(undone.execute(USER, review([lot(LOT, { action: 'keep' })]))).resolves.toMatchObject({ reversed_by_command_id: UNDO });
  const kept = new StockCommandService(client(9, { receipt }).supabase);
  const result = await kept.getResult(USER, ID);
  expect(result).not.toHaveProperty('reversed_by_command_id');
});
