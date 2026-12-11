import { LIBRARY_READS, libraryRecipesToRead } from '../libraryRecipeRead';

const id = (n: number) => `22222222-0000-4000-8000-00000000000${n}`;
const view = (n: number, extra: Record<string, unknown> = {}) => ({ id: id(n), reference: { id: id(n), source: 'recipes' }, name: `Recette ${n}`, ...extra });
const suggest = (result: Record<string, unknown>) => ({ tool: 'suggest_recipes_for_context', result });

describe('the library recipes a meal request found are read by the server (bench 2026-12-11)', () => {
  test('the first recipes, what the stock covers first, at most two', () => {
    const reads = libraryRecipesToRead([{ tool: 'read_inventory', result: {} },
      suggest({ cookable_now: [view(1)], almost_cookable: [view(2), view(3)], recent_suggestions: [view(4)] })]);
    expect(reads).toEqual([{ recipe_id: id(1), source: 'recipes' }, { recipe_id: id(2), source: 'recipes' }]);
    expect(reads).toHaveLength(LIBRARY_READS);
  });

  test('a recipe the request names is read first, whatever its list', () => {
    const reads = libraryRecipesToRead([suggest({ cookable_now: [], almost_cookable: [view(2)],
      recent_suggestions: [view(5, { requested_dish: true, reference: { id: id(5), source: 'user_recipes' } })] })]);
    expect(reads[0]).toEqual({ recipe_id: id(5), source: 'user_recipes' });
  });

  test('nothing to read once a recipe was read, without a recommendation, or without a valid reference', () => {
    expect(libraryRecipesToRead([suggest({ cookable_now: [view(1)] }), { tool: 'read_recipe', result: {} }])).toEqual([]);
    expect(libraryRecipesToRead([{ tool: 'read_inventory', result: {} }])).toEqual([]);
    expect(libraryRecipesToRead([suggest({ cookable_now: [{ name: 'Rasam' }, { id: 'rasam', name: 'Rasam' }] })])).toEqual([]);
  });

  test('the portions the model may see are read, an invalid count left out, none by default', () => {
    const found = [suggest({ cookable_now: [view(1, { servings: 2 }), view(2, { servings: 2.5 })] })];
    expect(libraryRecipesToRead(found, recipe => recipe.servings))
      .toEqual([{ recipe_id: id(1), source: 'recipes', servings: 2 }, { recipe_id: id(2), source: 'recipes' }]);
    expect(libraryRecipesToRead(found)).toEqual([{ recipe_id: id(1), source: 'recipes' }, { recipe_id: id(2), source: 'recipes' }]);
  });

  test('an unknown source falls back to the personal recipes', () => {
    expect(libraryRecipesToRead([suggest({ cookable_now: [view(1, { reference: { id: id(1), source: 'web' } })] })]))
      .toEqual([{ recipe_id: id(1), source: 'recipes' }]);
  });
});
