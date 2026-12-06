import { allocateCookingStock, describeCookPlan, isTraceUnit, planCookFromStock, type StockIngredient, type StockLot } from '@smart/shared';

const lot = (id: string, product_name: string, quantity: number, unit: string): StockLot =>
  ({ id, product_id: 'p-' + id, product_name, quantity, unit, stock_version: 1 });
const ingredient = (ingredient_name: string, quantity: number | null, unit: string | null): StockIngredient =>
  ({ ingredient_name, quantity, unit, is_essential: true });

// iPhone 2026-11-08: « J'ai cuisiné Lamb (Mutton) Biryani » → « La quantité disponible ne suffit plus ».
const biryani = [ingredient('Riz basmati', 300, 'g'), ingredient('Agneau', 500, 'g'), ingredient('Oignon', 2, 'pièce'),
  ingredient('Sel', null, null), ingredient('Eau', 500, 'ml')];
const stock = [lot('riz', 'Riz basmati', 100, 'g'), lot('oignon', 'Oignon', 3, 'pièce'), lot('sel', 'Sel fin', 1, 'kg')];

describe('cooking with what the stock holds', () => {
  test('takes whole ingredients, all of a short one, and leaves the rest outside the stock', () => {
    const plan = planCookFromStock(biryani, stock, 2, 2);
    expect(plan.taken).toEqual([{ ingredient_index: 2, ingredient_name: 'Oignon', quantity: 2, unit: 'pièce' }]);
    expect(plan.partial).toEqual([{ ingredient_index: 0, ingredient_name: 'Riz basmati', quantity: 100, needed: 300, unit: 'g' }]);
    expect(plan.outside.map(item => [item.ingredient_name, item.reason])).toEqual([['Agneau', 'NOT_IN_STOCK'], ['Sel', 'QUANTITY_UNKNOWN']]);
    expect(plan.outside_inventory).toEqual([1, 3]);
    expect(plan.adjustments).toEqual([{ ingredient_index: 0, quantity: 100, unit: 'g' }]);
  });

  test('the plan is exactly what the stock command accepts: nothing left missing', () => {
    const plan = planCookFromStock(biryani, stock, 2, 2);
    const actual = allocateCookingStock(biryani, stock, 2, 2, plan.adjustments, plan.outside_inventory);
    expect(actual.missing).toEqual([]);
    expect(actual.allocations.map(item => [item.inventory_id, item.quantity])).toEqual([['riz', 100], ['oignon', 2]]);
  });

  test('portions scale what is needed', () => {
    const plan = planCookFromStock([ingredient('Riz basmati', 300, 'g')], [lot('riz', 'Riz basmati', 1, 'kg')], 2, 4);
    expect(plan.taken).toEqual([{ ingredient_index: 0, ingredient_name: 'Riz basmati', quantity: 600, unit: 'g' }]);
    expect(plan.outside_inventory).toEqual([]);
  });

  test('two ingredients sharing one lot: the second gets what the first left', () => {
    const recipe = [ingredient('Oignon', 2, 'pièce'), ingredient('Oignon', 2, 'pièce')];
    const plan = planCookFromStock(recipe, [lot('oignon', 'Oignon', 3, 'pièce')], 1, 1);
    expect(plan.taken.map(item => item.ingredient_index)).toEqual([0]);
    expect(plan.partial).toEqual([{ ingredient_index: 1, ingredient_name: 'Oignon', quantity: 1, needed: 2, unit: 'pièce' }]);
    expect(allocateCookingStock(recipe, [lot('oignon', 'Oignon', 3, 'pièce')], 1, 1, plan.adjustments, plan.outside_inventory).missing).toEqual([]);
  });

  test('an ingredient already declared outside the stock stays untouched', () => {
    const plan = planCookFromStock(biryani, stock, 2, 2, [2]);
    expect(plan.taken).toEqual([]);
    expect(plan.outside_inventory).toEqual([1, 2, 3]);
  });

  test('a unit the stock cannot convert is left untouched, to check', () => {
    const plan = planCookFromStock([ingredient('Coriandre', 1, 'botte')], [lot('cor', 'Coriandre', 30, 'g')], 1, 1);
    expect(plan.outside).toEqual([{ ingredient_index: 0, ingredient_name: 'Coriandre', reason: 'UNIT_UNKNOWN' }]);
  });

  test('says in French what is taken and what is not', () => {
    const plan = planCookFromStock(biryani, stock, 2, 2);
    expect(describeCookPlan(plan, 'done')).toEqual([
      'Retiré de ton stock : Oignon 2 pièces.',
      'Tout ce que tu avais : Riz basmati 100 g (la recette en demande 300 g).',
      'Pas dans ton stock, rien à retirer : Agneau.',
      'Quantité ou unité à préciser, je n’y touche pas : Sel.',
    ]);
    expect(describeCookPlan(plan, 'planned').slice(0, 2)).toEqual([
      'Je retire de ton stock : Oignon 2 pièces.',
      'Je prends tout ce que tu as : Riz basmati 100 g (la recette en demande 300 g).',
    ]);
    expect(describeCookPlan(planCookFromStock([ingredient('Eau', 1, 'l')], [], 1, 1), 'planned')).toEqual(['Rien à retirer de ton stock.']);
  });

  // iPhone 2026-11-09: « oignon 2 unité », and « ghee » twice in the same list.
  test('names each ingredient once, and counted units take the plural from 2', () => {
    const recipe = [ingredient('oignon', 2, 'unité'), ingredient('Lait', 2, 'litre'), ingredient('Citron', 1.5, 'unité'),
      ingredient('Ail', 2, 'gousse'), ingredient('Riz', 150, 'g'), ingredient('Riz', 50, 'g'), ingredient('Thym', 2, 'brins'),
      ingredient('ghee', null, null), ingredient('Sel', null, null), ingredient('Ghee', null, null), ingredient('Safran', 1, 'g'), ingredient('safran', 1, 'g')];
    const lots = [lot('o', 'Oignon', 5, 'unité'), lot('l', 'Lait', 3, 'l'), lot('c', 'Citron', 3, 'unité'), lot('a', 'Ail', 6, 'gousse'),
      lot('r', 'Riz', 1, 'kg'), lot('t', 'Thym', 5, 'brins'), lot('g', 'Ghee', 200, 'g'), lot('s', 'Sel', 1, 'kg')];
    expect(describeCookPlan(planCookFromStock(recipe, lots, 1, 1), 'planned')).toEqual([
      'Je retire de ton stock : oignon 2 unités, Lait 2 litres, Citron 1,5 unité, Ail 2 gousses, Riz 200 g, Thym 2 brins.',
      'Pas dans ton stock, rien à retirer : Safran.',
      'Quantité ou unité à préciser, je n’y touche pas : ghee, Sel.',
    ]);
  });
});

// V11-05 E9: the summary shows the packaging a cooking went through.
test('a cooking through a packaging says which, once, before and after', () => {
  const boxes: StockLot = { ...lot('tomates', 'Tomates concassées', 2, 'boîte'), packaging: { count_unit: 'boîte', quantity: 400, unit: 'g', settings_version: 1 } };
  const oil: StockLot = { ...lot('huile', "Huile d'olive", 1, 'bouteille'), packaging: { count_unit: 'bouteille', quantity: 75, unit: 'cl', settings_version: 2 } };
  const sauce = [ingredient('Tomates concassées', 200, 'g'), ingredient("Huile d'olive", 2, 'c. à soupe'), ingredient('Tomates concassées', 100, 'g')];
  const plan = planCookFromStock(sauce, [boxes, oil], 4, 4);
  expect(plan.outside_inventory).toEqual([]);
  expect(plan.packagings?.map(item => [item.product_name, item.count_unit, item.quantity, item.unit])).toEqual([
    ['Tomates concassées', 'boîte', 400, 'g'], ["Huile d'olive", 'bouteille', 75, 'cl']]);
  expect(describeCookPlan(plan, 'planned')).toEqual([
    "Je retire de ton stock : Tomates concassées 300 g, Huile d'olive 2 c. à soupe.",
    "D’après ton conditionnement : 1 boîte de Tomates concassées = 400 g, 1 bouteille de Huile d'olive = 75 cl."]);
  expect(describeCookPlan(planCookFromStock(sauce.slice(0, 1), [lot('tomates', 'Tomates concassées', 2, 'boîte')], 4, 4), 'done')).toEqual([
    'Rien à retirer de ton stock.', 'Quantité ou unité à préciser, je n’y touche pas : Tomates concassées.']);
});


// V11-03 E5b: « Il en reste combien ? » on a bottle with no packaging, sent as the lot's own unit.
describe('what is left of a lot counted in packagings', () => {
  const oil = { ...lot('huile', "Huile d'olive", 1, 'bouteille'), id: '00000000-0000-4000-8000-000000000003', product_id: '00000000-0000-4000-8000-000000000103' };
  const recipe = [ingredient("Huile d'olive", 2, 'c. à soupe'), ingredient('Sel', 1, 'pincée')];

  test('¾ left takes ¼ of the bottle: accepted without a packaging, nothing missing', () => {
    expect(planCookFromStock(recipe.slice(0, 1), [oil], 2, 2).outside).toEqual([{ ingredient_index: 0, ingredient_name: "Huile d'olive", reason: 'UNIT_UNKNOWN' }]);
    const actual = allocateCookingStock(recipe.slice(0, 1), [oil], 2, 2,
      [{ ingredient_index: 0, quantity: 0.25, unit: 'bouteille', inventory_id: oil.id, inventory_product_id: oil.product_id }]);
    expect(actual.missing).toEqual([]);
    expect(actual.allocations).toEqual([{ ingredient_index: 0, inventory_id: oil.id, quantity: 0.25, unit: 'bouteille', expected_version: 1 }]);
  });

  test('amounts too small to weigh are named as such', () => {
    expect(['pincée', 'Pincées', 'pincée(s)', 'goutte', 'trait', 'soupçon', 'au goût', 'à volonté'].map(isTraceUnit)).toEqual(Array(8).fill(true));
    expect(['g', 'c. à soupe', 'bouteille', 'filet', 'gousse', '', null].map(isTraceUnit)).toEqual(Array(7).fill(false));
  });
});
