import { askedDishKind, onlyDishKind } from '../dishKind';

const view = (id: string, name: string, tags: string[] = []) => ({ id, name, tags });

describe('a kind of dish the person names (blind spots 2026-12-08, semaine.03)', () => {
  test.each([
    ['Je voudrais faire un gâteau cette semaine, tu as une recette ?', 'gâteau'],
    ['Une idée de GATEAUX pour dimanche ?', 'gâteau'],
    ['Une tarte pour ce soir', 'tarte'],
    ['Je ferais bien des cookies', 'biscuits'],
    ['On mange des crêpes ?', 'crêpes'],
    ['Un cake salé pour le pique-nique', 'cake'],
  ])('« %s » asks for a %s', (text, label) => {
    expect(askedDishKind(text)?.label).toBe(label);
  });

  test.each([
    'Pour jeudi soir, j’ai envie de ramen',
    'Un dessert sans rien acheter',
    'Qu’est-ce que je fais avec de la farine ?',
    'Un cheesecake ?',
  ])('« %s » names no kind of dish', text => {
    expect(askedDishKind(text)).toBeNull();
  });

  test('a mousse is not a cake; a fondant, a brownie or a recipe tagged « gâteau » is', () => {
    const cake = askedDishKind('un gâteau')!;
    const result = onlyDishKind({
      cookable_now: [view('m', 'Mousse au chocolat'), view('f', 'Fondant au chocolat')],
      almost_cookable: [view('b', 'Brownies aux noix'), view('y', 'Le préféré des enfants', ['gâteau', 'yaourt'])],
      recent_suggestions: [view('c', 'Crème brûlée')],
      verify_suggestions: [view('t', 'Tiramisu')],
      excluded_suggestions: [view('x', 'Gâteau aux noix')],
      total_user_recipes: 7,
    }, cake);
    expect(result.cookable_now.map(r => r.id)).toEqual(['f']);
    expect(result.almost_cookable.map(r => r.id)).toEqual(['b', 'y']);
    expect(result.recent_suggestions).toEqual([]);
    expect(result.verify_suggestions).toEqual([]);
    expect(result.excluded_suggestions!.map(r => r.id)).toEqual(['x']);
    expect(result.total_user_recipes).toBe(7);
    expect(result.dish_type).toBe('gâteau');
  });
});
