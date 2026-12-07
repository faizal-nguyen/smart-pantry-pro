import { difficultyBand, extractRecipeFacets, mealGroupOf, recipeDietStatus, recipeMealGroup } from '@smart/shared';

const names = (...values: string[]) => values.map(name => ({ name }));

describe('meal groups of the library (V11-03 E2)', () => {
  it('groups lunch, dinner, « plat » and « main » as one main meal, like the engine', () => {
    for (const value of ['dinner', 'lunch', 'main', 'plat', 'Dîner', 'Déjeuner', ' PLAT ']) expect(mealGroupOf(value)).toBe('main');
  });

  it('keeps breakfasts and small dishes apart', () => {
    for (const value of ['breakfast', 'petit-dejeuner', 'Petit-déjeuner', 'brunch']) expect(mealGroupOf(value)).toBe('breakfast');
    for (const value of ['dessert', 'Entrée', 'sauce', 'snack', 'apero', 'side dish', 'Boisson']) expect(mealGroupOf(value)).toBe('snack');
    for (const value of [null, undefined, '', 'plat principal', 'Végétarien']) expect(mealGroupOf(value)).toBeUndefined();
  });

  it('falls back on the first meal tag when the type is missing or unknown, as the daily pick does', () => {
    expect(recipeMealGroup('dinner', ['Dessert'])).toBe('main');
    expect(recipeMealGroup(null, ['Végétarien', 'Dessert', 'Dîner'])).toBe('snack');
    expect(recipeMealGroup('inconnu', ['dîner'])).toBe('main');
    expect(recipeMealGroup(null, ['Rapide'])).toBeNull();
    expect(recipeMealGroup(undefined, [])).toBeNull();
  });
});

describe('difficulty bands (E0 grouping)', () => {
  it('reads 1–2 as easy, 3 as medium and 4–5 as hard', () => {
    expect([1, 2, 3, 4, 5].map(difficultyBand)).toEqual(['easy', 'easy', 'medium', 'hard', 'hard']);
  });

  it('leaves a missing or invalid difficulty unknown', () => {
    for (const value of [null, undefined, 0, 6, 2.5, Number.NaN]) expect(difficultyBand(value)).toBeNull();
  });
});

describe('diet of a library recipe (decision of 7 December 2026)', () => {
  it('hides a vegetarian recipe only when an ingredient names meat, poultry, fish or seafood', () => {
    for (const meat of ['Blanc de poulet', 'Filet de poisson', 'Lardons fumés', 'Fond de veau', 'Jambon blanc', 'Crevettes', 'Bœuf haché', 'Gélatine']) {
      expect([meat, recipeDietStatus(names('Oignon rouge', meat), 'vegetarien')]).toEqual([meat, 'incompatible']);
    }
    expect(recipeDietStatus(names('Oignon rouge', 'Poivre', 'Crème fraîche', 'Œufs', 'Tofu'), 'vegetarien')).toBe('compatible');
  });

  it('adds eggs, dairy and honey for a vegan recipe, but not plant milks and butters', () => {
    for (const animal of ['Crème fraîche', 'Œufs', 'Miel', 'Beurre doux', 'Parmesan râpé', 'Lait entier']) {
      expect([animal, recipeDietStatus(names('Courgette', animal), 'vegan')]).toEqual([animal, 'incompatible']);
    }
    expect(recipeDietStatus(names('Lait de coco', 'Lait d’amande', "Lait d'avoine", 'Beurre de cacahuète', 'Crème de coco', 'Courgette'), 'vegan')).toBe('compatible');
  });

  it('never calls a recipe without ingredients vegetarian or vegan: it stays to check', () => {
    expect(recipeDietStatus([], 'vegetarien')).toBe('verify');
    expect(recipeDietStatus(names('  ', ''), 'vegan')).toBe('verify');
  });

  it('matches whole words only', () => {
    expect(recipeDietStatus(names('Oignons nouveaux', 'Barbe de capucin'), 'vegetarien')).toBe('compatible');
  });

  it('reads hyphenated names and the meat, fish and seafood of everyday French recipes', () => {
    for (const meat of ['Noix de Saint-Jacques', 'Saint‑Jacques', 'Mélange de fruits de mer', 'Coquillages', 'Poule au pot', 'Pintade', 'Cailles', 'Coq',
      'Cuisse d’oie', 'Pigeon', 'Faisan', 'Chapon', 'Gésiers confits', 'Poitrine fumée', 'Mortadelle', 'Salami', 'Charcuterie', 'Cuisses de grenouille',
      'Anguille', 'Turbot', 'Merlan', 'Flétan', 'Espadon', 'Brochet', 'Faux-filet', 'Sauce Worcestershire', 'Nuoc-mâm']) {
      expect([meat, recipeDietStatus(names('Oignon rouge', meat), 'vegetarien')]).toEqual([meat, 'incompatible']);
    }
  });

  it('keeps plant substitutes for meat in a vegetarian or vegan recipe', () => {
    for (const plant of ['Steak de soja', 'Saucisse végétale', 'Steak végétal', 'Lardons végétaux', 'Jambon végétal', 'Haché végétal']) {
      for (const diet of ['vegetarien', 'vegan'] as const) {
        expect([plant, diet, recipeDietStatus(names('Oignon rouge', plant), diet)]).toEqual([plant, diet, 'compatible']);
      }
    }
  });

  it('hides the cheeses and dairy of everyday French recipes for a vegan diet only', () => {
    for (const animal of ['Emmenthal râpé', 'Parmigiano', 'Pecorino', 'Gouda', 'Mimolette', 'Reblochon', 'Chantilly', 'Faisselle', 'Petit-suisse',
      'Cantal', 'Raclette', 'Munster', 'Maroilles', 'Beaufort', 'Tomme de Savoie', 'Gorgonzola']) {
      expect([animal, recipeDietStatus(names('Courgette', animal), 'vegan')]).toEqual([animal, 'incompatible']);
      expect([animal, recipeDietStatus(names('Courgette', animal), 'vegetarien')]).toEqual([animal, 'compatible']);
    }
    expect(recipeDietStatus(names('Crème d’amande', 'Beurre de karité', 'Beurre de coco', 'Crème de marrons', 'Crème de cajou', 'Courgette'), 'vegan')).toBe('compatible');
  });
});

describe('protein families read by the library', () => {
  const families = (...values: string[]) => extractRecipeFacets(names(...values)).protein_families;

  it('reads « Bœuf » with its ligature', () => {
    expect(families('Bœuf bourguignon', 'Carottes')).toEqual(['boeuf']);
    expect(families('Jaune d’œuf')).toEqual(['oeuf']);
  });

  it('reads poultry, fish, seafood and beef cuts beyond the first words, hyphenated names included', () => {
    const expected: [string, string][] = [
      ['Poule au pot', 'poulet'], ['Pintade', 'poulet'], ['Magret', 'poulet'], ['Cuisse d’oie', 'poulet'], ['Gésiers', 'poulet'],
      ['Filet de poisson', 'poisson'], ['Morue dessalée', 'poisson'], ['Anchois', 'poisson'], ['Turbot', 'poisson'], ['Daurade', 'poisson'],
      ['Noix de Saint-Jacques', 'fruits_de_mer'], ['Mélange de fruits de mer', 'fruits_de_mer'], ['Poulpe', 'fruits_de_mer'], ['Écrevisses', 'fruits_de_mer'],
      ['Faux-filet', 'boeuf'], ['Paleron', 'boeuf'], ['Onglet', 'boeuf'],
    ];
    for (const [name, family] of expected) expect([name, families(name)]).toEqual([name, [family]]);
  });

  it('does not read a homograph as meat', () => {
    expect(families('Œuf à la coque')).toEqual(['oeuf']);
    expect(families('Oignons', 'Foie gras')).toEqual([]);
  });
});

describe('meal groups of a user tag', () => {
  it('ignores tags named after object properties', () => {
    for (const tag of ['constructor', 'toString', '__proto__', 'hasOwnProperty']) expect([tag, mealGroupOf(tag)]).toEqual([tag, undefined]);
    expect(recipeMealGroup(null, ['valueOf', 'Dîner'])).toBe('main');
  });
});
