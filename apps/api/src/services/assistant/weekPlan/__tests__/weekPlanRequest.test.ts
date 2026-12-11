import { namedMealSlot, parisDay, parseWeekPlanRequest, weekStartOf } from '../weekPlanRequest';

// Monday 7 December 2026.
const MONDAY = '2026-12-07';

describe('parseWeekPlanRequest', () => {
  test('reads each named day with its meals, in the coming days', () => {
    const request = parseWeekPlanRequest(
      'Avec la connaissance de mon stock, quelles recettes je peux faire cette semaine ? Il me faut quelque chose pour mercredi midi et soir, jeudi soir, vendredi soir et samedi soir.', MONDAY);

    expect(request?.slots).toEqual([
      { date: '2026-12-09', meal_type: 'lunch' }, { date: '2026-12-09', meal_type: 'dinner' },
      { date: '2026-12-10', meal_type: 'dinner' }, { date: '2026-12-11', meal_type: 'dinner' }, { date: '2026-12-12', meal_type: 'dinner' },
    ]);
  });

  test('a day named without a meal is a dinner, and today counts', () => {
    const request = parseWeekPlanRequest('Propose-moi des repas pour lundi, mardi midi et jeudi', MONDAY);

    expect(request?.slots).toEqual([
      { date: '2026-12-07', meal_type: 'dinner' }, { date: '2026-12-08', meal_type: 'lunch' }, { date: '2026-12-10', meal_type: 'dinner' },
    ]);
  });

  test('a day already passed this week is the one of next week', () => {
    const request = parseWeekPlanRequest('Fais-moi un menu pour lundi soir, mardi soir et mercredi soir', '2026-12-10');

    expect(request?.slots.map(slot => slot.date)).toEqual(['2026-12-14', '2026-12-15', '2026-12-16']);
  });

  test('« menu de la semaine » without a day is the dinners left until Sunday', () => {
    const request = parseWeekPlanRequest('Fais-moi le menu de la semaine', '2026-12-10');

    expect(request?.slots).toEqual(['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13'].map(date => ({ date, meal_type: 'dinner' })));
  });

  test('on a Sunday, the week asked for is the next one', () => {
    const request = parseWeekPlanRequest('Planifie ma semaine', '2026-12-13');

    expect(request?.slots).toHaveLength(7);
    expect(request?.slots[0]).toEqual({ date: '2026-12-14', meal_type: 'dinner' });
  });

  test.each([
    'Que cuisiner ce soir ?',
    'Qu’est-ce qui est prévu cette semaine ?',
    'Ajoute les lasagnes au menu de mercredi soir et jeudi soir',
    'Combien de temps se garde un poulet cuit ? Je le mange mercredi ou jeudi.',
    'J’ai cuisiné le dahl lundi et mardi',
  ])('is not a week plan: %s', text => {
    expect(parseWeekPlanRequest(text, MONDAY)).toBeNull();
  });
});

describe('dates', () => {
  test('the day is the one in Paris', () => {
    expect(parisDay(new Date('2026-12-07T23:30:00Z'))).toBe('2026-12-08');
  });

  test('a week starts on its Monday', () => {
    expect(weekStartOf('2026-12-13')).toBe('2026-12-07');
    expect(weekStartOf('2026-12-14')).toBe('2026-12-14');
  });
});

describe('requests that are not this week\'s dinners (blind spots 2026-12-08)', () => {
  test('one dish or a course for the week is a recipe, not a plan', () => {
    expect(parseWeekPlanRequest('Je voudrais faire un gâteau cette semaine, tu as une recette ?', '2026-12-08')).toBeNull();
    expect(parseWeekPlanRequest('Des idées de desserts pour la semaine ?', '2026-12-08')).toBeNull();
  });

  test('« la semaine prochaine » is the seven dinners from next Monday', () => {
    const request = parseWeekPlanRequest('Fais-moi un menu pour la semaine prochaine', '2026-12-08');
    expect(request?.slots.map(slot => slot.date)).toEqual(['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20']);
    expect(request?.slots.every(slot => slot.meal_type === 'dinner')).toBe(true);
  });

  test('« cette semaine » still gives the dinners left', () => {
    expect(parseWeekPlanRequest('Fais-moi un menu pour la semaine', '2026-12-08')?.slots[0].date).toBe('2026-12-08');
  });
});

describe('the one meal slot a request names (bench 2026-12-11, plat.05)', () => {
  const TUESDAY = '2026-12-08';

  test.each([
    ['Pour jeudi soir, j’ai envie de ramen', '2026-12-10', 'dinner'],
    ['Pour mercredi midi, une idée de salade ?', '2026-12-09', 'lunch'],
    ['Demain soir je veux un curry', '2026-12-09', 'dinner'],
    ['Ce soir, j’ai envie de ramen', TUESDAY, 'dinner'],
    ['Ce midi, des pâtes ?', TUESDAY, 'lunch'],
    ['Aujourd’hui midi, un truc rapide', TUESDAY, 'lunch'],
    ['Mardi soir, des ramen', TUESDAY, 'dinner'],
    ['Mercredi au dîner, des lasagnes', '2026-12-09', 'dinner'],
    ['Pour le dîner de jeudi, des ramen', '2026-12-10', 'dinner'],
    ['Pour le déjeuner de demain, un dahl', '2026-12-09', 'lunch'],
  ])('« %s » is %s, %s', (text, date, meal_type) => {
    expect(namedMealSlot(text, TUESDAY)).toEqual({ date, meal_type });
  });

  test('a day passed this week is the one of next week', () => {
    expect(namedMealSlot('Lundi soir, des ramen', TUESDAY)).toEqual({ date: '2026-12-14', meal_type: 'dinner' });
  });

  test.each([
    'J’ai envie de ramen',
    'Pour jeudi, j’ai envie de ramen',
    'Demain matin, des crêpes',
    'Jeudi soir ou vendredi soir, des ramen',
    'Jeudi soir comme ce midi, des ramen',
    'Jeudi prochain au soir, des ramen',
    'Après-demain soir, des ramen',
    'Le jeudi soir, j’aime les ramen',
    'Chaque jeudi soir, des ramen',
  ])('« %s » names no single slot', text => {
    expect(namedMealSlot(text, TUESDAY)).toBeNull();
  });
});
