import type { ConservationHint } from '@smart/shared';
import { hintDuration, hintLabel, hintPast, hintStart, openedLabel, shortDay } from '../conservationText';

const NOW = new Date('2026-12-01T10:00:00+01:00');
const hint = (over: Partial<ConservationHint> = {}): ConservationHint => ({
  from: '2026-12-05', to: '2026-12-07', start: { date: '2026-12-01', kind: 'stored' }, state: 'unopened', place: 'fridge',
  duration: { min: 4, max: 6, unit: 'day' }, source: null, entry: null, version: 'conservation-guide-2026-12-01', ...over,
});

test('the line of a lot without a date says « estimation », and never « périmé »', () => {
  expect(hintLabel(hint(), NOW)).toBe('Repère : du 05/12 au 07/12 · estimation');
  expect(hintLabel(hint({ from: '2026-12-04', to: '2026-12-04' }), NOW)).toBe('Repère : vers le 04/12 · estimation');
  expect(hintLabel(hint({ state: 'if_unopened' }), NOW)).toBe('Repère si non ouvert : du 05/12 au 07/12 · estimation');
  // Review 2026-12-01: never worded like a written date past (« dépassée de N j »).
  expect(hintLabel(hint({ from: '2026-11-20', to: '2026-11-30' }), NOW)).toBe('Repère passé (jusqu’au 30/11) : à vérifier · estimation');
  expect(hintLabel(hint({ from: '2027-01-01', to: '2027-02-01' }), NOW)).toBe('Repère : du 01/01/2027 au 01/02/2027 · estimation');
  expect(hintPast(hint({ to: '2026-12-01' }), NOW)).toBe(false);
  expect(hintPast(hint({ to: '2026-11-30' }), NOW)).toBe(true);
});

test('the duration and where it starts from, in words', () => {
  expect(hintDuration(hint())).toBe('4 à 6 jours au réfrigérateur');
  expect(hintDuration(hint({ duration: { min: 1, max: 1, unit: 'week' }, place: 'pantry' }))).toBe('1 semaine au placard');
  expect(hintDuration(hint({ duration: { min: 6, max: 9, unit: 'month' }, place: 'freezer' }))).toBe('6 à 9 mois au congélateur');
  expect(hintDuration(hint({ duration: { min: 3, max: 3, unit: 'day' } }))).toBe('3 jours au réfrigérateur');
  expect(hintStart(hint())).toBe('depuis son rangement ici le 01/12/2026');
  expect(hintStart(hint({ start: { date: '2026-11-28', kind: 'opened' } }))).toBe('depuis l’ouverture le 28/11/2026');
  expect(hintStart(hint({ start: { date: '2026-11-20', kind: 'added' } }))).toBe('depuis l’ajout au stock le 20/11/2026');
  expect(openedLabel('2026-11-28', NOW)).toBe('Ouvert le 28/11');
  expect(shortDay('2025-11-28', NOW)).toBe('28/11/2025');
});
