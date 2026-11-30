import { STOCK_SORTS, groupByLocation, isStockSort, sortLots, type StockSort } from '../stockOrder';

const NOW = new Date('2026-11-30T10:00:00Z');
const lot = (id: string, name: string, extra: Partial<{ expiry_date: string | null; created_at: string; updated_at: string; location: string | null }> = {}) => ({
  id, product: { name }, expiry_date: null, created_at: '2026-11-01T00:00:00Z', updated_at: '2026-11-01T00:00:00Z', location: null, ...extra,
});
const LOTS = [
  lot('a', 'Riz', { expiry_date: '2026-12-20', created_at: '2026-11-03T00:00:00Z', updated_at: '2026-11-10T00:00:00Z', location: 'Placard' }),
  lot('b', 'beurre', { expiry_date: '2026-12-02', created_at: '2026-11-05T00:00:00Z', updated_at: '2026-11-04T00:00:00Z', location: 'Réfrigérateur' }),
  lot('c', 'Épinards', { expiry_date: null, created_at: '2026-11-07T00:00:00Z', updated_at: '2026-11-20T00:00:00Z', location: 'congélateur' }),
  lot('d', 'Abricots', { expiry_date: '2026-12-02', created_at: '2026-11-02T00:00:00Z', updated_at: '2026-11-02T00:00:00Z', location: 'Cave' }),
  lot('e', 'Lentilles', { expiry_date: null, created_at: '2026-11-04T00:00:00Z', updated_at: '2026-11-04T00:00:00Z', location: '  ' }),
];
const ids = (sort: StockSort) => sortLots(LOTS, sort, NOW).map(item => item.id).join('');

test('the sorts offered, the first being the default', () => {
  expect(STOCK_SORTS.map(sort => sort.label)).toEqual(['À utiliser en premier', 'Derniers ajoutés', 'Nom', 'Dernière modification', 'Emplacement']);
  expect(STOCK_SORTS[0].value).toBe('use_first');
  expect(isStockSort('name')).toBe(true);
  expect(isStockSort('expiry')).toBe(false);
  expect(isStockSort(undefined)).toBe(false);
});

test('to use first: the nearest date first, then lots without date, a tie by name', () => {
  expect(ids('use_first')).toBe('dbace');
});

// Review 2026-11-30: an empty lot near its date came before the lots still there.
test('to use first, a lot with nothing left comes after the lots still there', () => {
  const empty = { ...lot('z', 'Zestes', { expiry_date: '2026-11-30' }), quantity: 0 };
  expect(sortLots([...LOTS, empty], 'use_first', NOW).map(item => item.id).join('')).toBe('dbacez');
});

test('last added, by name ignoring case and accents, last changed', () => {
  expect(ids('recent')).toBe('cbead');
  expect(ids('name')).toBe('dbcea');
  expect(ids('updated')).toBe('cabed');
});

test('by location: base locations in their order (synonyms included), then the others by name, then no location', () => {
  expect(ids('location')).toBe('bcade');
});

test('sorting leaves the input untouched', () => {
  const before = LOTS.map(item => item.id).join('');
  sortLots(LOTS, 'name', NOW);
  expect(LOTS.map(item => item.id).join('')).toBe(before);
});

test('groups by location in that order, spellings together, lots without location last as « À ranger »', () => {
  const groups = groupByLocation([
    ...sortLots(LOTS, 'use_first', NOW),
    lot('f', 'Petits pois', { location: 'Congélateur' }),
  ]);
  expect(groups.map(group => [group.label, group.lots.map(item => item.id).join('')])).toEqual([
    ['Frigo', 'b'], ['Congélateur', 'cf'], ['Placard', 'a'], ['Cave', 'd'], ['À ranger', 'e'],
  ]);
  expect(groups[groups.length - 1].key).toBeNull();
});
