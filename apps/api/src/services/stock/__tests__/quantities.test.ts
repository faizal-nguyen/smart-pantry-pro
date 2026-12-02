import { allocateRecipeStock, convertQuantity, describeUnit, findTopUpLot, ingredientMatchRank, ingredientResembles, mapLibraryRecipe, productNameWithBrand, normalizeRecipeIngredients, SHOPPING_UNIT_GROUPS, shoppingUnitOptions, StockCommandSchema, type StockLot } from '@smart/shared';

describe('shopping unit choices', () => {
  const group = (id: string) => SHOPPING_UNIT_GROUPS.find(entry => entry.id === id)?.units ?? [];
  test('count, mass and volume choices are known by the conversion table, as by SQL stock_unit', () => {
    expect(group('count').map(unit => describeUnit(unit)?.dimension)).toEqual(['count']);
    expect(group('mass').map(unit => describeUnit(unit)?.dimension)).toEqual(['mass', 'mass']);
    expect(group('volume').map(unit => describeUnit(unit)?.dimension)).toEqual(['volume', 'volume', 'volume']);
    // The rows written before the list (« unité(s) ») still top up a « pièce » row.
    expect(convertQuantity(2, 'unité(s)', 'pièce')).toBe(2);
    expect(convertQuantity(500, 'g', 'kg')).toBe(.5);
  });
  test('a packaging adds up only with itself, never converted', () => {
    expect(group('packaging').length).toBeGreaterThan(0);
    for (const unit of group('packaging')) {
      expect(describeUnit(unit)).toBeNull();
      expect(convertQuantity(2, unit, `${unit}s`)).toBe(2);
      expect(() => convertQuantity(1, unit, 'g')).toThrow();
    }
  });
  test('a current unit outside the list is kept once, a listed one is not repeated', () => {
    const listed = SHOPPING_UNIT_GROUPS.flatMap(entry => entry.units);
    expect(shoppingUnitOptions()).toEqual(listed);
    expect(shoppingUnitOptions('unité(s)')).toEqual([...listed, 'unité(s)']);
    expect(shoppingUnitOptions(' kg ')).toEqual(listed);
  });
});

const lot = (quantity = 1, unit = 'kg'): StockLot => ({ id: 'lot', product_id: 'p', product_name: 'Farine', quantity, unit, stock_version: 2 });
const ingredient = (quantity = 200, unit = 'g') => ({ ingredient_name: 'Farine', quantity, unit, inventory_product_id: 'p', is_essential: true });

describe('V10 quantity and recipe contracts', () => {
  test.each([[1,'kg','g',1000], [200,'g','kg',.2], [1.2,'L','ml',1200], [25,'cl','l',.25], [3,'unités','pièce',3], [1,'mg','g',.001]])(
    '%s %s converts to %s', (quantity,from,to,expected) => expect(convertQuantity(quantity as number,from as string,to as string)).toBe(expected),
  );
  test.each(['tasse','boîte','pincée',''])('does not invent a conversion for %s', unit => expect(() => convertQuantity(1,unit,'g')).toThrow());
  test('mass and volume cannot be subtracted without a known density', () => expect(() => convertQuantity(1,'ml','g')).toThrow());
  test.each([-1,NaN,Infinity])('invalid quantity %s is rejected', quantity => expect(() => convertQuantity(quantity,'g','g')).toThrow());
  test('scales portions exactly once', () => {
    const preview = allocateRecipeStock([ingredient()], [lot()],2,4);
    expect(preview.missing).toEqual([]);
    expect(preview.allocations[0].quantity).toBe(.4);
  });
  test('reserves shared stock across repeated ingredients', () => {
    const preview = allocateRecipeStock([ingredient(),ingredient()], [lot(.3)],4,4);
    expect(preview.allocations).toHaveLength(1);
    expect(preview.missing[0]).toMatchObject({ ingredient_index: 1, quantity: 100, reason: 'INSUFFICIENT_QUANTITY' });
  });
  test('combines compatible lots in expiry order', () => {
    const preview = allocateRecipeStock([ingredient(300)], [lot(.2),{ ...lot(200,'g'), id: 'first', expiry_date: '2026-10-09' }],4,4);
    expect(preview.allocations.map(item => [item.inventory_id,item.quantity])).toEqual([['first',200],['lot',.1]]);
    expect(preview.missing).toHaveLength(0);
  });
  test('unknown quantity and incompatible unit remain distinct from missing stock', () => {
    expect(allocateRecipeStock([{ ...ingredient(), quantity: null }],[lot()],4,4).missing[0].reason).toBe('QUANTITY_UNKNOWN');
    expect(allocateRecipeStock([ingredient(200,'ml')],[lot()],4,4).missing[0].reason).toBe('UNIT_INCOMPATIBLE');
  });
  test('exact normalized names can link ingredients without a product id', () => {
    expect(allocateRecipeStock([{ ...ingredient(), ingredient_name: ' farine ', inventory_product_id: null }],[lot()],4,4).missing).toEqual([]);
  });
  test('library customizations retain wrapper identity and scale amounts with portions', () => {
    const recipe = mapLibraryRecipe({ id: 'wrapper', user_id: 'owner', is_from_catalog: true, created_at: '', updated_at: '',
      catalog_recipe: { id: 'canonical', title: 'Base', servings: 4, ingredients_json: [{ name: 'Lait', amount: '100', unit: 'ml' }], instructions: 'Cuire', created_at: '', updated_at: '' },
      custom_modifications: { title: 'Ma version', servings_multiplier: 2, ingredients_override: [{ name: 'Farine', amount: '200,5', unit: 'g' }], instructions_append: 'Laisser reposer' },
    });
    expect(recipe).toMatchObject({ id: 'wrapper', canonicalId: 'canonical', name: 'Ma version', servings: 8 });
    expect(recipe.inlineIngredients[0].quantity).toBe(401);
    expect(recipe.instructions).toContain('Laisser reposer');
  });
  test('a nonnumeric imported amount stays unknown', () => expect(normalizeRecipeIngredients([{ name: 'Farine', amount: 'au goût' }])[0].quantity).toBeUndefined());
  test('malformed inline ingredients remain unknown and cannot invent a usable quantity', () => {
    const ingredients = normalizeRecipeIngredients([null, 'Sel', 42]);
    expect(ingredients.map(item => item.quantity)).toEqual([undefined,undefined,undefined]);
    expect(ingredients[1].ingredient_name).toBe('Sel');
  });
  test('fractional servings are rejected when persisting an integer menu slot', () => {
    expect(StockCommandSchema.safeParse({ command_id: '40000000-0000-4000-8000-000000000001', command_type: 'plan_recipe', payload_version: 1,
      payload: { recipe: { id: '30000000-0000-4000-8000-000000000001' }, servings: 2.5, date: '2026-10-08' } }).success).toBe(false);
  });
  test('a command cannot supply another owner or accept a negative consumption', () => {
    const command = { command_id: '40000000-0000-4000-8000-000000000001', command_type: 'consume_inventory', payload_version: 1,
      payload: { items: [{ id: '20000000-0000-4000-8000-000000000001', quantity: 1, unit: 'g' }] } };
    expect(StockCommandSchema.safeParse({ ...command, user_id: 'other' }).success).toBe(false);
    expect(StockCommandSchema.safeParse({ ...command, payload: { items: [{ ...command.payload.items[0], quantity: -1 }] } }).success).toBe(false);
  });
});

describe('recipe ingredients checked against the pantry', () => {
  const pantry = (product_name: string, quantity = 1, unit: string | null = 'kg', id = product_name): StockLot =>
    ({ id, product_id: `p:${id}`, product_name, quantity, unit, stock_version: 1 });
  const need = (ingredient_name: string, quantity: number | null = 1, unit = 'unité') =>
    ({ ingredient_name, quantity, unit, inventory_product_id: null, is_essential: true });

  test.each([[2,'c. à soupe','ml',30], [1,'c. à café','ml',5], [1,'cuillère à soupe','c. à café',3], [10,'c. à café','cl',5], [1,'tbsp','ml',15]])(
    '%s %s converts to %s', (quantity,from,to,expected) => expect(convertQuantity(quantity as number,from as string,to as string)).toBe(expected),
  );
  test.each([
    ['échalotes','Échalote',1], ['œufs','Oeufs',1], ['lait de coco','Lait de coco bio',2], ['oignon','Oignons rouges',2],
    ['味噌','味噌',1], ['đường','Đường',1], ['sel','Sel de Guérande',2], ['poivre','Poivre en grains',2],
    ['cuisses de poulet','Cuisses de poulet fermier Label Rouge',2], ['sel','Sel fin de Guérande',2], ["huile d'olive","Huile d’olive vierge extra",2], ['sucre','Sucre en poudre',2], ['sel','Sel de mer',2],
  ])('%s is found in stock as %s', (ingredient,product,rank) => expect(ingredientMatchRank(ingredient as string,product as string)).toBe(rank));
  test.each([
    ['lait','Lait de coco'], ['poulet','Bouillon de poulet'], ['huile',"Huile d'olive"], ['coriandre','Coriandre en poudre'],
    ['lait','Lait concentré sucré'], ['sauce soja','Sauce soja sucrée'], ['saumon','Saumon fumé'], ['riz','Farine de riz'], ['','Riz'],
    ['citron vert','Citron'], ['sucre glace','Sucre'], ['sucre','Sucre de coco'], ['sel','Sel de céleri'], ['poivre','Poivre de Sichuan'], ['味噌','味噌 blanc'],
    ['ail','Ail semoule'], ['ail','ail caramélisé'], ['ail','Ail moulu'], ['ail','Ail confit'], ['oignon','Oignons frits'],
  ])('%s is not mistaken for %s', (ingredient,product) => expect(ingredientMatchRank(ingredient,product)).toBe(0));
  test('a plural or qualified product name covers the recipe ingredient', () => {
    const preview = allocateRecipeStock([need('échalotes',3), need('lait de coco',200,'ml')],[pantry('Échalote',5,'unité'),pantry('Lait de coco bio',400,'ml')],4,4);
    expect(preview.missing).toEqual([]);
    expect(preview.allocations.map(item => [item.inventory_id,item.quantity])).toEqual([['Échalote',3],['Lait de coco bio',200]]);
  });
  test('the exact product is used before a more specific one', () => {
    const preview = allocateRecipeStock([need('riz',200,'g')],[{ ...pantry('Riz basmati',1,'kg','basmati'), expiry_date: '2026-01-01' },pantry('Riz',1,'kg','plain')],4,4);
    expect(preview.allocations.map(item => item.inventory_id)).toEqual(['plain']);
  });
  test('a linked product id still accepts a pantry lot with the same name', () => {
    expect(allocateRecipeStock([{ ...need('farine',200,'g'), inventory_product_id: 'catalog-flour' }],[pantry('Farine')],4,4).missing).toEqual([]);
  });
  test('prepared garlic cannot be allocated to fresh garlic, but remains usable when explicitly requested', () => {
    const lots = [pantry('Ail semoule',100,'g'),pantry('ail caramélisé',100,'g')];
    expect(allocateRecipeStock([need('Ail',10,'g')],lots,2,2)).toMatchObject({
      allocations: [], missing: [{ reason: 'NOT_IN_STOCK' }],
    });
    expect(allocateRecipeStock([need('Ail semoule',10,'g')],lots,2,2).allocations[0].inventory_id).toBe('Ail semoule');
    expect(allocateRecipeStock([need('ail caramélisé',10,'g')],lots,2,2).allocations[0].inventory_id).toBe('ail caramélisé');
  });
  test('spoon measures are deducted from liquids stored in ml', () => {
    const preview = allocateRecipeStock([need('sauce soja',2,'c. à soupe')],[pantry('Sauce soja',500,'ml')],4,4);
    expect(preview.allocations[0]).toMatchObject({ quantity: 30, unit: 'ml' });
  });
  test('an absent ingredient is reported as not in stock even when its amount cannot be measured', () => {
    const preview = allocateRecipeStock([need('gingembre',2.5,'cm'), need('coriandre',null), need('sel',1,'c. à café')],[],4,4);
    expect(preview.missing.map(item => item.reason)).toEqual(['NOT_IN_STOCK','NOT_IN_STOCK','NOT_IN_STOCK']);
  });
  test('an ingredient in stock whose amount cannot be compared stays to verify, not absent', () => {
    const preview = allocateRecipeStock([need('gingembre',2.5,'cm'), need('sel',1,'c. à café'), need('coriandre',null)],
      [pantry('Gingembre',100,'g'),pantry('Sel',1,'kg'),pantry('Coriandre fraîche',1,'botte')],4,4);
    expect(preview.missing.map(item => item.reason)).toEqual(['UNIT_UNKNOWN','UNIT_INCOMPATIBLE','QUANTITY_UNKNOWN']);
  });
  test('tap water is never required from the pantry, other waters are', () => {
    expect(allocateRecipeStock([need('eau',250,'ml'), need('Eau chaude',1,'l'), need('eau du robinet',1,'l')],[],4,4)).toEqual({ allocations: [], missing: [] });
    expect(allocateRecipeStock([need('eau de coco',250,'ml'), need('eau gazeuse',1,'l')],[],4,4).missing.map(item => item.reason)).toEqual(['NOT_IN_STOCK','NOT_IN_STOCK']);
  });
});

describe('an add tops up the matching lot instead of creating a row', () => {
  const potatoes = (over: Partial<{ id: string; quantity: number; unit: string | null; expiry_date: string | null; location: string | null }> = {}) =>
    ({ id: 'lot', quantity: 1, unit: 'unité', expiry_date: null, location: null, ...over });
  test('2 pommes de terre join the lot of 1 (prod case 2026-11-04)', () =>
    expect(findTopUpLot([potatoes()], { quantity: 2, unit: 'unité' })).toEqual({ lot: potatoes(), total: 3 }));
  test('a convertible unit is converted into the lot unit', () =>
    expect(findTopUpLot([potatoes({ unit: 'kg' })], { quantity: 500, unit: 'g' })?.total).toBe(1.5));
  test.each([['kg'], ['sachet'], [null]])('2 unités never join a lot whose unit cannot hold them (%s)', unit =>
    expect(findTopUpLot([potatoes({ unit })], { quantity: 2, unit: 'unité' })).toBeNull());
  test('another expiry date makes a new lot', () =>
    expect(findTopUpLot([potatoes({ expiry_date: '2026-11-20' })], { quantity: 2, unit: 'unité', expiry_date: '2026-11-30' })).toBeNull());
  test('a dated add does not erase an undated lot', () =>
    expect(findTopUpLot([potatoes()], { quantity: 2, unit: 'unité', expiry_date: '2026-11-30' })).toBeNull());
  test('an undated add joins the same-date lot first, else the only dated lot', () => {
    const dated = potatoes({ id: 'dated', expiry_date: '2026-11-20' });
    expect(findTopUpLot([dated, potatoes({ id: 'undated' })], { quantity: 2, unit: 'unité' })?.lot.id).toBe('undated');
    expect(findTopUpLot([dated], { quantity: 2, unit: 'unité' })?.lot.id).toBe('dated');
    expect(findTopUpLot([dated, potatoes({ id: 'other', expiry_date: '2026-12-01' })], { quantity: 2, unit: 'unité' })).toBeNull();
  });
  test('another place makes a new lot; an unknown place does not', () => {
    expect(findTopUpLot([potatoes({ location: 'fridge' })], { quantity: 2, unit: 'unité', location: 'pantry' })).toBeNull();
    expect(findTopUpLot([potatoes({ location: 'fridge' })], { quantity: 2, unit: 'unité' })?.total).toBe(3);
  });
  test('an empty lot is not revived (its date may be stale)', () =>
    expect(findTopUpLot([potatoes({ quantity: 0 })], { quantity: 2, unit: 'unité' })).toBeNull());
});

describe('a unit without conversion still counts in itself (audit 2026-11-04)', () => {
  test.each([[3,'unité(s)','pièce',3], [2,'sachet(s)','sachets',2], [1,'Boîte(s)','boite',1], [4,'paquet (s)','Paquets',4], [2,'tasse','tasses',2], [.5,'kg(s)','g',500]])(
    '%s %s converts to %s', (quantity,from,to,expected) => expect(convertQuantity(quantity as number,from as string,to as string)).toBe(expected),
  );
  test.each([['sachet','unité'], ['boîte(s)','g'], ['sachet','paquet'], ['',''], [null,null]])('%s is never converted to %s', (from,to) =>
    expect(() => convertQuantity(1,from,to)).toThrow(expect.objectContaining({ code: 'UNIT_UNKNOWN' })));
  test('a recipe takes its sachet from a lot in sachet(s), and stays to verify against grams', () => {
    const yeast = (unit: string, id = unit): StockLot => ({ id, product_id: 'levure', product_name: 'Levure', quantity: 3, unit, stock_version: 1 });
    const need = { ingredient_name: 'levure', quantity: 1, unit: 'sachet', inventory_product_id: null, is_essential: true };
    expect(allocateRecipeStock([need],[yeast('sachet(s)')],4,4)).toEqual({ missing: [],
      allocations: [{ ingredient_index: 0, inventory_id: 'sachet(s)', quantity: 1, unit: 'sachet(s)', expected_version: 1 }] });
    expect(allocateRecipeStock([need],[yeast('g')],4,4).missing[0]).toMatchObject({ reason: 'UNIT_UNKNOWN', quantity: 1 });
    expect(allocateRecipeStock([need],[],4,4).missing[0].reason).toBe('NOT_IN_STOCK');
  });
  test('2 sachets join the lot of sachet(s)', () =>
    expect(findTopUpLot([{ id: 'lot', quantity: 3, unit: 'sachet(s)' }], { quantity: 2, unit: 'sachets' })?.total).toBe(5));
});

describe('productNameWithBrand', () => {
  test('keeps the printed name and adds the brand last, so recipes still find the product', () => {
    expect(productNameWithBrand('Mayonnaise', 'Kewpie')).toBe('Mayonnaise Kewpie');
    expect(productNameWithBrand('  Cacao en poudre 100 %  cacao ', ' Cailler ')).toBe('Cacao en poudre 100 % cacao Cailler');
    expect(ingredientMatchRank('mayonnaise', productNameWithBrand('Mayonnaise', 'Kewpie'))).toBe(2);
  });

  test('moves a brand printed first to the end and never repeats it', () => {
    expect(productNameWithBrand('KEWPIE MAYONNAISE', 'Kewpie')).toBe('MAYONNAISE Kewpie');
    expect(productNameWithBrand('Otafuku - Yakisoba Sauce', 'Otafuku')).toBe('Yakisoba Sauce Otafuku');
    expect(productNameWithBrand('Spice Paste for Szechuan Stir Fry by Asian Home Gourmet', 'asian home gourmet')).toBe('Spice Paste for Szechuan Stir Fry by Asian Home Gourmet');
  });

  test('a missing brand or a name that is only the brand changes nothing', () => {
    expect(productNameWithBrand('Pommes', null)).toBe('Pommes');
    expect(productNameWithBrand('Pommes', '  ')).toBe('Pommes');
    expect(productNameWithBrand('Nutella', 'Nutella')).toBe('Nutella');
  });
});

// 24 Nov 2026: the week's review proposed to buy what was in stock under a close name. A close
// product is only named to check (never counted); a link makes it count (V11-01).
describe('ingredientResembles: a stock product close to an ingredient, without being it', () => {
  test.each([
    ['pâte de curry jaune thaï', 'Pâte de Curry Jaune'],
    ['Riz jasmin cru', 'Riz jasmin thaï extra parfumé (Hom Mali)'],
    ['tomates cerises crues', 'Tomate cerise'],
    ['sauce tomate basilic', 'Sauce tomate'],
  ])('« %s » is close to « %s »', (ingredient, product) => {
    expect(ingredientResembles(ingredient, product)).toBe(true);
  });
  test.each([
    ['lait de coco', 'Lait'],
    ['sauce poisson', 'Sauce soja'],
    ['vinaigre de riz', 'Vinaigre de table blanc Walma'],
    ['huile neutre', 'Huile de tournesol'],
    ['lait de coco', 'Organic Coconut Milk AROY-D'],
    ['saumon', 'Saumon fumé'],
    ['riz jasmin cru', 'Riz basmati'],
    ['farine', 'farine'],
    ['tomate', 'Tomate cerise'],
    // Review 2026-11-24: a one-word product is the generic noun; it would hide a real purchase.
    ['sauce soja', 'Sauce'], ['crème fraîche', 'Crème'], ['citron vert', 'Citron'], ['sucre glace', 'Sucre'],
    ['lait sucré', 'Lait'], ['riz jasmin', 'Riz'], ['tomates crues', 'Tomate cerise'], ['cru', 'Riz'],
  ])('« %s » is not merely close to « %s »', (ingredient, product) => {
    expect(ingredientResembles(ingredient, product)).toBe(false);
  });
});
