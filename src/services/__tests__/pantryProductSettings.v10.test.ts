import { SettingConflictError, listConservationSettings, readProductSetting, saveProductSetting } from '../pantryProductSettings';

const OWNER = '00000000-0000-4000-8000-000000000001';
const RICE = '10000000-0000-4000-8000-000000000001';
const SAVED = { is_staple: true, min_quantity: 2, min_unit: 'paquet', settings_version: 3 };
const E4_COLUMNS = 'is_staple,min_quantity,min_unit,settings_version,opened_shelf_life_days,conservation_hidden';
const COLUMNS = E4_COLUMNS + ',equivalence_count_unit,equivalence_quantity,equivalence_unit';
const NO_PACKAGING = { equivalence_count_unit: null, equivalence_quantity: null, equivalence_unit: null };
let mockSession: string | null = OWNER;
let mockResults: Array<{ data?: unknown; error: { code?: string; message: string } | null }> = [];
const mockCalls: Array<[string, ...unknown[]]> = [];
jest.mock('@/integrations/supabase/client', () => ({ supabase: {
  auth: { getSession: async () => ({ data: { session: mockSession ? { user: { id: mockSession } } : null } }) },
  from: (table: string) => {
    mockCalls.push(['from', table]);
    const query: Record<string, unknown> = {};
    for (const name of ['select', 'insert', 'update', 'delete', 'eq', 'maybeSingle', 'single']) query[name] = (...args: unknown[]) => { mockCalls.push([name, ...args]); return query; };
    query.then = (resolve: (value: unknown) => unknown) => Promise.resolve(mockResults.shift() ?? { data: null, error: null }).then(resolve);
    return query;
  },
} }));
beforeEach(() => { mockCalls.length = 0; mockSession = OWNER; mockResults = []; });

test('the setting of one product is read for this account; a database without the table says so', async () => {
  mockResults = [{ data: SAVED, error: null }];
  await expect(readProductSetting(OWNER, RICE)).resolves.toEqual({ available: true, setting: SAVED });
  expect(mockCalls).toEqual([['from', 'pantry_product_settings'], ['select', COLUMNS],
    ['eq', 'user_id', OWNER], ['eq', 'product_id', RICE], ['maybeSingle']]);
  mockResults = [{ data: null, error: null }];
  await expect(readProductSetting(OWNER, RICE)).resolves.toEqual({ available: true, setting: null });
  mockResults = [{ error: { code: 'PGRST205', message: 'table not found' } }];
  await expect(readProductSetting(OWNER, RICE)).resolves.toEqual({ available: false, setting: null });
  mockResults = [{ error: { code: '42501', message: 'raw' } }];
  await expect(readProductSetting(OWNER, RICE)).rejects.toThrow('Le réglage de ce produit ne peut pas être lu. Réessaie.');
});

test('a first setting is inserted with its setting columns only, its unit trimmed', async () => {
  mockResults = [{ data: { ...SAVED, settings_version: 0 }, error: null }];
  await expect(saveProductSetting(OWNER, RICE, { isStaple: true, minimum: { quantity: 2, unit: ' paquet ' } }, null))
    .resolves.toEqual({ ...SAVED, settings_version: 0 });
  expect(mockCalls).toEqual([['from', 'pantry_product_settings'],
    ['insert', { user_id: OWNER, product_id: RICE, is_staple: true, min_quantity: 2, min_unit: 'paquet', opened_shelf_life_days: null, conservation_hidden: false, ...NO_PACKAGING }],
    ['select', COLUMNS], ['single']]);
});

test('a change is written on the version read; a change made elsewhere is a conflict, never overwritten', async () => {
  mockResults = [{ data: [{ ...SAVED, min_quantity: 3, settings_version: 4 }], error: null }];
  await expect(saveProductSetting(OWNER, RICE, { isStaple: true, minimum: { quantity: 3, unit: 'paquet' } }, SAVED))
    .resolves.toEqual({ ...SAVED, min_quantity: 3, settings_version: 4 });
  expect(mockCalls).toEqual([['from', 'pantry_product_settings'], ['update', { is_staple: true, min_quantity: 3, min_unit: 'paquet', opened_shelf_life_days: null, conservation_hidden: false, ...NO_PACKAGING }],
    ['eq', 'user_id', OWNER], ['eq', 'product_id', RICE], ['eq', 'settings_version', 3], ['select', COLUMNS]]);
  mockResults = [{ data: [], error: null }];
  await expect(saveProductSetting(OWNER, RICE, { isStaple: false, minimum: { quantity: 1, unit: 'kg' } }, SAVED)).rejects.toBeInstanceOf(SettingConflictError);
  mockResults = [{ error: { code: '23505', message: 'duplicate key' } }];
  await expect(saveProductSetting(OWNER, RICE, { isStaple: true, minimum: null }, null)).rejects.toBeInstanceOf(SettingConflictError);
});

test('an emptied setting is deleted on its version; with nothing saved, nothing is written', async () => {
  mockResults = [{ data: [{ product_id: RICE }], error: null }];
  await expect(saveProductSetting(OWNER, RICE, { isStaple: false, minimum: null }, SAVED)).resolves.toBeNull();
  expect(mockCalls).toEqual([['from', 'pantry_product_settings'], ['delete'], ['eq', 'user_id', OWNER], ['eq', 'product_id', RICE],
    ['eq', 'settings_version', 3], ['select', 'product_id']]);
  mockCalls.length = 0;
  await expect(saveProductSetting(OWNER, RICE, { isStaple: false, minimum: null }, null)).resolves.toBeNull();
  expect(mockCalls).toEqual([]);
});

test.each([
  [{ quantity: 0, unit: 'kg' }, 'Indique une quantité supérieure à 0, jusqu’à 100 000.'],
  [{ quantity: Number.NaN, unit: 'kg' }, 'Indique une quantité supérieure à 0, jusqu’à 100 000.'],
  [{ quantity: 100001, unit: 'kg' }, 'Indique une quantité supérieure à 0, jusqu’à 100 000.'],
  [{ quantity: 1, unit: '  ' }, 'Indique l’unité du seuil, en 40 caractères au plus.'],
  [{ quantity: 1, unit: 'u'.repeat(41) }, 'Indique l’unité du seuil, en 40 caractères au plus.'],
])('a minimum out of bounds (%p) is refused before any write', async (minimum, message) => {
  await expect(saveProductSetting(OWNER, RICE, { isStaple: true, minimum }, null)).rejects.toThrow(message);
  expect(mockCalls).toEqual([]);
});

test('a refused write says why, never with the raw database message; another account never writes', async () => {
  mockResults = [{ error: { code: '23514', message: 'violates check constraint' } }];
  await expect(saveProductSetting(OWNER, RICE, { isStaple: true, minimum: null }, null)).rejects.toThrow('Ce réglage ne peut pas être enregistré : vérifie la quantité et l’unité.');
  mockResults = [{ error: { code: 'PGRST205', message: 'table not found' } }];
  await expect(saveProductSetting(OWNER, RICE, { isStaple: true, minimum: null }, null)).rejects.toThrow('Les réglages par produit ne sont pas encore disponibles. Réessaie un peu plus tard.');
  mockCalls.length = 0;
  mockSession = '00000000-0000-4000-8000-000000000002';
  await expect(saveProductSetting(OWNER, RICE, { isStaple: true, minimum: null }, null)).rejects.toThrow('Reconnecte-toi');
  expect(mockCalls).toEqual([]);
});

// V11-05 E4: the settings that change a conservation marker, read once for « Mon stock ».
test('the settings that change a marker, by product: an own duration after opening, or the marker hidden; none without the table', async () => {
  mockResults = [{ data: [
    { product_id: 'milk', opened_shelf_life_days: 4, conservation_hidden: false },
    { product_id: 'cream', opened_shelf_life_days: null, conservation_hidden: true },
    { product_id: 'rice', opened_shelf_life_days: null, conservation_hidden: false },
  ], error: null }];
  const settings = await listConservationSettings(OWNER);
  expect([...settings]).toEqual([['milk', { opened_shelf_life_days: 4, conservation_hidden: false }], ['cream', { opened_shelf_life_days: null, conservation_hidden: true }]]);
  expect(mockCalls).toEqual([['from', 'pantry_product_settings'], ['select', 'product_id,opened_shelf_life_days,conservation_hidden'], ['eq', 'user_id', OWNER]]);
  mockResults = [{ error: { code: 'PGRST205', message: 'table not found' } }];
  await expect(listConservationSettings(OWNER)).resolves.toEqual(new Map());
  mockResults = [{ error: { code: '42501', message: 'raw' } }];
  await expect(listConservationSettings(OWNER)).rejects.toThrow('Les réglages des produits ne peuvent pas être lus. Réessaie.');
  // Review 2026-12-01: a database without the E4 columns yet: no marker setting, nothing broken.
  mockResults = [{ error: { code: '42703', message: 'column does not exist' } }];
  await expect(listConservationSettings(OWNER)).resolves.toEqual(new Map());
});

test('a database without the E9, then the E4 columns yet still reads the setting of E4, then of E3', async () => {
  mockResults = [{ error: { code: '42703', message: 'column does not exist' } }, { data: SAVED, error: null }];
  await expect(readProductSetting(OWNER, RICE)).resolves.toEqual({ available: true, setting: SAVED });
  expect(mockCalls.filter(call => call[0] === 'select').map(call => call[1])).toEqual([COLUMNS, E4_COLUMNS]);
  mockCalls.length = 0;
  mockResults = [{ error: { code: '42703', message: 'column does not exist' } }, { error: { code: 'PGRST204', message: 'column not found' } }, { data: SAVED, error: null }];
  await expect(readProductSetting(OWNER, RICE)).resolves.toEqual({ available: true, setting: SAVED });
  expect(mockCalls.filter(call => call[0] === 'select').map(call => call[1])).toEqual([COLUMNS, E4_COLUMNS, 'is_staple,min_quantity,min_unit,settings_version']);
});

// V11-05 E4: the account's own duration after opening and the marker hidden, saved with the setting.
test('a duration after opening or a hidden marker keeps a setting; a draft without them keeps the saved ones', async () => {
  const kept = { ...SAVED, is_staple: false, min_quantity: null, min_unit: null, opened_shelf_life_days: 4, conservation_hidden: true };
  mockResults = [{ data: [{ ...kept, settings_version: 4 }], error: null }];
  await saveProductSetting(OWNER, RICE, { isStaple: true, minimum: null }, kept);
  expect(mockCalls[1]).toEqual(['update', { is_staple: true, min_quantity: null, min_unit: null, opened_shelf_life_days: 4, conservation_hidden: true, ...NO_PACKAGING }]);
  mockCalls.length = 0;
  // Neither staple nor minimum, but its own duration: kept, not deleted.
  mockResults = [{ data: [{ ...kept, settings_version: 5 }], error: null }];
  await saveProductSetting(OWNER, RICE, { isStaple: false, minimum: null, openedDays: 5, hidden: false }, kept);
  expect(mockCalls[1]).toEqual(['update', { is_staple: false, min_quantity: null, min_unit: null, opened_shelf_life_days: 5, conservation_hidden: false, ...NO_PACKAGING }]);
  mockCalls.length = 0;
  // Everything cleared: deleted.
  mockResults = [{ data: [{ product_id: RICE }], error: null }];
  await expect(saveProductSetting(OWNER, RICE, { isStaple: false, minimum: null, openedDays: null, hidden: false }, kept)).resolves.toBeNull();
  expect(mockCalls[1]).toEqual(['delete']);
  for (const days of [0, 366, 1.5]) {
    await expect(saveProductSetting(OWNER, RICE, { isStaple: false, minimum: null, openedDays: days, hidden: false }, null))
      .rejects.toThrow('Indique une durée après ouverture de 1 à 365 jours, en jours entiers.');
  }
});

// V11-05 E9: the packaging of the product, entered by the account (« 1 bouteille = 75 cl »).
test('a packaging is saved trimmed with the setting, alone keeps it, and a draft without one keeps the saved one', async () => {
  const bottle = { ...SAVED, is_staple: false, min_quantity: null, min_unit: null, opened_shelf_life_days: null, conservation_hidden: false,
    equivalence_count_unit: 'bouteille', equivalence_quantity: 75, equivalence_unit: 'cl' };
  mockResults = [{ data: { ...bottle, settings_version: 0 }, error: null }];
  await saveProductSetting(OWNER, RICE, { isStaple: false, minimum: null, packaging: { countUnit: ' bouteille ', quantity: 75, unit: ' cl ' } }, null);
  expect(mockCalls[1]).toEqual(['insert', { user_id: OWNER, product_id: RICE, is_staple: false, min_quantity: null, min_unit: null,
    opened_shelf_life_days: null, conservation_hidden: false, equivalence_count_unit: 'bouteille', equivalence_quantity: 75, equivalence_unit: 'cl' }]);
  mockCalls.length = 0;
  mockResults = [{ data: [{ ...bottle, is_staple: true, settings_version: 4 }], error: null }];
  await saveProductSetting(OWNER, RICE, { isStaple: true, minimum: null }, bottle);
  expect(mockCalls[1]).toEqual(['update', expect.objectContaining({ is_staple: true, equivalence_count_unit: 'bouteille', equivalence_quantity: 75, equivalence_unit: 'cl' })]);
  mockCalls.length = 0;
  mockResults = [{ data: [{ product_id: RICE }], error: null }];
  await expect(saveProductSetting(OWNER, RICE, { isStaple: false, minimum: null, packaging: null }, bottle)).resolves.toBeNull();
  expect(mockCalls[1]).toEqual(['delete']);
});

test.each([
  [{ countUnit: 'g', quantity: 400, unit: 'g' }, 'Le conditionnement se compte dans l’unité du lot (boîte, bouteille…), pas en masse, en volume ni en pièces.'],
  [{ countUnit: 'pièce', quantity: 400, unit: 'g' }, 'Le conditionnement se compte dans l’unité du lot (boîte, bouteille…), pas en masse, en volume ni en pièces.'],
  [{ countUnit: 'b'.repeat(41), quantity: 400, unit: 'g' }, 'Le conditionnement se compte dans l’unité du lot (boîte, bouteille…), pas en masse, en volume ni en pièces.'],
  [{ countUnit: 'boîte', quantity: 0, unit: 'g' }, 'Indique ce que contient un emballage : plus de 0, jusqu’à 100 000.'],
  [{ countUnit: 'boîte', quantity: Number.NaN, unit: 'g' }, 'Indique ce que contient un emballage : plus de 0, jusqu’à 100 000.'],
  [{ countUnit: 'boîte', quantity: 400, unit: 'sachet' }, 'Indique son contenu en g, kg, ml, cl ou l.'],
])('a packaging out of bounds (%p) is refused before any write', async (packaging, message) => {
  await expect(saveProductSetting(OWNER, RICE, { isStaple: false, minimum: null, packaging }, null)).rejects.toThrow(message);
  expect(mockCalls).toEqual([]);
});

// Review 2026-12-02: a database without the E9 columns still saves the other settings; a packaging waits for it.
test('a database without the E9 columns saves a setting without packaging, and says a packaging is not available yet', async () => {
  mockResults = [{ error: { code: 'PGRST204', message: 'column not found' } }, { data: [{ ...SAVED, settings_version: 4 }], error: null }];
  await saveProductSetting(OWNER, RICE, { isStaple: true, minimum: { quantity: 2, unit: 'paquet' } }, SAVED);
  expect(mockCalls.filter(call => call[0] === 'update').map(call => call[1])).toEqual([
    { is_staple: true, min_quantity: 2, min_unit: 'paquet', opened_shelf_life_days: null, conservation_hidden: false, ...NO_PACKAGING },
    { is_staple: true, min_quantity: 2, min_unit: 'paquet', opened_shelf_life_days: null, conservation_hidden: false }]);
  expect(mockCalls.filter(call => call[0] === 'select').map(call => call[1])).toEqual([COLUMNS, E4_COLUMNS]);
  mockCalls.length = 0;
  mockResults = [{ error: { code: '42703', message: 'column does not exist' } }];
  await expect(saveProductSetting(OWNER, RICE, { isStaple: false, minimum: null, packaging: { countUnit: 'boîte', quantity: 400, unit: 'g' } }, null))
    .rejects.toThrow('Le conditionnement n’est pas encore disponible : réessaie un peu plus tard.');
  expect(mockCalls.filter(call => call[0] === 'insert')).toHaveLength(1);
});

