import { asksBeyondLibrary, libraryMatchNames, withoutOffLibraryIdeas } from '../offLibraryIdeas';

// The reply of the exploratory bench, explore-v2-cible-1, auto.01 (2026-12-08).
const RAMEN_WITH_IDEAS = 'Pour jeudi soir, **Chicken Katsu Ramen** est le meilleur choix : il se prépare en 30 minutes et la recette est pour deux. '
  + 'Il te manque les nouilles ramen, le panko, 1 L de bouillon de volaille et 2 oignons nouveaux.\n\nIdées chef hors bibliothèque\n\n'
  + '**Ramen au poulet et aux légumes**  \nFais mijoter du bouillon avec du gingembre et de la sauce soja, puis ajoute des légumes émincés.\n\n'
  + '**Ramen aux œufs et aux champignons**  \nFais cuire les champignons dans un bouillon. Je n’ai pas vérifié ces ingrédients dans ton frigo.';
const RAMEN = ['Chicken Katsu Ramen'];

describe('a dish the library answers gets that recipe, not a list of ideas (angles morts 2026-12-08, auto.01)', () => {
  test('the ideas after the library recipe are dropped', () => {
    expect(withoutOffLibraryIdeas(RAMEN_WITH_IDEAS, RAMEN)).toBe(
      'Pour jeudi soir, **Chicken Katsu Ramen** est le meilleur choix : il se prépare en 30 minutes et la recette est pour deux. '
      + 'Il te manque les nouilles ramen, le panko, 1 L de bouillon de volaille et 2 oignons nouveaux.');
  });

  test('the final question stays, and « Le plus du chef » unless it is about a dropped idea', () => {
    const tail = '\n\n**Le plus du chef :** une panure bien sèche reste croustillante dans le bouillon.\n\nJe le mets au menu de jeudi soir ?';
    expect(withoutOffLibraryIdeas(RAMEN_WITH_IDEAS + tail, RAMEN)).toMatch(/nouveaux\.\n\n\*\*Le plus du chef :\*\* une panure[^\n]+\n\nJe le mets au menu de jeudi soir \?$/);
    const aboutIdea = '\n\n**Le plus du chef :** dans le ramen aux œufs et aux champignons, l’œuf mollet se cuit 6 minutes.';
    expect(withoutOffLibraryIdeas(RAMEN_WITH_IDEAS + aboutIdea, RAMEN)).not.toContain('Le plus du chef');
  });

  test('a reply that does not name the library recipe keeps its ideas: they are its only proposal', () => {
    const onlyIdeas = 'Pour un ramen maison, voici mes idées.\n\nIdées chef hors bibliothèque\n\n**Ramen au miso**\nBouillon, miso, nouilles.';
    expect(withoutOffLibraryIdeas(onlyIdeas, RAMEN)).toBe(onlyIdeas);
    expect(withoutOffLibraryIdeas('**Chicken Katsu Ramen**, sans autre idée.', RAMEN)).toBe('**Chicken Katsu Ramen**, sans autre idée.');
  });

  test.each([
    ['Des idées de ramen ?', true],
    ['Plusieurs recettes de ramen', true],
    ['Tu as un lien pour un ramen ?', true],
    ['Pour jeudi soir, j’ai envie de ramen', false],
    ['Une idée pour ce soir ?', false],
  ])('« %s » asks beyond the library: %s', (transcript, expected) => {
    expect(asksBeyondLibrary(transcript)).toBe(expected);
  });

  test('the library matches are the recipes of the three buckets shown as cards', () => {
    expect(libraryMatchNames({ cookable_now: [{ name: 'Dahl' }], almost_cookable: [], recent_suggestions: [{ name: 'Chicken Katsu Ramen' }],
      verify_suggestions: [{ name: 'À vérifier' }] })).toEqual(['Dahl', 'Chicken Katsu Ramen']);
    expect(libraryMatchNames({ recipes: [] })).toEqual([]);
    expect(libraryMatchNames(null)).toEqual([]);
  });
});
