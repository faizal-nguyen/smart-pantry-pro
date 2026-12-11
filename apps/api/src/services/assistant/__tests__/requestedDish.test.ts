import { markRequestedDishes, namesRequestedDish, requestDishWords } from '../requestedDish';

const RAMEN = 'Pour jeudi soir, j’ai envie de ramen';

describe('a library recipe the request names (bench 2026-12-11, plat.05)', () => {
  test('the words of a request that may name a dish leave out days, moments and intents', () => {
    expect(requestDishWords(RAMEN)).toEqual(['ramen']);
    expect(requestDishWords('Qu’est-ce que je peux manger ce soir ? Où j’ai l’intégralité des ingrédients')).toEqual([]);
    expect(requestDishWords('Mets le dahl au menu samedi, on sera six')).toEqual(['dahl']);
  });

  test('a recipe name carries a word of the request, typos allowed', () => {
    expect(namesRequestedDish('Chicken Katsu Ramen', ['ramen'])).toBe(true);
    expect(namesRequestedDish('Lamb Biryani', ['byriani'])).toBe(true);
    expect(namesRequestedDish('Saumon laqué au soja et riz', ['ramen'])).toBe(false);
    expect(namesRequestedDish('Chicken Katsu Ramen', [])).toBe(false);
  });

  test('searched by cuisine, the ramen is marked and listed first, the other lists unchanged', () => {
    const result = { cookable_now: [], almost_cookable: [{ name: 'Saumon laqué au soja et riz' }],
      recent_suggestions: [{ name: 'Bibimbap' }, { name: 'Chicken Katsu Ramen' }], pipeline_version: 3 };

    const marked = markRequestedDishes(result, RAMEN) as typeof result;

    expect(marked.recent_suggestions).toEqual([{ name: 'Chicken Katsu Ramen', requested_dish: true }, { name: 'Bibimbap' }]);
    expect(marked.almost_cookable).toEqual([{ name: 'Saumon laqué au soja et riz' }]);
    expect(marked.pipeline_version).toBe(3);
    expect(result.recent_suggestions[1]).toEqual({ name: 'Chicken Katsu Ramen' });
  });

  test('a result nothing in the request names is returned as it was', () => {
    const result = { cookable_now: [{ name: 'Rasam' }], almost_cookable: [] };
    expect(markRequestedDishes(result, 'Qu’est-ce que je peux manger ce soir ?')).toBe(result);
    expect(markRequestedDishes(result, RAMEN)).toBe(result);
    expect(markRequestedDishes(null, RAMEN)).toBeNull();
  });
});
