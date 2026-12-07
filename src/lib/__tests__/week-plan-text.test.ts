/** PRP V11-07 — reading a week plan written by the chef: slot headings and the recipe of an idea. */
import { parseIdeaBlock, parseIdeaIngredient, planHeadings, planWeekdayOf } from '@smart/shared';

// A block as the planning role wrote it (docs/audits/2026-12-07-assistant-voix/e1b-final-1.json, fictitious household).
const IDEA = [
  '**Mercredi soir — Nouilles thaïes aux gambas et au tamarin (idée hors bibliothèque)**',
  '',
  'Tes Rice Stick Noodles Erawan et tes gambas font le cœur du repas, avec une sauce acidulée sans cacahuètes.',
  '',
  '**2 personnes · 30 min**  ',
  '200 g de Rice Stick Noodles Erawan, 300 g de gambas crues décortiquées, 2 œufs, 200 g de poivrons surgelés, 1 gousse d’ail, 1 citron vert, le reste de coriandre, 1 c. à soupe de pâte de tamarin, 1 c. à soupe de sauce poisson, 2 c. à café de sucre, 1 c. à soupe d’huile.',
  '',
  '1. Prépare les nouilles selon le paquet ; égoutte-les encore fermes.',
  '2. Mélange tamarin, sauce poisson, sucre et 3 c. à soupe d’eau.',
  '3. Fais sauter les poivrons dans l’huile 6 à 8 min. Ajoute l’ail et les gambas ; cuis jusqu’à ce que leur chair soit opaque à cœur.',
  '4. Pousse sur le côté, brouille les œufs dans la poêle, puis ajoute nouilles et sauce. Mélange 2 min et termine avec citron vert et coriandre.',
].join('\n');

const PLAN = [
  '**Mercredi midi — Palak paneer**',
  'Pour finir le paneer.',
  '',
  IDEA,
  '',
  '### Jeudi soir : Merlu à la tomate et au cumin',
  'Le merlu décongèle la veille.',
  '',
  '### Courses',
  '- Panko',
].join('\n');

describe('planHeadings', () => {
  test('finds each slot, tells library dishes from ideas, and ends a block at the next heading or section', () => {
    const headings = planHeadings(PLAN);

    expect(headings.map(({ weekday, meal_type, dish, is_idea }) => ({ weekday, meal_type, dish, is_idea }))).toEqual([
      { weekday: 'mercredi', meal_type: 'lunch', dish: 'Palak paneer', is_idea: false },
      { weekday: 'mercredi', meal_type: 'dinner', dish: 'Nouilles thaïes aux gambas et au tamarin', is_idea: true },
      { weekday: 'jeudi', meal_type: 'dinner', dish: 'Merlu à la tomate et au cumin', is_idea: false },
    ]);
    expect(PLAN.slice(headings[1].start, headings[1].end).trim()).toBe(IDEA);
    expect(PLAN.slice(headings[2].start, headings[2].end)).not.toContain('Courses');
  });

  test('reads « déjeuner » and « dîner », and ignores ordinary bold lines', () => {
    expect(planHeadings('**Vendredi déjeuner — Salade**\n**Samedi dîner – Curry (idée hors bibliothèque)**\n**Bon appétit**')
      .map(({ weekday, meal_type, is_idea }) => [weekday, meal_type, is_idea]))
      .toEqual([['vendredi', 'lunch', false], ['samedi', 'dinner', true]]);
  });

  test('a plain answer has no slot', () => {
    expect(planHeadings('Va pour le dahl : tu as tout.')).toEqual([]);
  });
});

describe('parseIdeaBlock', () => {
  test('reads title, servings, duration, ingredients with amounts, and steps', () => {
    const idea = parseIdeaBlock(IDEA);

    expect(idea.title).toBe('Nouilles thaïes aux gambas et au tamarin');
    expect(idea).toMatchObject({ servings: 2, minutes: 30 });
    expect(idea.ingredients).toHaveLength(11);
    expect(idea.ingredients.slice(0, 3)).toEqual([
      { name: 'Rice Stick Noodles Erawan', quantity: 200, unit: 'g' },
      { name: 'gambas crues décortiquées', quantity: 300, unit: 'g' },
      { name: 'œufs', quantity: 2, unit: null },
    ]);
    expect(idea.ingredients).toContainEqual({ name: 'ail', quantity: 1, unit: 'gousse' });
    expect(idea.ingredients).toContainEqual({ name: 'le reste de coriandre', quantity: null, unit: null });
    expect(idea.ingredients[idea.ingredients.length - 1]).toEqual({ name: 'huile', quantity: 1, unit: 'c. à soupe' });
    expect(idea.steps).toHaveLength(4);
    expect(idea.steps[0]).toBe('Prépare les nouilles selon le paquet ; égoutte-les encore fermes.');
  });

  test('a listed block without a servings line keeps its list and leaves servings and time empty', () => {
    const idea = parseIdeaBlock('**Jeudi soir — Curry de pois chiches (idée hors bibliothèque)**\n- 1 boîte de pois chiches\n- 1,5 kg de courge\n1. Fais revenir.');

    expect(idea).toMatchObject({ title: 'Curry de pois chiches', servings: null, minutes: null, steps: ['Fais revenir.'] });
    expect(idea.ingredients).toEqual([{ name: 'pois chiches', quantity: 1, unit: 'boîte' }, { name: 'courge', quantity: 1.5, unit: 'kg' }]);
  });

  test('a duration in hours counts in minutes', () => {
    expect(parseIdeaBlock('**Samedi soir — Daube (idée hors bibliothèque)**\n**Pour 6 · 3 h 15**\n1 kg de bœuf\n1. Mijote.'))
      .toMatchObject({ servings: 6, minutes: 195 });
  });
});

describe('parseIdeaIngredient', () => {
  test.each([
    ['1/2 c. à café de sel', { name: 'sel', quantity: 0.5, unit: 'c. à café' }],
    ['une pincée de piment', { name: 'piment', quantity: 1, unit: 'pincée' }],
    ['un peu de sel', { name: 'un peu de sel', quantity: null, unit: null }],
    ['2 limes', { name: 'limes', quantity: 2, unit: null }],
    ['unique ingrédient', { name: 'unique ingrédient', quantity: null, unit: null }],
  ])('%s', (segment, expected) => {
    expect(parseIdeaIngredient(segment)).toEqual(expected);
  });
});

test('planWeekdayOf names the day of a date', () => {
  expect(planWeekdayOf('2026-12-09')).toBe('mercredi');
});
