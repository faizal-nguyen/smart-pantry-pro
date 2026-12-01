import type { ReviewSegment } from '../inventoryReview';
import {
  checkDraft, choiceLabel, choiceSummary, chosenText, confirmText, draftFrom, driftText, emptyDraft, parseAmount, reviewedText, segmentRange, segmentTitle,
} from '../inventoryReviewText';

const segment = (index: number, lots: number, count: number): ReviewSegment => ({ key: `placard:${index}`, location: 'placard', label: 'Placard', index, count,
  lots: Array.from({ length: lots }, (_, n) => ({ id: `l${n}`, version: 1 })) });

test('a segment is named by its place in its location; a location of one segment, by its count', () => {
  expect(segmentTitle(segment(0, 20, 45), 20)).toBe('Placard · lots 1 à 20 sur 45');
  expect(segmentTitle(segment(2, 5, 45), 20)).toBe('Placard · lots 41 à 45 sur 45');
  expect(segmentTitle(segment(0, 1, 1), 20)).toBe('Placard · 1 lot');
  expect(segmentRange(segment(1, 20, 45), 20)).toBe('Lots 21 à 40');
  expect(segmentRange(segment(0, 12, 12), 20)).toBe('12 lots');
});

test('counts read in French: one lot, several lots, zero in the singular', () => {
  expect(reviewedText(0, 23)).toBe('0 lot revu sur 23');
  expect(reviewedText(20, 23)).toBe('20 lots revus sur 23');
  expect(chosenText(1, 2)).toBe('1 lot choisi sur 2');
  expect(confirmText(20)).toBe('Confirmer ces 20 lots');
  expect(confirmText(1)).toBe('Confirmer ce lot');
});

test('a confirmed segment is summed up by action, with the lots given a location', () => {
  expect(choiceSummary([{ action: 'keep' }, { action: 'keep', location: 'Placard' }, { action: 'set_quantity', quantity: 1, unit: 'kg' },
    { action: 'consumed' }, { action: 'waste', reason: 'other', whole_lot: true }, { action: 'waste', reason: 'spoiled', quantity: 1, unit: 'kg' }]))
    .toBe('2 gardés, 1 corrigé, 1 consommé, 2 pertes. 1 lot rangé.');
});

test('why a lot is asked again', () => {
  expect(driftText({ kind: 'changed', quantity: 0.5, unit: 'kg' })).toBe('A changé depuis le début de l’inventaire : il en reste 0,5 kg.');
  expect(driftText({ kind: 'moved', location: 'Frigo' })).toBe('Déplacé vers Frigo depuis le début de l’inventaire.');
  expect(driftText({ kind: 'moved', location: null })).toBe('Retiré de son emplacement depuis le début de l’inventaire.');
  expect(driftText({ kind: 'gone' })).toBe('Ce lot n’est plus dans ton stock : il est laissé de côté.');
});

test('amounts typed with a comma or a point; anything else is not one', () => {
  expect(parseAmount(' 1,5 ')).toBe(1.5);
  expect(parseAmount('250')).toBe(250);
  for (const text of ['', 'abc', '-1', '1e3', '1,2,3', 'Infinity']) expect(parseAmount(text)).toBeNull();
});

test('the fields of a lot read into its choice: nothing while a field is empty, an error when it is wrong', () => {
  const draft = emptyDraft();
  expect(checkDraft(draft, 'kg', 2, true)).toEqual({ choice: null, error: null });
  expect(checkDraft({ ...draft, mode: 'keep', location: 'Placard' }, 'kg', 2, true).choice).toEqual({ action: 'keep', location: 'Placard' });
  // A lot that has a location is never given another one here.
  expect(checkDraft({ ...draft, mode: 'keep', location: 'Placard' }, 'kg', 2, false).choice).toEqual({ action: 'keep' });
  expect(checkDraft({ ...draft, mode: 'set_quantity' }, 'kg', 2, true)).toEqual({ choice: null, error: null });
  expect(checkDraft({ ...draft, mode: 'set_quantity', quantity: 'x' }, 'kg', 2, true).error).toBe('Indique une quantité de 0 ou plus.');
  expect(checkDraft({ ...draft, mode: 'set_quantity', quantity: '0' }, 'kg', 2, true).choice).toEqual({ action: 'set_quantity', quantity: 0, unit: 'kg' });
  expect(checkDraft({ ...draft, mode: 'consumed' }, 'kg', 2, true).choice).toEqual({ action: 'consumed' });
  expect(checkDraft({ ...draft, mode: 'waste' }, 'kg', 2, true).choice).toEqual({ action: 'waste', reason: 'expired', whole_lot: true });
  const part = { ...draft, mode: 'waste' as const, wholeLot: false, reason: 'spoiled' as const };
  expect(checkDraft(part, 'kg', 2, true)).toEqual({ choice: null, error: null });
  expect(checkDraft({ ...part, wasted: '0' }, 'kg', 2, true).error).toBe('Indique la quantité jetée, plus de 0.');
  expect(checkDraft({ ...part, wasted: '3' }, 'kg', 2, true).error).toBe('Il n’en reste que 2 kg : choisis « Tout le lot » ou une quantité plus petite.');
  expect(checkDraft({ ...part, wasted: '0,5' }, 'kg', 2, true).choice).toEqual({ action: 'waste', reason: 'spoiled', quantity: 0.5, unit: 'kg' });
  // A lot without a unit cannot take an amount: said as such, not as a wrong amount.
  const noUnit = 'Ce lot n’a pas d’unité : choisis une autre action, ou corrige-le dans « Mon stock ».';
  expect(checkDraft({ ...draft, mode: 'set_quantity', quantity: '2' }, '', 2, true)).toEqual({ choice: null, error: noUnit });
  expect(checkDraft({ ...part, wasted: '1' }, '', 2, true)).toEqual({ choice: null, error: noUnit });
});

test('a choice made before shows its fields again', () => {
  expect(draftFrom(undefined)).toEqual(emptyDraft());
  expect(draftFrom({ action: 'set_quantity', quantity: 1234.5, unit: 'g', location: 'Frigo' })).toMatchObject({ mode: 'set_quantity', quantity: '1234,5', location: 'Frigo' });
  expect(draftFrom({ action: 'waste', reason: 'leftover', quantity: 0.25, unit: 'kg' })).toMatchObject({ mode: 'waste', wholeLot: false, wasted: '0,25', reason: 'leftover' });
  expect(draftFrom({ action: 'waste', reason: 'other', whole_lot: true })).toMatchObject({ mode: 'waste', wholeLot: true, reason: 'other' });
});

test('what was chosen for a lot, as a confirmed segment lists it', () => {
  expect(choiceLabel({ action: 'keep', location: 'Placard' })).toBe('J’en ai encore · rangé dans Placard');
  expect(choiceLabel({ action: 'set_quantity', quantity: 0.4, unit: 'kg' })).toBe('Nouvelle quantité : 0,4 kg');
  expect(choiceLabel({ action: 'consumed' })).toBe('Tout consommé');
  expect(choiceLabel({ action: 'waste', reason: 'spoiled', whole_lot: true })).toBe('Perte : tout le lot (Abîmé / moisi)');
  expect(choiceLabel({ action: 'waste', reason: 'expired', quantity: 100, unit: 'g' })).toBe('Perte : 100 g (Périmé)');
});
