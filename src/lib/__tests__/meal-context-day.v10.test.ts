import { defaultMealContext, mealContextForDay } from '../mealContext';

const chosen = { minutes:'30',query:'soupe',occasion:'lunch',servings:'3',craving:'warm' };

test('the meal chosen today comes back the same day', () => {
  expect(mealContextForDay({ day:'2026-11-25',value:chosen },'2026-11-25')).toEqual(chosen);
});

test('a meal chosen another day gives way to the default one', () => {
  expect(mealContextForDay({ day:'2026-11-24',value:chosen },'2026-11-25')).toEqual(defaultMealContext);
});

test('nothing kept, or an unknown day, gives the default meal', () => {
  expect(mealContextForDay(null,'2026-11-25')).toEqual(defaultMealContext);
  expect(mealContextForDay({ day:'2026-11-25',value:chosen },null)).toEqual(defaultMealContext);
});

test('a kept value of the wrong shape is never used', () => {
  expect(mealContextForDay({ day:'2026-11-25',value:{ ...chosen,occasion:'brunch' } },'2026-11-25')).toEqual(defaultMealContext);
  expect(mealContextForDay({ day:'2026-11-25',value:{ ...chosen,minutes:'vite' } },'2026-11-25')).toEqual(defaultMealContext);
  expect(mealContextForDay({ day:'2026-11-25',value:{ ...chosen,craving:'épicé' } },'2026-11-25')).toEqual(defaultMealContext);
  expect(mealContextForDay('{"day":"2026-11-25"}','2026-11-25')).toEqual(defaultMealContext);
});
