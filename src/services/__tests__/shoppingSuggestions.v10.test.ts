import { readSuggestionData } from '../shoppingSuggestions';

const OWNER = '00000000-0000-4000-8000-000000000001';
const RICE = '10000000-0000-4000-8000-000000000001';
const MILK = '10000000-0000-4000-8000-000000000002';
const C1 = '20000000-0000-4000-8000-000000000001';
const C2 = '20000000-0000-4000-8000-000000000002';
const LINE = '50000000-0000-4000-8000-000000000001';
const NOW = new Date('2026-12-01T10:00:00Z');
type Answer = { data?: unknown; error: { code?: string; message: string } | null; count?: number | null };
let mockAnswers: Record<string, Answer[]> = {};
const mockCalls: Array<[string, string, ...unknown[]]> = [];
jest.mock('@/integrations/supabase/client', () => ({ supabase: {
  from: (table: string) => {
    const query: Record<string, unknown> = {};
    for (const name of ['select', 'eq', 'in', 'not', 'gte', 'order', 'range']) query[name] = (...args: unknown[]) => { mockCalls.push([table, name, ...args]); return query; };
    query.then = (resolve: (value: unknown) => unknown) => Promise.resolve(mockAnswers[table]?.shift() ?? { data: [], error: null, count: 0 }).then(resolve);
    return query;
  },
} }));
beforeEach(() => { mockCalls.length = 0; mockAnswers = {}; });

let mockMovement = 0;
const storing = (command: string, product: string, created_at: string, extra: Record<string, unknown> = {}) => ({
  id: ++mockMovement, command_id: command, created_at, delta: 2, unit: 'l', shopping_id: LINE, product_id: product, quantity: 1, listed_unit: 'l', ...extra,
});

test('settings, lots and storings are read at once for this account; then the undone storings and the names of the products', async () => {
  mockAnswers = {
    pantry_product_settings: [{ data: [{ product_id: RICE, is_staple: true, min_quantity: '2', min_unit: 'kg', product: { name: 'Riz', unit_type: 'kg' } }], error: null }],
    inventory: [{ data: [{ id: 'lot-1', product_id: RICE, quantity: '0.5', unit: null, expiry_date: null, date_kind: 'unknown', quantity_quality: 'unknown', created_at: '2026-11-20T10:00:00Z', stock_version: 2, product: { unit_type: 'kg' } }], error: null, count: 1 }],
    stock_movements: [{ data: [storing(C1, MILK, '2026-11-01T10:00:00+00:00'), storing(C2, MILK, '2026-11-20T10:00:00+00:00'),
      { command_id: C2, created_at: '2026-11-20T10:00:00+00:00', delta: 1, unit: 'g', shopping_id: null, product_id: 'not-an-id' }], error: null, count: 3 }],
    stock_commands: [{ data: [{ reverses_command_id: C1 }], error: null }],
    products: [{ data: [{ id: MILK, name: 'Lait', unit_type: 'l' }], error: null }],
  };
  const data = await readSuggestionData(OWNER, NOW);
  expect(data).toEqual({
    available: true,
    settings: [{ product_id: RICE, product_name: 'Riz', unit_type: 'kg', is_staple: true, min_quantity: 2, min_unit: 'kg' }],
    lots: [{ product_id: RICE, quantity: 0.5, unit: null, unit_type: 'kg', expiry_date: null, date_kind: 'unknown', quantity_quality: 'unknown', created_at: '2026-11-20T10:00:00Z', stock_version: 2 }],
    // The malformed movement is left out rather than counted.
    storings: [
      { command_id: C1, shopping_id: LINE, product_id: MILK, created_at: '2026-11-01T10:00:00+00:00', quantity: 1, unit: 'l', delta: 2, delta_unit: 'l' },
      { command_id: C2, shopping_id: LINE, product_id: MILK, created_at: '2026-11-20T10:00:00+00:00', quantity: 1, unit: 'l', delta: 2, delta_unit: 'l' },
    ],
    undone: [C1],
    products: [{ id: MILK, name: 'Lait', unit_type: 'l' }],
  });
  expect(mockCalls).toEqual(expect.arrayContaining([
    ['pantry_product_settings', 'eq', 'user_id', OWNER],
    ['inventory', 'eq', 'user_id', OWNER], ['inventory', 'range', 0, 999],
    ['stock_movements', 'select', 'id,command_id,created_at,delta,unit,shopping_id:source_shopping->id,product_id:source_shopping->product_id,quantity:source_shopping->quantity,listed_unit:source_shopping->unit', { count: 'exact' }],
    ['stock_movements', 'eq', 'user_id', OWNER], ['stock_movements', 'not', 'source_shopping', 'is', null], ['stock_movements', 'gte', 'created_at', '2026-10-02T10:00:00.000Z'],
    ['stock_commands', 'eq', 'user_id', OWNER], ['stock_commands', 'in', 'reverses_command_id', [C1, C2]],
    ['products', 'in', 'id', [MILK]],
  ]));
});

test('a database without the settings table still proposes frequent purchases; nothing stored, nothing more is read', async () => {
  mockAnswers = { pantry_product_settings: [{ error: { code: 'PGRST205', message: 'missing' } }] };
  await expect(readSuggestionData(OWNER, NOW)).resolves.toEqual({ available: false, settings: [], lots: [], storings: [], undone: [], products: [] });
  expect(mockCalls.some(([table]) => table === 'stock_commands' || table === 'products')).toBe(false);
});

test('a read refused says so in words, never the database message', async () => {
  mockAnswers = { inventory: [{ error: { code: '42501', message: 'raw details' } }] };
  await expect(readSuggestionData(OWNER, NOW)).rejects.toThrow('Les suggestions ne peuvent pas être lues pour le moment.');
});

test('review: a lot or a setting that does not read as expected fails the read, rather than proposing a false deficit', async () => {
  mockAnswers = { inventory: [{ data: [{ id: 'lot-1', product_id: 'not-an-id', quantity: 1, unit: 'kg', expiry_date: null, date_kind: 'unknown',
    quantity_quality: 'unknown', created_at: null, stock_version: 0, product: null }], error: null, count: 1 }] };
  await expect(readSuggestionData(OWNER, NOW)).rejects.toThrow('Les suggestions ne peuvent pas être lues pour le moment.');
});

test('review: a row read twice across pages (a row added meanwhile) is counted once', async () => {
  const row = { id: 'lot-1', product_id: RICE, quantity: 1, unit: 'kg', expiry_date: null, date_kind: 'unknown', quantity_quality: 'unknown', created_at: null, stock_version: 0, product: null };
  const page = Array.from({ length: 1000 }, (_, index) => ({ ...row, id: `lot-${index}` }));
  mockAnswers = { inventory: [{ data: page, error: null, count: 1001 }, { data: [{ ...row, id: 'lot-999' }, { ...row, id: 'lot-1000' }], error: null, count: 1002 }] };
  const data = await readSuggestionData(OWNER, NOW);
  expect(data.lots).toHaveLength(1001);
});

