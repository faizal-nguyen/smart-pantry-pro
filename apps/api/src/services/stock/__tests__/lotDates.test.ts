import type { SupabaseClient } from '@supabase/supabase-js';
import { CLIENT_ERROR_CODES, LOT_DATES_CAPABILITY, StockCommandSchema, findTopUpLot } from '@smart/shared';
import { StockCommandService, databaseError } from '../StockCommandService.js';

// V11-05 E4: the day a lot was opened, sent with adjust_inventory to a database that has it.
const USER = '00000000-0000-4000-8000-000000000001';
const ID = '40000000-0000-4000-8000-000000000001';
const LOT = '20000000-0000-4000-8000-000000000001';
const adjust = (fields: Record<string, unknown>) => ({ command_id: ID, command_type: 'adjust_inventory', payload_version: 1,
  payload: { items: [{ id: LOT, quantity: 1, unit: 'pièce', expected_version: 3, ...fields }] } });

function client(capability: number) {
  const query = { select: () => query, eq: () => query, maybeSingle: async () => ({ data: null, error: null }) };
  const rpc = jest.fn(async (name: string) => name === 'stock_routine_capabilities' ? { data: capability, error: null }
    : { data: { command_id: ID, command_type: 'adjust_inventory', status: 'confirmed', affected_tables: ['inventory'] }, error: null });
  return { supabase: { from: jest.fn(() => query), rpc } as unknown as SupabaseClient, rpc };
}

test('a lot is opened on a day, or not opened (null); any other form is refused before sending', () => {
  for (const opened_at of ['2026-11-28', null]) expect(StockCommandSchema.safeParse(adjust({ opened_at })).success).toBe(true);
  for (const opened_at of ['28/11/2026', 'demain', '', 5]) expect(StockCommandSchema.safeParse(adjust({ opened_at })).success).toBe(false);
  // Only adjust_inventory carries it: consume_inventory stays as it is.
  expect(StockCommandSchema.safeParse({ ...adjust({ opened_at: '2026-11-28' }), command_type: 'consume_inventory' }).success).toBe(false);
});

test('a database below capability 10 keeps a command that opens a lot; one without opened_at is sent as before', async () => {
  expect(LOT_DATES_CAPABILITY).toBe(10);
  const old = client(9);
  await expect(new StockCommandService(old.supabase).execute(USER, adjust({ opened_at: '2026-11-28' })))
    .rejects.toMatchObject({ code: 'MIGRATION_REQUIRED', status: 503 });
  expect(old.rpc).not.toHaveBeenCalledWith('execute_stock_command', expect.anything());
  // A step of quantity asks nothing new of the database.
  const plain = client(1);
  await new StockCommandService(plain.supabase).execute(USER, adjust({}));
  expect(plain.rpc).toHaveBeenCalledWith('execute_stock_command', expect.anything());
  const ready = client(10);
  await new StockCommandService(ready.supabase).execute(USER, adjust({ opened_at: null }));
  expect(ready.rpc).toHaveBeenCalledWith('execute_stock_command', expect.objectContaining({ p_command: expect.objectContaining({
    payload: { items: [expect.objectContaining({ opened_at: null })] } }) }));
});

test('an opening in the future, refused by the database, is told as such and reaches the browser by its code', () => {
  expect(() => databaseError({ message: 'INVALID_DATE' })).toThrow(expect.objectContaining({ code: 'INVALID_DATE', status: 400,
    message: 'Vérifie la date : un lot ne peut pas être ouvert dans le futur.' }));
  expect(CLIENT_ERROR_CODES).toContain('INVALID_DATE');
});

test('an opened lot never takes an add: the add makes its own lot', () => {
  const lot = (over: Record<string, unknown> = {}) => ({ id: 'lot', quantity: 1, unit: 'l', expiry_date: null, location: null, ...over });
  expect(findTopUpLot([lot({ opened_at: '2026-11-28' })], { quantity: 1, unit: 'l' })).toBeNull();
  expect(findTopUpLot([lot({ opened_at: '2026-11-28', id: 'opened' }), lot({ id: 'closed' })], { quantity: 1, unit: 'l' })?.lot.id).toBe('closed');
  expect(findTopUpLot([lot({ opened_at: null })], { quantity: 1, unit: 'l' })?.total).toBe(2);
});
