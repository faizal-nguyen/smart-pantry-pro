import { readUpcomingMenu, upcomingMenuContext, type UpcomingWeek } from '../upcomingMenu';

const TODAY = '2026-12-10'; // a Thursday: the next seven days span two weeks
const entry = (id: string, week: string, day: number, meal: string, name: string | null) =>
  ({ id, week_start_date: week, day_of_week: day, meal_type: meal, recipe_name: name, servings: 2 });

describe('the planned menu given to the model (angles morts 2026-12-08)', () => {
  test('reads the weeks of the next seven days and keeps those days, in order', async () => {
    const weeks: Record<string, UpcomingWeek> = {
      '2026-12-10': { entries: [
        entry('a', '2026-12-07', 0, 'dinner', 'Passé'), // Monday: already gone
        entry('c', '2026-12-07', 3, 'dinner', 'Gratin de courgettes'),
        entry('b', '2026-12-07', 3, 'lunch', 'Dahl de lentilles'),
      ] },
      '2026-12-16': { entries: [
        entry('d', '2026-12-14', 2, 'dinner', 'Poulet rôti'), // Wednesday 16: the seventh day
        entry('e', '2026-12-14', 3, 'dinner', 'Trop tard'), // Thursday 17: out of range
      ] },
    };
    const readWeek = jest.fn(async (date: string) => weeks[date] ?? null);

    const meals = await readUpcomingMenu(readWeek, TODAY);

    expect(readWeek.mock.calls.map(call => call[0])).toEqual(['2026-12-10', '2026-12-16']);
    expect(meals.map(meal => [meal.date, meal.meal_type, meal.recipe_name])).toEqual([
      ['2026-12-10', 'lunch', 'Dahl de lentilles'], ['2026-12-10', 'dinner', 'Gratin de courgettes'], ['2026-12-16', 'dinner', 'Poulet rôti'],
    ]);
  });

  test('a week read twice gives each meal once; its own date wins over the day number', async () => {
    const week = { entries: [{ ...entry('a', '2026-12-07', 0, 'dinner', 'Curry'), date: '2026-12-11' }] };
    expect(await readUpcomingMenu(async () => week, TODAY)).toEqual([
      { entry_id: 'a', date: '2026-12-11', meal_type: 'dinner', recipe_name: 'Curry', servings: 2 },
    ]);
  });

  test('the block names each meal by its moment, with the id needed to move it', () => {
    const text = upcomingMenuContext([{ entry_id: 'e1', date: '2026-12-10', meal_type: 'dinner', recipe_name: 'Gratin de courgettes', servings: 2 }], TODAY);
    expect(text).toContain('- ce soir (2026-12-10, dinner) : Gratin de courgettes, 2 pers. [entry_id e1]');
    expect(text).toContain('move_meal_plan_entry');
    expect(upcomingMenuContext([], TODAY)).toContain('- aucun repas prévu');
  });
});
