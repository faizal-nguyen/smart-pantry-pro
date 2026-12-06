import { dailyPick } from '../dailyPick';

// Home fix 2026-12-06 (iPhone): the home always offered the same dish. The recipe of the day changes
// each Paris day and stays the same all day long, whatever order the ideas come in.
const OWNER = '00000000-0000-4000-8000-000000000001';
const idea = (id: string, source = 'recipes') => ({ id, reference: { id, source } });
const ideas = [idea('rasam'), idea('dal'), idea('biryani', 'recipes_catalog')];
const at = (iso: string) => new Date(iso);

test('another recipe each day, every candidate in turn', () => {
  const days = ['2026-12-06', '2026-12-07', '2026-12-08'].map(day => dailyPick(ideas, { now: at(`${day}T11:00:00Z`), owner: OWNER })!.id);
  expect(new Set(days).size).toBe(3);
  for (let index = 1; index < days.length; index += 1) expect(days[index]).not.toBe(days[index - 1]);
});

test('the same recipe all day long; it changes at midnight in Paris, not in UTC', () => {
  const morning = dailyPick(ideas, { now: at('2026-12-06T06:00:00Z'), owner: OWNER });
  // 23:30 in Paris (UTC+1 in December): still the 6th.
  expect(dailyPick(ideas, { now: at('2026-12-06T22:30:00Z'), owner: OWNER })).toBe(morning);
  // 00:10 in Paris: the 7th, while UTC is still the 6th.
  expect(dailyPick(ideas, { now: at('2026-12-06T23:10:00Z'), owner: OWNER })).not.toBe(morning);
});

test('the order the ideas come in does not change the pick', () => {
  const now = at('2026-12-06T11:00:00Z');
  const pick = dailyPick(ideas, { now, owner: OWNER })!.id;
  expect(dailyPick([...ideas].reverse(), { now, owner: OWNER })!.id).toBe(pick);
  expect(dailyPick([ideas[1], ideas[2], ideas[0]], { now, owner: OWNER })!.id).toBe(pick);
});

test('the account shifts the rotation: accounts one character apart start on different recipes', () => {
  const now = at('2026-12-06T11:00:00Z');
  const owners = ['a', 'b', 'c', 'd', 'e', 'f'].map(letter => `00000000-0000-4000-8000-00000000000${letter}`);
  expect(new Set(owners.map(owner => dailyPick(ideas, { now, owner })!.id)).size).toBeGreaterThan(1);
});

test('one candidate is the pick, none gives nothing', () => {
  const now = at('2026-12-06T11:00:00Z');
  expect(dailyPick([ideas[0]], { now, owner: OWNER })).toBe(ideas[0]);
  expect(dailyPick([], { now, owner: OWNER })).toBeNull();
});

test('an unreadable clock falls back on the first candidate', () => {
  expect(dailyPick(ideas, { now: new Date('not a date'), owner: OWNER })).toBe(ideas[0]);
});

// Review 2026-12-06: the pool changes during the day (stock, scores, a refetch). The recipe of the day
// is kept while it is still a candidate; the next day never repeats the one seen last, whatever the pool.
test('the recipe kept for the day stays while it is a candidate, and only then', () => {
  const now = at('2026-12-06T11:00:00Z');
  const pick = dailyPick(ideas, { now, owner: OWNER })!;
  const other = ideas.find(item => item !== pick)!;
  expect(dailyPick(ideas, { now, owner: OWNER, keep: `${other.reference.source}:${other.reference.id}` })).toBe(other);
  expect(dailyPick(ideas, { now, owner: OWNER, keep: 'recipes:gone' })).toBe(pick);
});
test('the recipe seen last is skipped when the rotation lands on it again, unless it is alone', () => {
  const now = at('2026-12-07T11:00:00Z');
  const pick = dailyPick(ideas, { now, owner: OWNER })!;
  const avoided = dailyPick(ideas, { now, owner: OWNER, avoid: `${pick.reference.source}:${pick.reference.id}` });
  expect(avoided).not.toBe(pick);
  expect(ideas).toContain(avoided);
  expect(dailyPick([pick], { now, owner: OWNER, avoid: `${pick.reference.source}:${pick.reference.id}` })).toBe(pick);
  // A full cycle is untouched: day after day on the same pool, the one seen the day before never comes back.
  const days = ['2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09'];
  let seen: string | null = null;
  const cycle = days.map(day => {
    const next = dailyPick(ideas, { now: at(`${day}T11:00:00Z`), owner: OWNER, avoid: seen })!;
    seen = `${next.reference.source}:${next.reference.id}`;
    return next.id;
  });
  expect(cycle).toEqual(days.map(day => dailyPick(ideas, { now: at(`${day}T11:00:00Z`), owner: OWNER })!.id));
});
