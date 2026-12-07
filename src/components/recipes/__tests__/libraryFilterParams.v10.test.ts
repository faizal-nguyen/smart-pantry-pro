import { LIBRARY_RESET_KEYS, activeFilterCount, libraryQueryFromParams, patchLibraryParams, readLibraryFilterDraft, writeLibraryFilterDraft } from '../libraryFilterParams';
import { libraryFilterChips } from '../libraryFilterLabels';

const url = (search: string) => new URLSearchParams(search);

describe('library filters in the URL (V11-03 E2)', () => {
  test('reads every filter of the URL into the library query', () => {
    const params = url('search=poulet&filter=favorites&cuisine=Japonaise&ingredient=flour&ingredient_name=Farine&time=30&meal=main&difficulty=easy&diet=vegan&protein=tofu&unknown=show');
    expect(libraryQueryFromParams(params, 'poulet')).toEqual({
      origin: 'favorites', q: 'poulet', cuisine: 'japonaise', ingredient: { product_id: 'flour', name: 'Farine' },
      max_minutes: 30, meal: 'main', difficulty: 'easy', diet: 'vegan', protein: 'tofu', include_unknown: true,
    });
    expect(readLibraryFilterDraft(params)).toEqual({ time: 30, meal: 'main', difficulty: 'easy', diet: 'vegan', protein: 'tofu', cuisine: 'japonaise' });
  });

  test('ignores unknown values: no query field, no chip, no count', () => {
    const params = url('time=45&meal=lunch&difficulty=3&diet=vegetarian&protein=mixte&unknown=yes&filter=all&cuisine=');
    expect(libraryQueryFromParams(params, '')).toEqual({ origin: 'all' });
    expect(readLibraryFilterDraft(params)).toEqual({});
    expect(activeFilterCount(params)).toBe(0);
    expect(libraryFilterChips(params, [])).toEqual([]);
  });

  test('includes the incomplete recipes only with a filter they can be hidden by', () => {
    expect(libraryQueryFromParams(url('unknown=show&diet=vegan'), '')).toEqual({ origin: 'all', diet: 'vegan' });
    expect(libraryQueryFromParams(url('unknown=show&meal=snack'), '')).toEqual({ origin: 'all', meal: 'snack', include_unknown: true });
    expect(libraryFilterChips(url('unknown=show&diet=vegan'), []).map(chip => chip.key)).toEqual(['diet']);
  });

  test('writes a draft without empty values, keeping the search, the origin and the ingredient', () => {
    const next = writeLibraryFilterDraft(url('search=riz&filter=personal&ingredient=flour&ingredient_name=Farine&cuisine=japonaise&time=15'), { meal: 'main', diet: 'vegetarien' });
    expect(next.toString()).toBe('search=riz&filter=personal&ingredient=flour&ingredient_name=Farine&meal=main&diet=vegetarien');
  });

  test('removes empty values and the default origin, and « unknown » once no filter can hide a recipe', () => {
    expect(patchLibraryParams(url('cuisine=japonaise&filter=personal'), { cuisine: '', filter: 'all' }).toString()).toBe('');
    expect(patchLibraryParams(url('time=30&unknown=show&diet=vegan'), { time: null }).toString()).toBe('diet=vegan');
    expect(patchLibraryParams(url('time=30&meal=main&unknown=show'), { time: null }).toString()).toBe('meal=main&unknown=show');
    expect(patchLibraryParams(url('time=30'), { unknown: 'show' }).toString()).toBe('time=30&unknown=show');
  });

  test('« Tout retirer » keeps the search, the origin and the tab', () => {
    const all = url('tab=library&search=riz&filter=favorites&cuisine=japonaise&ingredient=flour&ingredient_name=Farine&time=30&meal=main&difficulty=hard&diet=vegan&protein=boeuf&unknown=show');
    const cleared = patchLibraryParams(all, Object.fromEntries(LIBRARY_RESET_KEYS.map(key => [key, null])));
    expect(cleared.toString()).toBe('tab=library&search=riz&filter=favorites');
  });

  test('counts the filters the sheet sets', () => {
    expect(activeFilterCount(url('cuisine=japonaise&time=30&diet=vegan&ingredient=flour&unknown=show&search=riz'))).toBe(3);
  });

  test('names each active filter in a chip, with the keys removing it clears', () => {
    const params = url('time=60&meal=snack&difficulty=medium&diet=vegetarien&protein=fruits_de_mer&cuisine=japonaise&ingredient=flour&ingredient_name=Farine&unknown=show');
    expect(libraryFilterChips(params, [{ key: 'japonaise', label: 'Japonaise' }])).toEqual([
      { key: 'time', label: 'Jusqu’à 1 h', remove: ['time'] },
      { key: 'meal', label: 'Entrée, dessert, en-cas', remove: ['meal'] },
      { key: 'difficulty', label: 'Difficulté moyenne', remove: ['difficulty'] },
      { key: 'diet', label: 'Végétarien', remove: ['diet'] },
      { key: 'protein', label: 'Fruits de mer', remove: ['protein'] },
      { key: 'cuisine', label: 'Japonaise', remove: ['cuisine'] },
      { key: 'ingredient', label: 'Ingrédient : Farine', remove: ['ingredient', 'ingredient_name'] },
      { key: 'unknown', label: 'Recettes incomplètes incluses', remove: ['unknown'] },
    ]);
    expect(libraryFilterChips(url('ingredient=flour&cuisine=coreenne'), []).map(chip => chip.label)).toEqual(['Coréenne', 'Ingrédient : produit sélectionné']);
  });
});
