import type { SupabaseClient } from '@supabase/supabase-js';
import { STOCK_EDIT_CAPABILITY, StockCommandSchema } from '@smart/shared';
import { StockCommandService } from '../StockCommandService.js';

// Stock fix 2026-12-06: a lot removed, or renamed, sent only to a database that has them.
const USER = '00000000-0000-4000-8000-000000000001';
const ID = '40000000-0000-4000-8000-000000000001';
const LOT = '20000000-0000-4000-8000-000000000001';
const OTHER = '20000000-0000-4000-8000-000000000002';
const remove = (items: unknown[]) => ({ command_id: ID, command_type: 'remove_inventory', payload_version: 1, payload: { items } });
const adjust = (fields: Record<string, unknown>) => ({ command_id: ID, command_type: 'adjust_inventory', payload_version: 1,
  payload: { items: [{ id: LOT, quantity: 1, unit: 'pièce', expected_version: 3, ...fields }] } });

function client(capability: number) {
  const query = { select: () => query, eq: () => query, maybeSingle: async () => ({ data: null, error: null }) };
  const rpc = jest.fn(async (name: string) => name === 'stock_routine_capabilities' ? { data: capability, error: null }
    : { data: { command_id: ID, command_type: 'remove_inventory', status: 'confirmed', affected_tables: ['inventory'] }, error: null });
  return { supabase: { from: jest.fn(() => query), rpc } as unknown as SupabaseClient, rpc };
}

test('a removal names each lot once, on its version; nothing else', () => {
  expect(StockCommandSchema.safeParse(remove([{ id: LOT, expected_version: 3 }, { id: OTHER, expected_version: 0 }])).success).toBe(true);
  for (const items of [[], [{ id: LOT }], [{ id: LOT, expected_version: -1 }], [{ id: LOT, expected_version: '3' }], [{ id: 'yaourt', expected_version: 3 }],
    [{ id: LOT, expected_version: 3, quantity: 1 }], [{ id: LOT, expected_version: 3 }, { id: LOT.toUpperCase(), expected_version: 3 }],
    Array.from({ length: 101 }, () => ({ id: LOT, expected_version: 3 }))]) {
    expect(StockCommandSchema.safeParse(remove(items)).success).toBe(false);
  }
});

test('a lot is renamed with a name of 1 to 120 characters, trimmed, with a letter or a digit; adjust_inventory only', () => {
  const parsed = StockCommandSchema.parse(adjust({ product_name: '  Tomates cerises ' }));
  expect(parsed.command_type === 'adjust_inventory' && parsed.payload.items[0].product_name).toBe('Tomates cerises');
  for (const product_name of ['p'.repeat(120), 'Œufs bio x6', '7up', '日本酒']) expect(StockCommandSchema.safeParse(adjust({ product_name })).success).toBe(true);
  // Blank once trimmed of every space, too long, not a text, or punctuation alone.
  for (const product_name of ['', '   ', '\t\n', '\u00a0\u3000', 'p'.repeat(121), 12, null, '…', '!!!', '- / -']) {
    expect(StockCommandSchema.safeParse(adjust({ product_name })).success).toBe(false);
  }
  expect(StockCommandSchema.safeParse({ ...adjust({ product_name: 'Tomates' }), command_type: 'consume_inventory' }).success).toBe(false);
});

test('a database below capability 12 keeps a removal or a rename; a correction without a name is sent as before', async () => {
  expect(STOCK_EDIT_CAPABILITY).toBe(12);
  for (const command of [remove([{ id: LOT, expected_version: 3 }]), adjust({ product_name: 'Tomates cerises' })]) {
    const old = client(11);
    await expect(new StockCommandService(old.supabase).execute(USER, command)).rejects.toMatchObject({ code: 'MIGRATION_REQUIRED', status: 503 });
    expect(old.rpc).not.toHaveBeenCalledWith('execute_stock_command', expect.anything());
  }
  // A step of quantity asks nothing new of the database.
  const plain = client(1);
  await new StockCommandService(plain.supabase).execute(USER, adjust({}));
  expect(plain.rpc).toHaveBeenCalledWith('execute_stock_command', expect.anything());
  const ready = client(12);
  await new StockCommandService(ready.supabase).execute(USER, remove([{ id: LOT, expected_version: 3 }]));
  expect(ready.rpc).toHaveBeenCalledWith('execute_stock_command', expect.objectContaining({ p_command: expect.objectContaining({
    command_type: 'remove_inventory', payload: { items: [{ id: LOT, expected_version: 3 }] } }) }));
  const renamed = client(12);
  await new StockCommandService(renamed.supabase).execute(USER, adjust({ product_name: 'Tomates cerises' }));
  expect(renamed.rpc).toHaveBeenCalledWith('execute_stock_command', expect.objectContaining({ p_command: expect.objectContaining({
    payload: { items: [expect.objectContaining({ product_name: 'Tomates cerises' })] } }) }));
});
