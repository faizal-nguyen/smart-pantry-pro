import type { EditableRecipe } from '@/services/recipeEdit';
import {
  difficultyChoice, draftFrom, emptyIngredient, fieldId, formFrom, formSignature, mealOptions, parseMinutes, parseQuantity, validate,
} from '../recipeEditModel';

// Le formulaire d'édition d'une recette : ses vérifications ont les bornes de la fonction qui enregistre.
const RECIPE: EditableRecipe = {
  id: 'r1', updatedAt: '2026-12-11T10:00:00.123456+00:00', name: 'Sauce tomate', description: '', cuisineCategory: 'Italienne',
  mealType: 'dinner', prepTime: 5, cookTime: 20, restTime: 0, servings: 4, difficulty: 2,
  steps: ['Chauffer l’huile.', 'Ajouter les tomates.'],
  ingredients: [
    { id: 'i1', name: 'Tomates concassées', quantity: 200, unit: 'g', essential: true, notes: null },
    { id: 'i2', name: 'Huile d’olive', quantity: 1.5, unit: 'c. à soupe', essential: false, notes: 'vierge' },
  ],
};

describe('les nombres tapés', () => {
  test('une quantité s’écrit avec une virgule ou un point ; vide, elle n’est pas donnée', () => {
    expect(parseQuantity('1,5')).toBe(1.5);
    expect(parseQuantity(' 200 ')).toBe(200);
    expect(parseQuantity('')).toBeNull();
    expect(parseQuantity('beaucoup')).toBeNaN();
    expect(parseQuantity('-2')).toBeNaN();
  });

  test('des minutes entières ; vide vaut 0', () => {
    expect(parseMinutes('')).toBe(0);
    expect(parseMinutes('45')).toBe(45);
    expect(parseMinutes('1,5')).toBeNaN();
  });
});

describe('le formulaire tiré de la recette', () => {
  test('les quantités s’écrivent à la française et les lignes gardent leur identifiant', () => {
    const form = formFrom(RECIPE);
    expect(form.ingredients.map(item => [item.id, item.quantity, item.essential])).toEqual([['i1', '200', true], ['i2', '1,5', false]]);
    expect(form.steps.map(step => step.text)).toEqual(RECIPE.steps);
    expect(form.prepTime).toBe('5');
  });

  test('une recette sans ingrédient ni étape offre une ligne vide de chaque', () => {
    const form = formFrom({ ...RECIPE, ingredients: [], steps: [] });
    expect(form.ingredients).toHaveLength(1);
    expect(form.steps).toHaveLength(1);
  });

  test('rien n’a changé tant que les valeurs restent les mêmes, quelles que soient les clés des lignes', () => {
    expect(formSignature(formFrom(RECIPE))).toBe(formSignature(formFrom(RECIPE)));
    const form = formFrom(RECIPE);
    expect(formSignature({ ...form, name: 'Autre' })).not.toBe(formSignature(form));
  });
});

describe('les vérifications', () => {
  test('une recette lue telle quelle peut partir', () => {
    expect(validate(formFrom(RECIPE))).toEqual({});
  });

  test('chaque erreur est rattachée au champ qui la porte', () => {
    const form = formFrom(RECIPE);
    const [first] = form.ingredients;
    const errors = validate({
      ...form, name: '  ', cookTime: '10081', prepTime: 'une heure',
      ingredients: [{ ...first, quantity: '0' }, { ...emptyIngredient(), quantity: '2' }],
    });
    expect(errors[fieldId.name]).toBe('Donne un nom à la recette.');
    expect(errors[fieldId.cookTime]).toMatch(/de 0 à 10 080/);
    expect(errors[fieldId.prepTime]).toMatch(/de 0 à 10 080/);
    expect(errors[fieldId.ingredientQuantity(first.key)]).toMatch(/plus grand que 0/);
    const second = Object.keys(errors).find(key => key.startsWith('ingredient-name-') && key !== fieldId.ingredientName(first.key));
    expect(second && errors[second]).toBe('Le nom de l’ingrédient manque.');
    // L'ordre des clés est celui de l'écran : le premier champ fautif prend le focus.
    expect(Object.keys(errors)[0]).toBe(fieldId.name);
  });

  test('une petite quantité importée (0,001) reste valable', () => {
    const form = formFrom({ ...RECIPE, ingredients: [{ id: 'i1', name: 'Safran', quantity: 0.001, unit: 'g', essential: true, notes: null }] });
    expect(validate(form)).toEqual({});
  });

  test('une valeur déjà en base plus longue que sa colonne est signalée à son champ', () => {
    const form = formFrom(RECIPE);
    const [first] = form.ingredients;
    const errors = validate({
      ...form, description: 'd'.repeat(10001), cuisineCategory: 'c'.repeat(101),
      ingredients: [{ ...first, unit: 'u'.repeat(51), notes: 'n'.repeat(2001) }],
    });
    expect(Object.keys(errors)).toEqual([
      fieldId.description, fieldId.cuisine, fieldId.ingredientUnit(first.key), fieldId.ingredientNotes(first.key),
    ]);
    expect(validate({ ...form, cuisineCategory: 'c'.repeat(100), ingredients: [{ ...first, unit: 'u'.repeat(50) }] })).toEqual({});
  });

  test('sans aucun ingrédient, l’erreur va au nom de la première ligne', () => {
    const form = formFrom({ ...RECIPE, ingredients: [] });
    expect(validate(form)).toEqual({ [fieldId.ingredientName(form.ingredients[0].key)]: 'Ajoute au moins un ingrédient.' });
  });

  test('au-delà de 100 ingrédients, l’erreur va au bouton d’ajout', () => {
    const form = formFrom(RECIPE);
    const many = Array.from({ length: 101 }, (_, index) => ({ ...emptyIngredient(), name: `Ingrédient ${index}` }));
    expect(validate({ ...form, ingredients: many })[fieldId.addIngredient]).toMatch(/100 ingrédients au plus/);
  });

  test('des étapes trop longues sont signalées sur la première', () => {
    const form = formFrom(RECIPE);
    const errors = validate({ ...form, steps: [{ key: 's1', text: 'a'.repeat(60000) }, { key: 's2', text: 'b'.repeat(60000) }] });
    expect(errors[fieldId.step('s1')]).toMatch(/trop longues/);
  });
});

describe('ce qui part à l’enregistrement', () => {
  test('les lignes vides restent de côté, les textes sont nettoyés, l’identifiant suit sa ligne', () => {
    const form = formFrom(RECIPE);
    const draft = draftFrom({
      ...form, name: '  Sauce tomate  ', restTime: '',
      ingredients: [...form.ingredients, emptyIngredient(), { ...emptyIngredient(), name: ' Basilic ', unit: ' ', notes: '' }],
      steps: [{ key: 'a', text: ' Chauffer.\nPuis remuer. ' }, { key: 'b', text: '   ' }],
    });
    expect(draft.name).toBe('Sauce tomate');
    expect(draft.restTime).toBe(0);
    expect(draft.steps).toEqual(['Chauffer. Puis remuer.']);
    expect(draft.ingredients).toEqual([
      { id: 'i1', name: 'Tomates concassées', quantity: 200, unit: 'g', essential: true, notes: null },
      { id: 'i2', name: 'Huile d’olive', quantity: 1.5, unit: 'c. à soupe', essential: false, notes: 'vierge' },
      { name: 'Basilic', quantity: null, unit: null, essential: true, notes: null },
    ]);
  });
});

describe('les choix', () => {
  test('la difficulté se range comme sur la fiche', () => {
    expect([1, 2, 3, 4, 5].map(difficultyChoice)).toEqual([2, 2, 3, 4, 4]);
  });

  test('un ancien type de repas reste proposé tel quel', () => {
    expect(mealOptions('dinner').some(option => option.label === 'Dîner')).toBe(true);
    const options = mealOptions('Brunch');
    expect(options[options.length - 1]).toEqual({ value: 'Brunch', label: 'Brunch' });
    expect(mealOptions('').length).toBe(mealOptions('dinner').length);
  });
});
