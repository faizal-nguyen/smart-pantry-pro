import { MealContextSchema } from '@smart/shared';
import { dailyPickKey,keptDailyPick } from '../dailyPick';

// Home fix 2026-12-07: the server picks the recipe of the day among every cookable dish. This device only
// remembers the one it showed today, sent back as `keep` so that the pick stays the same all day.
const OWNER = '00000000-0000-4000-8000-000000000001';
const ID = '6f1c2a4e-1b7d-4c39-9a51-2f0e8d7c6b5a';
const save = (value: unknown) => localStorage.setItem(`v10-routine:${OWNER}:daily-pick`, typeof value === 'string' ? value : JSON.stringify(value));

beforeEach(() => localStorage.clear());

test('the key of a recipe is its source and its id', () => {
  expect(dailyPickKey({ reference: { id: ID, source: 'recipes_catalog' } })).toBe(`recipes_catalog:${ID}`);
});

test('only the recipe of the same Paris day is kept', () => {
  save({ date: '2026-12-07', key: `recipes:${ID}` });
  expect(keptDailyPick(OWNER, '2026-12-07')).toBe(`recipes:${ID}`);
  expect(keptDailyPick(OWNER, '2026-12-08')).toBeNull();
});

test('nothing kept, an unreadable value or a malformed key: nothing is sent', () => {
  expect(keptDailyPick(OWNER, '2026-12-07')).toBeNull();
  for (const value of ['{oops', { date: '2026-12-07' }, { date: '2026-12-07', key: 'recipes:rasam' }, { date: '2026-12-07', key: `menus:${ID}` }, ['2026-12-07']]) {
    save(value);
    expect(keptDailyPick(OWNER, '2026-12-07')).toBeNull();
  }
});

test('the request asks for the recipe of the day with, at most, the one kept today', () => {
  for (const dailyPick of [{}, { keep: null }, { keep: `recipes:${ID}` }, { keep: `user_recipes:${ID}` }, { keep: `recipes_catalog:${ID}` }]) {
    expect(MealContextSchema.safeParse({ goal: 'tonight', dailyPick }).success).toBe(true);
  }
  for (const dailyPick of [{ keep: 'recipes:rasam' }, { keep: `menus:${ID}` }, { keep: `recipes:${ID}`, avoid: `recipes:${ID}` }, true]) {
    expect(MealContextSchema.safeParse({ goal: 'tonight', dailyPick }).success).toBe(false);
  }
});
