import { CONSERVATION_GUIDE_VERSION, conservationHint, type HintLot } from '@smart/shared';
import { lotLocationKind } from '../stockConservation';

const lot = (name: string, extra: Partial<HintLot> = {}): HintLot =>
  ({ product: { name }, expiry_date: null, opened_at: null, stored_since: '2026-12-01', created_at: '2026-11-20T10:00:00Z', notes: null, ...extra });
const fridge = { locationKind: 'fridge' as const };

test('a lot stored since a day: the range of its product and place, from that day, with its source and version', () => {
  expect(conservationHint(lot('Beurre doux'), fridge)).toEqual({
    from: '2027-01-01', to: '2027-02-01', start: { date: '2026-12-01', kind: 'stored' }, state: 'unopened', place: 'fridge',
    duration: { min: 1, max: 2, unit: 'month' }, entry: { id: 'butter', label: 'Beurre' }, version: CONSERVATION_GUIDE_VERSION,
    source: expect.objectContaining({ title: expect.stringContaining('FoodKeeper'), url: expect.stringMatching(/^https:/), line: expect.stringContaining('Butter') }),
  });
});

test('a date written on the lot prevails: no marker in its place', () => {
  expect(conservationHint(lot('Beurre doux', { expiry_date: '2026-12-20' }), fridge)).toBeNull();
});

test('no marker for notes that ask for a check, a hidden product, a lot « À ranger » or in another place, a product not covered', () => {
  expect(conservationHint(lot('Beurre doux', { notes: 'Conservation à vérifier.' }), fridge)).toBeNull();
  expect(conservationHint(lot('Beurre doux'), { ...fridge, settings: { conservation_hidden: true } })).toBeNull();
  expect(conservationHint(lot('Beurre doux'), { locationKind: null })).toBeNull();
  expect(conservationHint(lot('Beurre doux'), { locationKind: 'other' })).toBeNull();
  expect(conservationHint(lot('Lait demi-écrémé'), fridge)).toBeNull();
  expect(conservationHint(lot('Beurre doux'), { locationKind: 'pantry' })).toBeNull();
});

test('a lot from before E4 starts from the day it was added, « si non ouvert »; never in the freezer', () => {
  expect(conservationHint(lot('Pommes Golden', { stored_since: null }), fridge)).toMatchObject({
    start: { date: '2026-11-20', kind: 'added' }, state: 'if_unopened', from: '2026-12-18', to: '2027-01-01' });
  expect(conservationHint(lot('Pommes Golden', { stored_since: null }), { locationKind: 'freezer' })).toBeNull();
  expect(conservationHint(lot('Pommes Golden'), { locationKind: 'freezer' })).toMatchObject({ place: 'freezer', from: '2027-08-01', to: '2027-08-01' });
});

test('an opened lot starts from its opening, with the duration after opening; the account\'s own duration prevails, even uncovered', () => {
  expect(conservationHint(lot('Comté 18 mois', { opened_at: '2026-11-28' }), fridge)).toMatchObject({
    start: { date: '2026-11-28', kind: 'opened' }, state: 'opened', from: '2026-12-19', to: '2026-12-26', duration: { min: 3, max: 4, unit: 'week' } });
  expect(conservationHint(lot('Jambon blanc', { opened_at: '2026-12-01' }), fridge)).toMatchObject({
    from: '2026-12-04', to: '2026-12-04', source: expect.objectContaining({ title: expect.stringContaining('ANSES') }) });
  expect(conservationHint(lot('Confiture maison', { opened_at: '2026-12-01' }), { ...fridge, settings: { opened_shelf_life_days: 4 } })).toMatchObject({
    from: '2026-12-05', to: '2026-12-05', source: null, entry: null, state: 'opened' });
  // Decided 2026-12-01: an opened dry-cured ham follows the ANSES rule, like cooked ham and bacon.
  expect(conservationHint(lot('Jambon de Bayonne', { opened_at: '2026-12-01' }), fridge)).toMatchObject({
    from: '2026-12-04', to: '2026-12-04', duration: { min: 3, max: 3, unit: 'day' }, source: expect.objectContaining({ title: expect.stringContaining('ANSES') }) });
  // Raw meat: no duration after opening is given, so no marker.
  expect(conservationHint(lot('Steak haché', { opened_at: '2026-12-01' }), fridge)).toBeNull();
  // Review 2026-12-01: an opened lot in the freezer has no source for its duration: no marker.
  expect(conservationHint(lot('Steak haché', { opened_at: '2026-12-01' }), { locationKind: 'freezer' })).toBeNull();
  expect(conservationHint(lot('Steak haché'), { locationKind: 'freezer' })).toMatchObject({ state: 'unopened', from: '2027-03-01', to: '2027-04-01' });
});

test('a month ends on its last day: 31 January plus a month is 28 February', () => {
  expect(conservationHint(lot('Beurre doux', { stored_since: '2026-01-31' }), fridge)).toMatchObject({ from: '2026-02-28', to: '2026-03-31' });
});

test('the kind of a lot\'s place: a base location, one of the account\'s, a text kept as « other », none', () => {
  const custom = [{ name: 'Cave à vin', kind: 'pantry' as const }];
  expect(lotLocationKind('réfrigérateur', custom)).toBe('fridge');
  expect(lotLocationKind('Congélateur', custom)).toBe('freezer');
  expect(lotLocationKind('cave a vin', custom)).toBe('pantry');
  expect(lotLocationKind('Garage', custom)).toBe('other');
  expect(lotLocationKind('  ', custom)).toBeNull();
  expect(lotLocationKind(null, custom)).toBeNull();
});
