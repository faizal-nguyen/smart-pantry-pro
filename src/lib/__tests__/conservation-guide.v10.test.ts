import {
  CONSERVATION_ENTRIES, CONSERVATION_GUIDE_VERSION, CONSERVATION_SOURCES, conservationEntryFor,
  type ConservationSpan,
} from '@smart/shared';

const spans = CONSERVATION_ENTRIES.flatMap(entry => Object.entries(entry.places).flatMap(([place, states]) =>
  Object.entries(states ?? {}).map(([state, span]) => ({ entry: entry.id, place, state, span: span as ConservationSpan }))));

test('every duration names its source and the line it was copied from; every range holds', () => {
  expect(CONSERVATION_GUIDE_VERSION).toMatch(/^conservation-guide-\d{4}-\d{2}-\d{2}$/);
  for (const source of Object.values(CONSERVATION_SOURCES)) expect(source.url).toMatch(/^https:\/\//);
  for (const entry of CONSERVATION_ENTRIES) expect(Object.values(entry.places).some(states => Object.keys(states ?? {}).length)).toBe(true);
  for (const { span } of spans) {
    expect(Object.keys(CONSERVATION_SOURCES)).toContain(span.source);
    expect(span.line.trim().length).toBeGreaterThan(10);
    expect(Number.isInteger(span.min) && Number.isInteger(span.max) && span.min >= 1 && span.min <= span.max).toBe(true);
    expect(['day', 'week', 'month']).toContain(span.unit);
  }
});

test('an entry, an alias: none is written twice, so the order of the entries decides alone', () => {
  const ids = CONSERVATION_ENTRIES.map(entry => entry.id);
  expect(new Set(ids).size).toBe(ids.length);
  const aliases = CONSERVATION_ENTRIES.flatMap(entry => entry.aliases);
  expect(new Set(aliases).size).toBe(aliases.length);
});

test.each([
  ['Comté 18 mois', 'cheese-hard'],
  ['Emmental râpé', 'cheese-shredded'],
  ['Pomme de terre', 'potato'],
  ['Pommes Golden', 'apple'],
  ['Œufs de poule', 'eggs'],
  ['Oeufs bio', 'eggs'],
  ['Steak haché 5%', 'ground-meat'],
  ['Escalope de dinde', 'poultry'],
  ['Jambon blanc', 'cooked-ham'],
  ['Jambon de Bayonne', 'dry-ham'],
  ['Épinards surgelés', 'frozen-vegetables'],
  ['Épinards', 'leafy-greens'],
  ['Beurre doux', 'butter'],
  ['Saumon', 'fatty-fish'],
  ['Citrons', 'citrus'],
])('%s is kept as « %s »', (name, id) => expect(conservationEntryFor(name)?.id).toBe(id));

test.each([
  'Lait de coco', 'Saumon fumé', 'Thon en boîte', 'Oeufs durs', 'Poulet rôti', 'Salade de fruits', 'Salade composée', 'Raisins secs',
  'Pomme de terre douce', 'Jus d’orange', 'Steak végétal', 'Ail des ours', 'Carottes râpées', 'Soupe en brique', 'Lait', 'Crème fraîche', '',
])('« %s » is not covered: no marker', name => expect(conservationEntryFor(name)).toBeNull());

test('a few durations, as their sources give them', () => {
  const at = (id: string) => CONSERVATION_ENTRIES.find(entry => entry.id === id)!;
  expect(at('cheese-hard').places.fridge?.opened).toMatchObject({ min: 3, max: 4, unit: 'week', source: 'foodkeeper' });
  expect(at('cooked-ham').places.fridge?.opened).toMatchObject({ min: 3, max: 3, unit: 'day', source: 'anses' });
  expect(at('leftovers').places.fridge?.unopened).toMatchObject({ min: 3, max: 3, unit: 'day', source: 'spf' });
  expect(at('ground-meat').places.fridge).toEqual({ unopened: expect.objectContaining({ min: 1, max: 2, unit: 'day', source: 'foodsafety' }) });
});
