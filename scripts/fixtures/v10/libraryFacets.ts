/**
 * V11-03 E2: fictional recipes for the library filters (`scene=library-facets`), not production seeds.
 * Meal types (one « plat »), difficulties, proteins and diets vary. One recipe has no ingredients, no meal type,
 * no difficulty and a zero total time, so that the hidden-recipe notice and « à vérifier » have something to show;
 * « Pain maison » of the default rows has no meal type either.
 */
export const libraryFacetsScene = new URLSearchParams(location.search).get('scene') === 'library-facets';

type Rows = Record<string, Record<string, unknown>[]>;
const id = (n: number) => `62000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const day = (n: number) => `2026-11-${String(10 + n).padStart(2, '0')}T10:00:00Z`;

export function seedLibraryFacetsScene(data: Rows, owner: string) {
  if (!libraryFacetsScene) return;
  const recipe = (n: number, name: string, meal_type: string | null, difficulty: number | null, prep: number, cook: number, ingredients: string[]) => {
    data.recipes.push({ id: id(n), user_id: owner, name, instructions: 'Préparer les ingrédients.\nCuire.', servings: 2, prep_time: prep, cook_time: cook,
      meal_type, difficulty, tags: [], is_public: false, created_at: day(n), updated_at: day(n) });
    ingredients.forEach((ingredient, index) => data.recipe_ingredients.push({ id: id(100 + n * 10 + index), recipe_id: id(n), ingredient_name: ingredient,
      quantity: 1, unit: 'pièce', inventory_product_id: null, is_essential: true, order_index: index }));
  };
  recipe(1, 'Poulet rôti aux herbes', 'dinner', 2, 15, 60, ['Blanc de poulet', 'Thym', 'Ail']);
  recipe(2, 'Saumon en papillote', 'plat', 3, 10, 20, ['Saumon', 'Citron', 'Courgette']);
  recipe(3, 'Omelette aux fines herbes', 'breakfast', 1, 5, 5, ['Œufs', 'Beurre', 'Ciboulette']);
  recipe(4, 'Curry de légumes au lait de coco', 'dinner', 2, 15, 25, ['Lait de coco', 'Pois chiches', 'Courgette']);
  recipe(5, 'Mousse au chocolat', 'dessert', 4, 20, 0, ['Chocolat noir', 'Crème fraîche', 'Œufs']);
  recipe(6, 'Tofu sauté au brocoli', 'lunch', 2, 10, 10, ['Tofu', 'Brocoli', 'Sauce soja']);
  recipe(7, 'Salade du marché', null, null, 0, 0, []);
  data.recipes_catalog.push({ id: id(90), title: 'Gratin dauphinois', prep_time: 20, cook_time: 60, servings: 4, difficulty: 3,
    instructions: 'Trancher les pommes de terre.\nCuire au four.', ingredients_json: [{ name: 'Pommes de terre' }, { name: 'Crème' }, { name: 'Lait' }],
    tags: ['Dîner', 'Française'], created_at: day(0), updated_at: day(0) });
}
