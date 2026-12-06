import { allocateCookingStock, type StockIngredient, type StockLot } from '@smart/shared';
import { availableFor, buildUsedReview, gaugeLevels, quarterLabel, readUsedChoices, relatedLots, type UsedChoices, type UsedRow } from '@/lib/cookingReview';

// V11-03 E5b: the corpus of the mockups (Pâtes à la sauce tomate, 2 portions).
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const lot = (n: number, product_name: string, quantity: number, unit: string | null, extra: Partial<StockLot> = {}): StockLot =>
  ({ id: id(n), product_id: id(100 + n), product_name, quantity, unit, stock_version: 1, ...extra });
const ingredient = (ingredient_name: string, quantity: number | null, unit: string | null): StockIngredient =>
  ({ ingredient_name, quantity, unit, is_essential: true });

const PATES = lot(1, 'Pâtes', 500, 'g', { expiry_date: '2026-12-20' });
const TOMATES = lot(2, 'Tomates concassées', 2, 'boîte', { packaging: { count_unit: 'boîte', quantity: 400, unit: 'g', settings_version: 3 } });
const HUILE = lot(3, 'Huile d’olive', 1, 'bouteille');
const SEL = lot(4, 'Sel', 0.25, 'kg');
const FARINE = lot(5, 'Farine', 1, 'kg');
const LOTS = [PATES, TOMATES, HUILE, SEL, FARINE];
const RECIPE = [ingredient('Pâtes', 320, 'g'), ingredient('Tomates concassées', 400, 'g'), ingredient('Huile d’olive', 2, 'c. à soupe'),
  ingredient('Ail', 2, 'gousse'), ingredient('Basilic frais', 1, 'botte'), ingredient('Parmesan', 40, 'g'), ingredient('Sel', 1, 'pincée')];

const review = (choices: UsedChoices = {}, extra: { servings?: number; lots?: StockLot[]; ingredients?: StockIngredient[] } = {}) =>
  buildUsedReview({ ingredients: extra.ingredients ?? RECIPE, lots: extra.lots ?? LOTS, base: 2, servings: extra.servings ?? 2, choices });
const row = (rows: UsedRow[], index: number) => rows.find(item => item.index === index)!;
/** What the server recomputes from the confirmation: never anything missing. */
const nothingMissing = (result: ReturnType<typeof review>, extra: { servings?: number; lots?: StockLot[]; ingredients?: StockIngredient[] } = {}) =>
  expect(allocateCookingStock(extra.ingredients ?? RECIPE, extra.lots ?? LOTS, 2, extra.servings ?? 2, result.adjustments, result.outside_inventory).missing).toEqual([]);

describe('the review starts filled in, as « Cuisinée » would take it', () => {
  test('three groups: taken, to settle, nothing to take', () => {
    const result = review();
    expect(result.rows.map(item => [item.name, item.group])).toEqual([
      ['Pâtes', 'take'], ['Tomates concassées', 'take'], ['Huile d’olive', 'ask'],
      ['Ail', 'none'], ['Basilic frais', 'none'], ['Parmesan', 'none'], ['Sel', 'none']]);
    expect(result.rows.filter(item => item.group === 'none').map(item => item.group === 'none' && [item.name, item.reason, item.inStock]))
      .toEqual([['Ail', 'absent', false], ['Basilic frais', 'absent', false], ['Parmesan', 'absent', false], ['Sel', 'trace', true]]);
    expect(result.adjustments).toEqual([]);
    expect(result.outside_inventory).toEqual([2, 3, 4, 5, 6]);
    nothingMissing(result);
  });

  test('each lot taken reads before → after, in the unit of the lot, the packaging said', () => {
    const { rows } = review();
    expect(row(rows, 0)).toMatchObject({ status: 'recipe', quantity: 320, unit: 'g', lines: [{ lot: PATES, taken: 320, before: 500, after: 180, viaPackaging: false }] });
    expect(row(rows, 1)).toMatchObject({ status: 'recipe', lines: [{ lot: TOMATES, taken: 1, before: 2, after: 1, viaPackaging: true }] });
    expect(row(rows, 2)).toMatchObject({ group: 'ask', lot: HUILE, before: 1, step: 0.25, lines: [] });
  });

  test('short of the recipe, all that is left is taken and the row says so', () => {
    const result = review({}, { servings: 4 });
    expect(row(result.rows, 0)).toMatchObject({ group: 'take', status: 'partial', quantity: 640, lines: [{ taken: 500, before: 500, after: 0 }] });
    expect(result.adjustments).toEqual([{ ingredient_index: 0, quantity: 500, unit: 'g' }]);
    nothingMissing(result, { servings: 4 });
  });

  test('two ingredients sharing a lot: the second takes what the first left', () => {
    const ingredients = [ingredient('Oignon', 2, 'pièce'), ingredient('Oignon', 2, 'pièce')];
    const lots = [lot(9, 'Oignon', 3, 'pièce')];
    const result = review({}, { ingredients, lots });
    expect(row(result.rows, 0)).toMatchObject({ status: 'recipe', lines: [{ before: 3, after: 1 }] });
    expect(row(result.rows, 1)).toMatchObject({ status: 'partial', lines: [{ before: 1, after: 0 }] });
    expect(availableFor(result, 0, lots[0])).toBe(2);
    expect(availableFor(result, 1, lots[0])).toBe(1);
    nothingMissing(result, { ingredients, lots });
  });

  test('tap water is never asked about', () => {
    const ingredients = [ingredient('Eau', 500, 'ml')];
    const result = review({}, { ingredients, lots: [] });
    expect(result.rows).toMatchObject([{ group: 'none', reason: 'water' }]);
    expect(result.outside_inventory).toEqual([]);
  });

  test('a product in stock without a quantity in the recipe stays untouched, to specify', () => {
    const ingredients = [ingredient('Sel', null, null)];
    const result = review({}, { ingredients });
    expect(result.rows).toMatchObject([{ group: 'none', reason: 'quantity', inStock: true }]);
    nothingMissing(result, { ingredients });
  });

  test('a measured lot met by an ingredient it cannot convert is asked about, without a gauge', () => {
    const ingredients = [ingredient('Ail', 2, 'gousse')];
    const lots = [lot(8, 'Ail', 50, 'g')];
    expect(review({}, { ingredients, lots }).rows).toMatchObject([{ group: 'ask', step: null, before: 50 }]);
  });
});

describe('the gauge: « Il en reste combien ? »', () => {
  test('quarters down to one less, five at most', () => {
    expect(gaugeLevels(1, 0.25)).toEqual([1, 0.75, 0.5, 0.25, 0]);
    expect(gaugeLevels(2, 0.25)).toEqual([2, 1.75, 1.5, 1.25, 1]);
    expect(gaugeLevels(0.6, 0.25)).toEqual([0.6, 0.5, 0.25, 0]);
    expect(gaugeLevels(1.3, 0.25)).toEqual([1.3, 1.25, 1, 0.75, 0.5]);
  });

  test('whole pieces for a lot counted in pieces', () => {
    expect(gaugeLevels(6, 1)).toEqual([6, 5, 4, 3, 2]);
    expect(gaugeLevels(1.5, 1)).toEqual([1.5, 1, 0]);
  });

  test('labels in quarters', () => {
    expect([0.75, 0.5, 0.25, 1, 1.5, 1.25, 2, 0.6].map(quarterLabel)).toEqual(['¾', '½', '¼', '1', '1 ½', '1 ¼', '2', '0,6']);
  });

  test('¾ left of a bottle takes ¼ of it, in its own unit: no packaging needed', () => {
    const result = review({ 2: { kind: 'left', lot: HUILE.id, left: 0.75 } });
    expect(result.adjustments).toEqual([{ ingredient_index: 2, quantity: 0.25, unit: 'bouteille', inventory_id: HUILE.id, inventory_product_id: HUILE.product_id }]);
    expect(result.outside_inventory).toEqual([3, 4, 5, 6]);
    expect(row(result.rows, 2)).toMatchObject({ group: 'ask', lines: [{ taken: 0.25, before: 1, after: 0.75 }] });
    nothingMissing(result);
  });

  test('« Comme avant » takes nothing', () => {
    const result = review({ 2: { kind: 'left', lot: HUILE.id, left: 1 } });
    expect(result.outside_inventory).toContain(2);
    expect(result.adjustments).toEqual([]);
  });
});

describe('corrections', () => {
  test('« Rien » leaves an ingredient untouched', () => {
    const result = review({ 0: { kind: 'none' } });
    expect(row(result.rows, 0)).toMatchObject({ group: 'take', status: 'untouched', lines: [] });
    expect(result.outside_inventory).toContain(0);
    nothingMissing(result);
  });

  test('another amount from the same lot', () => {
    const result = review({ 0: { kind: 'amount', quantity: 350, unit: 'g', lot: PATES.id } });
    expect(row(result.rows, 0)).toMatchObject({ status: 'corrected', lines: [{ taken: 350, before: 500, after: 150 }] });
    expect(result.adjustments).toEqual([{ ingredient_index: 0, quantity: 350, unit: 'g', inventory_id: PATES.id, inventory_product_id: PATES.product_id }]);
    nothingMissing(result);
  });

  test('an absent ingredient taken from another product joins the list of what is taken', () => {
    const grana = lot(6, 'Grana Padano', 200, 'g');
    const lots = [...LOTS, grana];
    const result = review({ 5: { kind: 'amount', quantity: 40, unit: 'g', lot: grana.id } }, { lots });
    expect(row(result.rows, 5)).toMatchObject({ group: 'take', status: 'corrected', lines: [{ lot: grana, before: 200, after: 160 }] });
    expect(result.outside_inventory).not.toContain(5);
    nothingMissing(result, { lots });
  });

  test('a choice beyond what the stock now holds is cut down to it', () => {
    const result = review({ 0: { kind: 'amount', quantity: 800, unit: 'g', lot: PATES.id } });
    expect(row(result.rows, 0).lines).toMatchObject([{ taken: 500, after: 0 }]);
    nothingMissing(result);
  });

  test('a choice on a lot no longer in the stock falls back to the default', () => {
    const result = review({ 0: { kind: 'amount', quantity: 100, unit: 'g', lot: id(77) }, 2: { kind: 'left', lot: id(78), left: 0 } });
    expect(row(result.rows, 0)).toMatchObject({ status: 'recipe', lines: [{ taken: 320 }] });
    expect(row(result.rows, 0).choice).toBeUndefined();
    expect(result.outside_inventory).toContain(2);
  });
});

describe('choices kept on the device', () => {
  test('an unreadable entry is dropped, never an error', () => {
    expect(readUsedChoices({
      0: { kind: 'none' }, 1: { kind: 'amount', quantity: -1, unit: 'g' }, 2: { kind: 'left', lot: 'pas-un-id', left: 0 },
      3: { kind: 'amount', quantity: 40, unit: 'g', lot: id(6) }, 9: { kind: 'none' }, x: { kind: 'none' }, 4: 'rien',
    }, 7)).toEqual({ 0: { kind: 'none' }, 3: { kind: 'amount', quantity: 40, unit: 'g', lot: id(6) } });
    expect(readUsedChoices(null, 7)).toEqual({});
    expect(readUsedChoices([{ kind: 'none' }], 7)).toEqual({});
  });
});

describe('the products offered for an ingredient', () => {
  test('only those close to it, in stock, same name first then by date', () => {
    const lots = [lot(11, 'Pâtes complètes', 1, 'kg', { expiry_date: '2026-12-12' }), FARINE, PATES, lot(12, 'Pâtes', 0, 'g')];
    expect(relatedLots(RECIPE[0], lots).map(item => item.id)).toEqual([PATES.id, id(11)]);
  });

  test('the product the recipe points to counts as close', () => {
    expect(relatedLots({ ...RECIPE[5], inventory_product_id: FARINE.product_id }, LOTS)).toEqual([FARINE]);
  });
});

// Independent review of 6 December 2026: each finding reproduced here first.
describe('review findings', () => {
  const OIL_TWICE = [ingredient('Huile d’olive', 2, 'c. à soupe'), ingredient('Huile d’olive', 1, 'c. à café')];
  const twice = (choices: UsedChoices) => review(choices, { ingredients: OIL_TWICE, lots: [HUILE] });

  test('two gauges on one bottle: the second starts from what the first left', () => {
    const result = twice({ 0: { kind: 'left', lot: HUILE.id, left: 0.5 }, 1: { kind: 'left', lot: HUILE.id, left: 0.25 } });
    expect(row(result.rows, 1)).toMatchObject({ group: 'ask', before: 0.5, lines: [{ taken: 0.25, before: 0.5, after: 0.25 }] });
    expect(result.adjustments.map(item => [item.ingredient_index, item.quantity])).toEqual([[0, 0.5], [1, 0.25]]);
    nothingMissing(result, { ingredients: OIL_TWICE, lots: [HUILE] });
  });

  test('a level above what is left now takes nothing', () => {
    const result = twice({ 0: { kind: 'left', lot: HUILE.id, left: 0.5 }, 1: { kind: 'left', lot: HUILE.id, left: 0.75 } });
    expect(row(result.rows, 1)).toMatchObject({ before: 0.5, lines: [] });
    expect(result.outside_inventory).toEqual([1]);
  });

  test('stored keys are whole indexes only', () => {
    const none = { kind: 'none' } as const;
    expect(readUsedChoices({ '': none, ' 1': none, '0.0': none, '1e0': none, 2: none }, 7)).toEqual({ 2: none });
  });
});
