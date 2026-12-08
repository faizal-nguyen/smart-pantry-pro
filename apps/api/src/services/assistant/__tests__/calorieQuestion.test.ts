import { calorieRecipeToRead } from '../calorieQuestion';

const DAHL = { id: '22222222-0000-4000-8000-000000000001', name: 'Dahl de lentilles corail' };
const CURRY = { id: '22222222-0000-4000-8000-000000000002', name: 'Curry de pois chiches au lait de coco' };
const found = (...recipes: unknown[]) => [{ tool: 'search_recipes', result: { recipes } }];

describe('a calorie question about a found recipe reads that recipe (angles morts 2026-12-08, contrainte.03)', () => {
  test('the one recipe the question names is read', () => {
    expect(calorieRecipeToRead('Combien de calories dans une part de dahl ?', found(DAHL, CURRY)))
      .toEqual({ recipe_id: DAHL.id, source: 'recipes' });
    expect(calorieRecipeToRead('Ça fait combien de kcal, mon curry ?', [{ tool: 'read_recent_recipes', result: { recipes: [DAHL, { ...CURRY, source: 'user_recipes' }] } }]))
      .toEqual({ recipe_id: CURRY.id, source: 'user_recipes' });
  });

  test.each([
    ['not a calorie question', 'Comment je fais mon dahl ?', found(DAHL)],
    ['no found recipe is named', 'Combien de calories dans une part de lasagnes ?', found(DAHL, CURRY)],
    ['two recipes answer', 'Combien de calories dans mon plat au lait de coco ?', found({ ...DAHL, name: 'Dahl au lait de coco' }, CURRY)],
    ['the recipe was already read', 'Combien de calories dans une part de dahl ?', [...found(DAHL), { tool: 'read_recipe', result: {} }]],
  ])('nothing is read when %s', (_, transcript, executed) => {
    expect(calorieRecipeToRead(transcript, executed)).toBeNull();
  });
});
