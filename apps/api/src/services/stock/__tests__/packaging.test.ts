import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  CLIENT_ERROR_CODES, PACKAGING_CAPABILITY, QuantityError, StockCommandSchema, allocateRecipeStock, convertQuantityFor,
  isPackagingUnit, type StockLot,
} from '@smart/shared';
import { StockCommandService, databaseError } from '../StockCommandService.js';
import { evaluateAvailability } from '../../recommendations/PersonalizationScoring.js';

// V11-05 E9: the packaging of a product (« 1 boîte = 400 g »), entered by the account.
interface ConversionCase { quantity: number; from: string; to: string; equivalence: { count_unit: string; quantity: number; unit: string } | null; result?: number; error?: string }
const CASES = JSON.parse(readFileSync(join(process.cwd(), 'packages/shared/src/__fixtures__/unit-conversion-cases.json'), 'utf8')) as ConversionCase[];
const USER = '00000000-0000-4000-8000-000000000001';
const ID = '40000000-0000-4000-8000-000000000001';
const RECIPE = '30000000-0000-4000-8000-000000000001';
const LOT = '20000000-0000-4000-8000-000000000001';
const PRODUCT = '10000000-0000-4000-8000-000000000001';
const BOX = { count_unit: 'boîte', quantity: 400, unit: 'g' };
const lot = (over: Partial<StockLot> = {}): StockLot => ({ id: LOT, product_id: PRODUCT, product_name: 'Tomates concassées', quantity: 2, unit: 'boîte', stock_version: 3, ...over });
const tomatoes = (quantity = 200, unit = 'g') => ({ ingredient_name: 'tomates concassées', quantity, unit, is_essential: true });

test('the conversion through a packaging is the shared case table, as the database computes it', () => {
  expect(CASES.length).toBeGreaterThan(20);
  for (const item of CASES) {
    if (item.error) {
      expect(() => convertQuantityFor(item.quantity, item.from, item.to, item.equivalence)).toThrow(expect.objectContaining({ code: item.error }));
    } else {
      expect(Math.abs(convertQuantityFor(item.quantity, item.from, item.to, item.equivalence) - item.result!)).toBeLessThanOrEqual(1e-9);
    }
  }
  expect(() => convertQuantityFor(1, 'boîte', 'g', null)).toThrow(QuantityError);
  // A packaging counts in a unit without conversion of its own, never a mass, a volume or a piece.
  expect(['boîte', 'Bouteilles', 'contenant(s)'].map(isPackagingUnit)).toEqual([true, true, true]);
  expect(['g', 'cl', 'pièce', 'unité(s)', '', null].map(isPackagingUnit)).toEqual([false, false, false, false, false, false]);
});

test('a lot in boîtes covers a recipe in grams through the packaging of its own product, and says so', () => {
  const plain = allocateRecipeStock([tomatoes()], [lot()], 4, 4);
  expect(plain.missing).toEqual([expect.objectContaining({ reason: 'UNIT_UNKNOWN' })]);
  const covered = allocateRecipeStock([tomatoes()], [lot({ packaging: { ...BOX, settings_version: 2 } })], 4, 4);
  expect(covered.missing).toEqual([]);
  expect(covered.allocations).toEqual([{ ingredient_index: 0, inventory_id: LOT, quantity: 0.5, unit: 'boîte', expected_version: 3, via_packaging: true }]);
  // Doubled servings take a whole box; more than the lot holds is missing, never invented.
  expect(allocateRecipeStock([tomatoes()], [lot({ packaging: { ...BOX, settings_version: 2 } })], 4, 8).allocations[0].quantity).toBe(1);
  expect(allocateRecipeStock([tomatoes(1000)], [lot({ packaging: { ...BOX, settings_version: 2 } })], 4, 4).missing)
    .toEqual([expect.objectContaining({ reason: 'INSUFFICIENT_QUANTITY', quantity: 200 })]);
  // A packaging in another unit than the lot's does not apply; a lot in its own unit never says « via ».
  expect(allocateRecipeStock([tomatoes()], [lot({ packaging: { count_unit: 'sachet', quantity: 400, unit: 'g', settings_version: 2 } })], 4, 4).missing)
    .toEqual([expect.objectContaining({ reason: 'UNIT_UNKNOWN' })]);
  expect(allocateRecipeStock([tomatoes(1, 'boîte')], [lot({ packaging: { ...BOX, settings_version: 2 } })], 4, 4).allocations)
    .toEqual([{ ingredient_index: 0, inventory_id: LOT, quantity: 1, unit: 'boîte', expected_version: 3 }]);
});

test('meal ideas count a lot covered by its packaging as available, no longer « quantité à vérifier »', () => {
  const recipe = { id: 'r', name: 'Sauce', servings: 4, recipe_ingredients: [tomatoes()] } as Parameters<typeof evaluateAvailability>[0];
  const now = new Date('2026-12-02T10:00:00Z');
  const plain = evaluateAvailability(recipe, [{ ...lot(), quantity_quality: 'measured', date_kind: 'unknown' }], 4, now);
  expect(plain.uncertainties.join(' ')).toContain('En stock, quantité à vérifier');
  const covered = evaluateAvailability(recipe, [{ ...lot({ packaging: { ...BOX, settings_version: 2 } }), quantity_quality: 'measured', date_kind: 'unknown' }], 4, now);
  expect(covered.status).toBe('available');
  expect(covered.uncertainties.join(' ')).not.toContain('quantité à vérifier : tomates');
});

const cook = (equivalences?: unknown) => ({ command_id: ID, command_type: 'consume_recipe', payload_version: 1,
  payload: { recipe: { id: RECIPE, source: 'auto' }, servings: 4, recipe_version: 'version', outside_inventory: [], ...(equivalences === undefined ? {} : { equivalences }) } });

test('a cooking command declares the packagings its preview used: unique products, on a version', () => {
  expect(PACKAGING_CAPABILITY).toBe(11);
  expect(StockCommandSchema.safeParse(cook([{ product_id: PRODUCT, settings_version: 2 }])).success).toBe(true);
  expect(StockCommandSchema.safeParse(cook()).success).toBe(true);
  for (const equivalences of [[{ product_id: 'tomates', settings_version: 2 }], [{ product_id: PRODUCT, settings_version: '2' }],
    [{ product_id: PRODUCT }], [{ product_id: PRODUCT, settings_version: 2 }, { product_id: PRODUCT, settings_version: 2 }],
    Array.from({ length: 101 }, (_, index) => ({ product_id: `10000000-0000-4000-8000-${String(index).padStart(12, '0')}`, settings_version: 1 })),
    [{ product_id: PRODUCT, settings_version: 2, quantity: 400 }]]) {
    expect(StockCommandSchema.safeParse(cook(equivalences)).success).toBe(false);
  }
});

function client(opts: { capability?: number; setting?: Record<string, unknown> | null; settingsError?: { message: string; code?: string } } = {}) {
  const rows = (table: string) => table === 'stock_commands' ? null
    : table === 'pantry_product_settings' ? (opts.setting === null ? [] : [{ product_id: PRODUCT, settings_version: 2, equivalence_count_unit: 'boîte',
      equivalence_quantity: 400, equivalence_unit: 'g', ...opts.setting }])
    : [{ id: LOT, product_id: PRODUCT, quantity: 2, unit: 'boîte', stock_version: 3, expiry_date: null, product: { name: 'Tomates concassées', unit_type: 'boîte' } }];
  const from = jest.fn((table: string) => {
    const response = Promise.resolve(table === 'pantry_product_settings' && opts.settingsError ? { data: null, error: opts.settingsError } : { data: rows(table), error: null });
    const query = { select: () => query, eq: () => query, order: () => query, maybeSingle: () => response, then: response.then.bind(response) };
    return query;
  });
  const rpc = jest.fn(async (name: string) => name === 'stock_routine_capabilities' ? { data: opts.capability ?? 11, error: null }
    : name === 'resolve_stock_recipe' ? { data: { id: RECIPE, source: 'recipes', canonicalId: RECIPE, name: 'Sauce', servings: 4, version: 'version',
      ingredients: [tomatoes()] }, error: null }
    : { data: { command_id: ID, command_type: 'consume_recipe', status: 'confirmed', affected_tables: ['inventory'] }, error: null });
  return { supabase: { from, rpc } as unknown as SupabaseClient, rpc };
}

test('the preview takes the packagings of the account and names those it used, with their version', async () => {
  const preview = await new StockCommandService(client().supabase).preview(USER, { id: RECIPE, source: 'auto' });
  expect(preview.missing).toEqual([]);
  expect(preview.allocations).toEqual([expect.objectContaining({ quantity: 0.5, unit: 'boîte', via_packaging: true })]);
  expect(preview.equivalences).toEqual([{ product_id: PRODUCT, product_name: 'Tomates concassées', count_unit: 'boîte', quantity: 400, unit: 'g', settings_version: 2 }]);
  // No packaging, or a database without E9: the ingredient stays to verify, as before.
  for (const mocked of [client({ setting: null }), client({ settingsError: { message: 'column does not exist', code: '42703' } })]) {
    const plain = await new StockCommandService(mocked.supabase).preview(USER, { id: RECIPE, source: 'auto' });
    expect(plain.missing).toEqual([expect.objectContaining({ reason: 'UNIT_UNKNOWN' })]);
    expect(plain.equivalences).toEqual([]);
  }
  await expect(new StockCommandService(client({ settingsError: { message: 'boom', code: '500' } }).supabase).preview(USER, { id: RECIPE, source: 'auto' }))
    .rejects.toMatchObject({ code: 'STOCK_WRITE_FAILED' });
});

test('cooking sends the declared packagings; one undeclared or changed since the preview is refused before any write', async () => {
  const declared = [{ product_id: PRODUCT, settings_version: 2 }];
  const ready = client();
  await new StockCommandService(ready.supabase).execute(USER, cook(declared));
  expect(ready.rpc).toHaveBeenLastCalledWith('execute_stock_command', {
    p_command: expect.objectContaining({ payload: expect.objectContaining({ equivalences: declared }) }),
    p_allocations: [expect.objectContaining({ inventory_id: LOT, quantity: 0.5, unit: 'boîte', expected_version: 3 })],
  });
  for (const [mocked, command] of [[client(), cook()], [client(), cook([{ product_id: PRODUCT, settings_version: 1 }])], [client({ setting: { settings_version: 3 } }), cook(declared)]] as const) {
    await expect(new StockCommandService(mocked.supabase).execute(USER, command)).rejects.toMatchObject({ code: 'EQUIVALENCE_CHANGED', status: 409 });
    expect(mocked.rpc).not.toHaveBeenCalledWith('execute_stock_command', expect.anything());
  }
  const old = client({ capability: 10 });
  await expect(new StockCommandService(old.supabase).execute(USER, cook(declared))).rejects.toMatchObject({ code: 'MIGRATION_REQUIRED', status: 503 });
  expect(old.rpc).not.toHaveBeenCalledWith('execute_stock_command', expect.anything());
});

test('a packaging changed since the preview is told as such and reaches the browser by its code', () => {
  expect(() => databaseError({ message: 'EQUIVALENCE_CHANGED' })).toThrow(expect.objectContaining({ code: 'EQUIVALENCE_CHANGED', status: 409,
    message: 'Le conditionnement d’un produit a changé : vérifie l’aperçu avant de confirmer.' }));
  expect(CLIENT_ERROR_CODES).toContain('EQUIVALENCE_CHANGED');
});
