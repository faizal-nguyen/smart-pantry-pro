import {
  convertQuantityOrNull, frequentPurchases, isDismissed, lastStoredAtByProduct, parseDismissals, restockNeed, restockSuggestions,
  type SuggestionLot, type SuggestionSetting, type SuggestionShoppingRow, type StoringMovement,
} from '@smart/shared';

const NOW = new Date('2026-12-01T10:00:00Z');
const setting = (id: string, extra: Partial<SuggestionSetting> = {}): SuggestionSetting => ({
  product_id: id, product_name: extra.product_name ?? id, unit_type: extra.unit_type ?? null,
  is_staple: extra.is_staple ?? true, min_quantity: extra.min_quantity ?? null, min_unit: extra.min_unit ?? null,
});
const lot = (product: string, quantity: number, unit: string | null, extra: Partial<SuggestionLot> = {}): SuggestionLot => ({
  product_id: product, quantity, unit, unit_type: extra.unit_type ?? null, expiry_date: extra.expiry_date ?? null,
  date_kind: extra.date_kind ?? 'unknown', quantity_quality: extra.quantity_quality ?? 'measured', created_at: extra.created_at ?? '2026-11-20T10:00:00Z',
  stock_version: extra.stock_version ?? 0,
});
const row = (product: string, quantity: number, unit: string, is_purchased = false): SuggestionShoppingRow => ({ product_id: product, quantity, unit, is_purchased });
const stored = (command: string, line: string, product: string, created_at: string, quantity: number | null = 1, unit: string | null = 'paquet'): StoringMovement => ({
  command_id: command, shopping_id: line, product_id: product, created_at, quantity, unit, delta: quantity ?? 2, delta_unit: unit ?? 'pièce',
});
const restock = (settings: SuggestionSetting[], lots: SuggestionLot[], shopping: SuggestionShoppingRow[] = []) =>
  restockSuggestions({ settings, lots, shopping, storings: [], undone: new Set(), now: NOW });

describe('convertQuantityOrNull', () => {
  test('converts like convertQuantity, and says null rather than throwing', () => {
    expect(convertQuantityOrNull(500, 'g', 'kg')).toBe(0.5);
    expect(convertQuantityOrNull(2, 'paquets', 'paquet')).toBe(2);
    expect(convertQuantityOrNull(500, 'g', 'paquet')).toBeNull();
    expect(convertQuantityOrNull(1, 'l', 'kg')).toBeNull();
    expect(convertQuantityOrNull(-1, 'g', 'g')).toBeNull();
  });
});

describe('restock (D5)', () => {
  test('the deficit up to the threshold, not the threshold; counted lots convert; rounded up for packages and pieces only', () => {
    const [rice] = restock([setting('rice', { min_quantity: 1, min_unit: 'kg' })], [lot('rice', 100, 'g'), lot('rice', 200, 'g')]);
    expect(rice).toMatchObject({ productId: 'rice', kind: 'deficit', quantity: 0.7, unit: 'kg', counted: 0.3, unverified: false });
    const [pasta] = restock([setting('pasta', { min_quantity: 2, min_unit: 'paquet' })], [lot('pasta', 0.5, 'paquets')]);
    expect(pasta).toMatchObject({ kind: 'deficit', quantity: 2, unit: 'paquet', counted: 0.5 });
    const [eggs] = restock([setting('eggs', { min_quantity: 6, min_unit: 'pièce' })], [lot('eggs', 2.5, 'pièce')]);
    expect(eggs.quantity).toBe(4);
  });

  test('enough in stock, no proposal; a lot with an empty unit takes the product unit', () => {
    expect(restock([setting('milk', { min_quantity: 1, min_unit: 'l' })], [lot('milk', 1.5, 'l')])).toEqual([]);
    expect(restock([setting('milk', { min_quantity: 1, min_unit: 'l', unit_type: 'l' })], [lot('milk', 2, null, { unit_type: 'l' })])).toEqual([]);
  });

  test('a lot of unverified quantity is counted, and said only when it lowers the deficit', () => {
    const [flour] = restock([setting('flour', { min_quantity: 1, min_unit: 'kg' })], [lot('flour', 0.4, 'kg', { quantity_quality: 'unknown' })]);
    expect(flour).toMatchObject({ kind: 'deficit', quantity: 0.6, unverified: true });
    const [empty] = restock([setting('flour', { min_quantity: 1, min_unit: 'kg' })], [lot('flour', 0, 'kg', { quantity_quality: 'estimated' })]);
    expect(empty).toMatchObject({ quantity: 1, unverified: false });
  });

  test('an empty lot never blocks: past date or another unit, it counts as nothing', () => {
    const [sugar] = restock([setting('sugar', { min_quantity: 1, min_unit: 'kg' })],
      [lot('sugar', 0, 'paquet'), lot('sugar', 0, 'kg', { expiry_date: '2026-10-01', date_kind: 'best_before' })]);
    expect(sugar).toMatchObject({ kind: 'deficit', quantity: 1 });
  });

  test('a use-by date passed: the lot is not counted and that is said; a best-before or unknown one: to verify, no amount', () => {
    const [yoghurt] = restock([setting('yoghurt', { min_quantity: 4, min_unit: 'pièce' })],
      [lot('yoghurt', 4, 'pièce', { expiry_date: '2026-11-28', date_kind: 'use_by' }), lot('yoghurt', 1, 'pièce')]);
    expect(yoghurt).toMatchObject({ kind: 'deficit', quantity: 3, expiredUseBy: 1 });
    const [jam] = restock([setting('jam', { min_quantity: 2, min_unit: 'pièce' })], [lot('jam', 1, 'pièce', { expiry_date: '2026-11-28', date_kind: 'best_before' })]);
    expect(jam).toMatchObject({ kind: 'verify', reason: 'past_date', quantity: null, unit: 'pièce' });
    const [oil] = restock([setting('oil', { min_quantity: 1, min_unit: 'l' })], [lot('oil', 1, 'l', { expiry_date: '2026-11-30' })]);
    expect(oil).toMatchObject({ kind: 'verify', reason: 'past_date' });
  });

  test('a threshold no counted lot can be converted to: to verify; enough counted stock wins over a lot in another unit', () => {
    const [pasta] = restock([setting('pasta', { min_quantity: 2, min_unit: 'paquet' })], [lot('pasta', 500, 'g')]);
    expect(pasta).toMatchObject({ kind: 'verify', reason: 'unit', quantity: null, unit: 'paquet', counted: 0 });
    expect(restock([setting('pasta', { min_quantity: 2, min_unit: 'paquet' })], [lot('pasta', 500, 'g'), lot('pasta', 3, 'paquets')])).toEqual([]);
  });

  test('no lot at all: the whole threshold; a threshold without « produit de base » is followed too', () => {
    const [salt] = restock([setting('salt', { is_staple: false, min_quantity: 1, min_unit: 'kg' })], []);
    expect(salt).toMatchObject({ kind: 'deficit', quantity: 1, unit: 'kg', counted: 0 });
  });

  test('a staple without threshold: proposed when none is left, with the last stored line, else a quantity to type', () => {
    const settings = [setting('coffee', { unit_type: 'paquet' }), setting('tea')];
    const storings = [stored('c1', 'l1', 'coffee', '2026-11-10T10:00:00Z', 2, 'paquet')];
    const suggestions = restockSuggestions({ settings, lots: [lot('coffee', 0, 'paquet'), lot('tea', 0, 'sachet', { created_at: '2026-11-01T10:00:00Z' })],
      shopping: [], storings, undone: new Set(), now: NOW });
    expect(suggestions).toEqual([
      expect.objectContaining({ productId: 'coffee', kind: 'missing', quantity: 2, unit: 'paquet' }),
      expect.objectContaining({ productId: 'tea', kind: 'missing', quantity: null, unit: 'sachet' }),
    ]);
    expect(restock([setting('coffee')], [lot('coffee', 1, 'paquet')])).toEqual([]);
    expect(restock([setting('coffee')], [lot('coffee', 1, 'paquet', { expiry_date: '2026-11-01', date_kind: 'best_before' })]))
      .toEqual([expect.objectContaining({ kind: 'verify', reason: 'past_date' })]);
  });

  test('a product already on the list, to buy or to put away, is not proposed', () => {
    const settings = [setting('rice', { min_quantity: 1, min_unit: 'kg' }), setting('salt', { min_quantity: 1, min_unit: 'kg' })];
    expect(restock(settings, [], [row('rice', 200, 'g'), row('salt', 1, 'kg', true)])).toEqual([]);
  });

  test('a setting with neither staple nor threshold is not followed; proposals come by name', () => {
    const settings = [setting('b', { product_name: 'Sucre', min_quantity: 1, min_unit: 'kg' }), setting('a', { product_name: 'Riz', min_quantity: 1, min_unit: 'kg' }),
      setting('c', { is_staple: false })];
    expect(restock(settings, []).map(item => item.name)).toEqual(['Riz', 'Sucre']);
  });

  test('review: a blank unit falls back to the product one; an unverified lot is said only when it changes the amount', () => {
    const [rice] = restock([setting('rice', { min_quantity: 1, min_unit: 'kg', unit_type: 'kg' })], [lot('rice', 0.25, ' ', { unit_type: 'kg' })]);
    expect(rice).toMatchObject({ kind: 'deficit', quantity: 0.75, counted: 0.25 });
    const [eggs] = restock([setting('eggs', { min_quantity: 6, min_unit: 'pièce' })], [lot('eggs', 0.4, 'pièce', { quantity_quality: 'estimated' })]);
    // 5,6 or 6 rounds up to 6: the unverified lot does not change what is proposed.
    expect(eggs).toMatchObject({ quantity: 6, unverified: false });
  });

  test('review: a mark of the product lots grows with any change of them (versions), for dismissals', () => {
    const [coffee] = restock([setting('coffee')], [lot('coffee', 0, 'paquet', { stock_version: 3 }), lot('coffee', 0, 'paquet', { stock_version: 0 })]);
    expect(coffee.mark).toBe(5);
  });

  test('the need of one product for the stock: what is listed is deducted from the proposal', () => {
    const need = restockNeed({ setting: setting('pasta', { min_quantity: 3, min_unit: 'paquet' }), lots: [lot('pasta', 1, 'paquet')],
      shopping: [row('pasta', 1, 'paquet'), row('pasta', 250, 'g')], now: NOW });
    expect(need).toMatchObject({ kind: 'deficit', quantity: 2, unit: 'paquet', listed: 1, proposed: 1 });
    expect(need.listedOther).toBe(true);
    const enough = restockNeed({ setting: setting('pasta', { min_quantity: 1, min_unit: 'paquet' }), lots: [lot('pasta', 2, 'paquet')], shopping: [], now: NOW });
    expect(enough).toMatchObject({ kind: 'enough', proposed: null, listedOther: false });
    // Review: rounded once, from the raw deficit (2,5 − 0,5 listed = 2, not 3).
    const halves = restockNeed({ setting: setting('eggs', { min_quantity: 3, min_unit: 'pièce' }), lots: [lot('eggs', 0.5, 'pièce')],
      shopping: [row('eggs', 0.5, 'pièce')], now: NOW });
    expect(halves).toMatchObject({ quantity: 3, listed: 0.5, proposed: 2 });
  });
});

describe('frequent purchases (D10)', () => {
  const undone = new Set(['undone']);
  const frequent = (storings: StoringMovement[], extra: Partial<Parameters<typeof frequentPurchases>[0]> = {}) =>
    frequentPurchases({ storings, undone, followed: new Set(), shopping: [], now: NOW, ...extra });

  test('at least two storings not undone in 60 days; a line stored, undone, stored again counts once', () => {
    expect(frequent([stored('c1', 'l1', 'milk', '2026-11-01T10:00:00Z'), stored('c2', 'l2', 'milk', '2026-11-20T10:00:00Z', 2, 'l')]))
      .toEqual([{ productId: 'milk', count: 2, lastStoredAt: '2026-11-20T10:00:00Z', quantity: 2, unit: 'l' }]);
    expect(frequent([stored('undone', 'l1', 'milk', '2026-11-01T10:00:00Z'), stored('c2', 'l1', 'milk', '2026-11-02T10:00:00Z')])).toEqual([]);
  });

  test('two lines of one storing count once; the 60 days are a strict window', () => {
    expect(frequent([stored('c1', 'l1', 'eggs', '2026-11-20T10:00:00Z'), stored('c1', 'l2', 'eggs', '2026-11-20T10:00:00Z')])).toEqual([]);
    expect(frequent([stored('c1', 'l1', 'eggs', '2026-10-02T09:59:59Z'), stored('c2', 'l2', 'eggs', '2026-11-20T10:00:00Z')])).toEqual([]);
    expect(frequent([stored('c1', 'l1', 'eggs', '2026-10-02T10:00:00Z'), stored('c2', 'l2', 'eggs', '2026-11-20T10:00:00Z')])).toHaveLength(1);
  });

  test('left out: a product with a setting, one on the list, one stored less than 3 days ago', () => {
    const twice = (product: string, last: string) => [stored(`${product}1`, `${product}a`, product, '2026-11-01T10:00:00Z'), stored(`${product}2`, `${product}b`, product, last)];
    const storings = [...twice('rice', '2026-11-20T10:00:00Z'), ...twice('salt', '2026-11-20T10:00:00Z'), ...twice('jam', '2026-11-29T10:00:01Z'),
      ...twice('tea', '2026-11-28T10:00:00Z')];
    expect(frequent(storings, { followed: new Set(['rice']), shopping: [row('salt', 1, 'kg', true)] }).map(item => item.productId)).toEqual(['tea']);
  });

  test('the proposed amount is the last listed line, else what was stored', () => {
    const [bread] = frequent([stored('c1', 'l1', 'bread', '2026-11-01T10:00:00Z'), stored('c2', 'l2', 'bread', '2026-11-10T10:00:00Z', null, null)]);
    expect(bread).toMatchObject({ quantity: 2, unit: 'pièce' });
  });

  test('the last storing of each product, undone ones left out', () => {
    const last = lastStoredAtByProduct([stored('c1', 'l1', 'milk', '2026-11-01T10:00:00Z'), stored('undone', 'l2', 'milk', '2026-11-25T10:00:00Z')], undone);
    expect(last.get('milk')).toBe('2026-11-01T10:00:00Z');
  });
});

describe('dismissals', () => {
  test('a dismissed proposal stays away until a later storing (server dates), or until the counted stock grows', () => {
    const entry = { storedAt: '2026-11-20T10:00:00.000Z', counted: 0.5 };
    expect(isDismissed(entry, '2026-11-20T10:00:00+00:00', 0.5)).toBe(true);
    expect(isDismissed(entry, '2026-11-25T10:00:00+00:00', 0.5)).toBe(false);
    expect(isDismissed(entry, undefined, 0.5)).toBe(true);
    expect(isDismissed(entry, '2026-11-20T10:00:00Z', 0.8)).toBe(false);
    expect(isDismissed({ storedAt: null, counted: null }, '2026-11-02T10:00:00Z', null)).toBe(false);
    expect(isDismissed({ storedAt: null, counted: null }, undefined, null)).toBe(true);
    expect(isDismissed(undefined, undefined, null)).toBe(false);
    // Review: any change of the product's lots (a refill then emptied elsewhere) brings it back too.
    expect(isDismissed({ storedAt: null, counted: null, mark: 2 }, undefined, null, 2)).toBe(true);
    expect(isDismissed({ storedAt: null, counted: null, mark: 2 }, undefined, null, 4)).toBe(false);
  });

  test('what the device keeps is checked: an unreadable value counts as none', () => {
    expect(parseDismissals({ '11111111-1111-4111-8111-111111111111': { storedAt: null, counted: 1 } })).toEqual({ '11111111-1111-4111-8111-111111111111': { storedAt: null, counted: 1 } });
    expect(parseDismissals({ milk: { storedAt: 3 } })).toBeNull();
    expect(parseDismissals('illisible')).toBeNull();
    expect(parseDismissals({ '11111111-1111-4111-8111-111111111111': { storedAt: null, counted: null, mark: 4 } })).not.toBeNull();
  });
});
