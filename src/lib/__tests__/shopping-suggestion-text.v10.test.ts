import { frequentReason, ofProduct, restockNotes, restockReason } from '../shoppingSuggestionText';
import type { RestockView } from '@/hooks/useShoppingSuggestions';

const item = (extra: Partial<RestockView>): RestockView => ({
  productId: 'p', name: 'Riz', kind: 'deficit', quantity: 1, unit: 'kg', counted: 0, threshold: { quantity: 1, unit: 'kg' },
  unverified: false, reason: null, expiredUseBy: 0, mark: 1, lastStoredAt: null, ...extra,
});

test('the reasons of a restock, in words; the threshold with its unit', () => {
  expect(restockReason(item({ counted: 0.25, quantity: 0.75 }))).toBe('Il en reste 0,25 kg sur 1 kg.');
  expect(restockReason(item({}))).toBe('Il n’en reste plus (à garder : 1 kg).');
  expect(restockReason(item({ kind: 'missing', threshold: null, counted: null }))).toBe('Il n’en reste plus.');
  expect(restockReason(item({ kind: 'verify', reason: 'past_date', quantity: null }))).toBe('Date dépassée : vérifie ce qu’il en reste dans ton stock.');
  expect(restockReason(item({ kind: 'verify', reason: 'unit', unit: 'paquet', counted: 1 }))).toBe('Au moins 1 paquet en stock ; le reste n’est pas compté en paquet.');
});

test('what the count leaves aside is said, singular and plural', () => {
  expect(restockNotes(item({ unverified: true, expiredUseBy: 1 }))).toEqual(['D’après des quantités non vérifiées.', '1 lot à DLC dépassée n’est pas compté.']);
  expect(restockNotes(item({ expiredUseBy: 2 }))).toEqual(['2 lots à DLC dépassée ne sont pas comptés.']);
  expect(restockNotes(item({}))).toEqual([]);
});

test('a frequent purchase says when it was last put away; « de » is elided before a vowel', () => {
  const now = new Date('2026-12-01T10:00:00Z');
  expect(frequentReason({ productId: 'p', name: 'Lait', count: 2, lastStoredAt: '2026-11-30T09:00:00Z', quantity: 1, unit: 'l' }, now))
    .toBe('Rangé 2 fois en 60 jours, la dernière il y a 1 jour.');
  expect(ofProduct('Œufs')).toBe('d’Œufs');
  expect(ofProduct('Huile')).toBe('d’Huile');
  expect(ofProduct('Lait')).toBe('de Lait');
  // Review: no elision before « y », nor before an aspirated « h ».
  expect(ofProduct('Yaourts')).toBe('de Yaourts');
  expect(ofProduct('Haricots verts')).toBe('de Haricots verts');
});
