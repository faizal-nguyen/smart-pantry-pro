import { cookingStarted, sortOpenCookings } from '../cookingResume';
import type { CookingSession } from '@/services/cookingSessions';

const OWNER = '00000000-0000-4000-8000-000000000001', OTHER = '00000000-0000-4000-8000-000000000002';
const now = new Date('2026-12-07T19:00:00+01:00');
const cooking = (id: string, patch: Record<string, unknown> = {}) => ({ id, owner: OWNER, name: `Cuisine ${id}`, state: 'in_progress', timers: [], created_at: '2026-12-07T17:30:00+01:00', updated_at: '2026-12-07T18:30:00+01:00', ...patch }) as unknown as CookingSession;
const DAY_AGO = '2026-12-06T18:59:00+01:00';

test('a cooking touched within the day leads the home', () => {
  const fresh = cooking('a');
  expect(sortOpenCookings([fresh], OWNER, now)).toEqual({ lead: fresh, stale: [] });
});

test('a cooking left alone for a day goes to the things to check, a fresher one leads', () => {
  const old = cooking('old', { updated_at: DAY_AGO }), fresh = cooking('fresh');
  expect(sortOpenCookings([old, fresh], OWNER, now)).toEqual({ lead: fresh, stale: [old] });
});

test('a running timer keeps a long cooking in the lead', () => {
  const bread = cooking('bread', { updated_at: DAY_AGO, timers: [{ ends_at: now.getTime() + 60_000 }] });
  expect(sortOpenCookings([bread], OWNER, now).lead).toBe(bread);
});

test('a confirmation to check always leads, however old, and is never set aside', () => {
  const pending = cooking('pending', { state: 'pending', updated_at: '2026-10-11T11:00:00+02:00' }), fresh = cooking('fresh');
  expect(sortOpenCookings([fresh, pending], OWNER, now)).toEqual({ lead: pending, stale: [] });
});

test('an unreadable last activity counts as left alone', () => {
  const unknown = cooking('unknown', { updated_at: 'hier' });
  expect(sortOpenCookings([unknown], OWNER, now)).toEqual({ lead: null, stale: [unknown] });
});

test('finished and abandoned cookings, and those of another account, are left out', () => {
  expect(sortOpenCookings([cooking('done', { state: 'done' }), cooking('gone', { state: 'abandoned' }), cooking('theirs', { owner: OTHER })], OWNER, now)).toEqual({ lead: null, stale: [] });
});

test('the start is told from the Paris day: today and yesterday with the time, before with the date', () => {
  expect(cookingStarted('2026-12-07T17:30:00+01:00', now)).toBe('commencée aujourd’hui à 17:30');
  expect(cookingStarted('2026-12-06T21:10:00+01:00', now)).toBe('commencée hier à 21:10');
  expect(cookingStarted('2026-10-11T09:00:00+02:00', now)).toBe('commencée le 11 octobre');
  expect(cookingStarted('hier', now)).toBe('');
});
