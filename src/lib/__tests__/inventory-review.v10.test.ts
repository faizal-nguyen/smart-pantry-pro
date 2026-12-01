import {
  REVIEW_SEGMENT_SIZE, addedSince, buildReviewPlan, driftedLots, keepRest, refreshPlan, reviewLocations, segmentItems,
  type ChosenLots, type ReviewLot,
} from '../inventoryReview';

const lot = (id: string, name: string, location: string | null, extra: Partial<ReviewLot> = {}): ReviewLot => ({
  id, product_id: `p-${id}`, quantity: 1, unit: 'kg', location, expiry_date: null, stock_version: 2, product: { name, unit_type: 'kg' }, ...extra,
});
const many = (count: number, location: string | null, prefix: string) =>
  Array.from({ length: count }, (_, index) => lot(`${prefix}${String(index).padStart(3, '0')}`, `${prefix} ${String(index).padStart(3, '0')}`, location));

test('the plan: lots left only, by location (Frigo, Congélateur, Placard, the others, « À ranger » last), segments of 20 that never span two locations', () => {
  expect(REVIEW_SEGMENT_SIZE).toBe(20);
  const plan = buildReviewPlan([...many(45, 'Placard', 'p'), lot('empty', 'Vide', 'Frigo', { quantity: 0 }), ...many(3, 'frigo', 'f'),
    ...many(21, null, 'r'), lot('cave', 'Vin', 'Cave')]);
  expect(plan.segments.map(segment => [segment.label, segment.index, segment.lots.length])).toEqual([
    ['Frigo', 0, 3], ['Placard', 0, 20], ['Placard', 1, 20], ['Placard', 2, 5], ['Cave', 0, 1], ['À ranger', 0, 20], ['À ranger', 1, 1],
  ]);
  expect(plan.segments.flatMap(segment => segment.lots.map(planned => planned.id))).not.toContain('empty');
  expect(plan.segments[1].lots[0]).toEqual({ id: 'p000', version: 2 });
  expect(new Set(plan.segments.map(segment => segment.key)).size).toBe(plan.segments.length);
  expect(plan.segments[5]).toMatchObject({ location: null, label: 'À ranger', count: 21 });
});

test('each location is done when all its segments are confirmed; a segment with no lot left counts as done', () => {
  const plan = buildReviewPlan([...many(25, 'Placard', 'p'), ...many(2, 'Frigo', 'f')]);
  const [frigo, first, second] = plan.segments;
  expect(reviewLocations(plan, new Set([first.key]), new Set())).toEqual([
    { key: frigo.location, label: 'Frigo', lots: 2, reviewed: 0, segments: [frigo.key], done: false },
    { key: first.location, label: 'Placard', lots: 25, reviewed: 20, segments: [first.key, second.key], done: false },
  ]);
  expect(reviewLocations(plan, new Set([first.key, second.key]), new Set()).find(location => location.label === 'Placard')?.done).toBe(true);
  expect(reviewLocations(plan, new Set(), new Set(['f000', 'f001']))[0]).toMatchObject({ label: 'Frigo', done: true });
  // A lot gone from the stock is not counted: « 1 lot revu sur 1 », never « sur 2 ».
  expect(reviewLocations(plan, new Set([frigo.key]), new Set(['f000']))[0]).toMatchObject({ lots: 1, reviewed: 1, done: true });
});

test('a segment is sent once every lot has a choice, each on the version it was made on; a location only for keep or a quantity', () => {
  const plan = buildReviewPlan([lot('a', 'Riz', null), lot('b', 'Lait', null), lot('c', 'Sucre', null), lot('d', 'Thé', null)]);
  const segment = plan.segments[0];
  const chosen: ChosenLots = {
    a: { version: 2, choice: { action: 'keep', location: 'Placard' } },
    b: { version: 3, choice: { action: 'set_quantity', quantity: 0.5, unit: 'l' } },
    c: { version: 2, choice: { action: 'waste', reason: 'spoiled', whole_lot: true } },
  };
  expect(segmentItems(segment, chosen, new Set())).toBeNull();
  const items = segmentItems(segment, { ...chosen, d: { version: 2, choice: { action: 'consumed' } } }, new Set());
  expect(items).toEqual([
    { id: 'b', expected_version: 3, action: 'set_quantity', quantity: 0.5, unit: 'l' },
    { id: 'a', expected_version: 2, action: 'keep', location: 'Placard' },
    { id: 'c', expected_version: 2, action: 'waste', reason: 'spoiled', whole_lot: true },
    { id: 'd', expected_version: 2, action: 'consumed' },
  ]);
  // A lot gone from the stock is left out of its segment.
  expect(segmentItems(segment, chosen, new Set(['d']))?.map(item => item.id)).toEqual(['b', 'a', 'c']);
});

test('« Le reste : j\'en ai encore » keeps every lot without a choice, on its planned version', () => {
  const plan = buildReviewPlan([lot('a', 'Riz', null), lot('b', 'Lait', null)]);
  const chosen = keepRest(plan.segments[0], { a: { version: 2, choice: { action: 'consumed' } } }, new Set());
  expect(chosen).toEqual({ a: { version: 2, choice: { action: 'consumed' } }, b: { version: 2, choice: { action: 'keep' } } });
});

test('a lot changed, moved or gone since is told apart; its plan version follows the stock', () => {
  const plan = buildReviewPlan([lot('a', 'Riz', 'Placard'), lot('b', 'Lait', 'Placard'), lot('c', 'Sucre', 'Placard'), lot('d', 'Thé', 'Placard')]);
  const segment = plan.segments[0];
  const chosen: ChosenLots = { a: { version: 2, choice: { action: 'keep' } } };
  const current = new Map([
    ['a', lot('a', 'Riz', 'Placard', { stock_version: 4, quantity: 0.5 })],
    ['b', lot('b', 'Lait', 'Frigo', { stock_version: 3 })],
    ['d', lot('d', 'Thé', 'Placard')],
  ]);
  // In the segment's order (by name: Lait, Riz, Sucre, Thé).
  expect(driftedLots(segment, chosen, current)).toEqual([
    { id: 'b', kind: 'moved', lot: current.get('b') },
    { id: 'a', kind: 'changed', lot: current.get('a') },
    { id: 'c', kind: 'gone' },
  ]);
  const refreshed = refreshPlan(plan, current);
  expect(refreshed.segments[0].lots).toEqual([{ id: 'b', version: 3 }, { id: 'a', version: 4 }, { id: 'c', version: 2 }, { id: 'd', version: 2 }]);
  expect(plan.segments[0].lots[1].version).toBe(2);
});

test('lots added since the start are outside the plan, and told', () => {
  const plan = buildReviewPlan([lot('a', 'Riz', null)]);
  expect(addedSince(plan, [lot('a', 'Riz', null), lot('n', 'Nouveau', 'Frigo'), lot('z', 'Vide', null, { quantity: 0 })]).map(item => item.id)).toEqual(['n']);
});
