import { keptLibraryMeals, type WeekPlanApply } from '../weekPlanApply';

const WEEK: WeekPlanApply = {
  week_start: '2026-12-07', proposal: { profile_version: 2, expires_at: '2026-12-07T10:30:00.000Z' },
  meals: [
    { date: '2026-12-09', meal_type: 'lunch', name: 'Palak paneer', recipe: { id: 'r1', source: 'user_recipes' }, servings: 2 },
    { date: '2026-12-09', meal_type: 'dinner', name: 'Chili con carne aux haricots noirs', recipe: { id: 'r2', source: 'recipes' }, servings: 2 },
    { date: '2026-12-10', meal_type: 'dinner', name: 'Merlu à la tomate et au cumin', recipe: { id: 'r3', source: 'recipes' }, servings: 2 },
  ],
};

describe('keptLibraryMeals', () => {
  test('keeps the library meals the chef wrote in their slot, not the ideas nor the swapped slots', () => {
    const message = [
      'Je te propose une semaine indienne et thaïe.',
      '**Mercredi midi — Palak paneer et riz basmati**',
      'Pour finir le paneer.',
      '**Mercredi soir — Nouilles sautées aux gambas (idée hors bibliothèque)**',
      '### Jeudi soir : Merlu à la tomate et au cumin',
    ].join('\n');

    expect(keptLibraryMeals(message, [WEEK])).toEqual([{ ...WEEK, meals: [WEEK.meals[0], WEEK.meals[2]] }]);
  });

  test('a library recipe written in another slot is not moved there', () => {
    const message = '**Jeudi soir — Palak paneer**\n**Mercredi midi — Merlu à la tomate et au cumin**';

    expect(keptLibraryMeals(message, [WEEK])).toEqual([]);
  });

  test('« déjeuner » and « dîner » name the slots too', () => {
    const message = '**Mercredi déjeuner — Palak paneer**\n**Mercredi dîner — Chili con carne aux haricots noirs**';

    expect(keptLibraryMeals(message, [WEEK])[0].meals.map(meal => meal.recipe.id)).toEqual(['r1', 'r2']);
  });
});
