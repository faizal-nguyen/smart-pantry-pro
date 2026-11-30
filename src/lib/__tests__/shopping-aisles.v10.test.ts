import { SHOPPING_AISLES, aisleOrderKeys, groupByAisle, knownShoppingAisle, linePriceOf, lineTotal, orderedAisles, shoppingAisleOf,
  shoppingShareText } from '@smart/shared';

const row = (name: string, extra: Partial<{ store_section: string | null; category: string | null; quantity: number; unit: string;
  is_purchased: boolean; estimated_line_price: number | null }> = {}) => ({
  id: name, quantity: extra.quantity ?? 1, unit: extra.unit ?? 'pièce', is_purchased: extra.is_purchased ?? false,
  store_section: extra.store_section ?? null, estimated_line_price: extra.estimated_line_price ?? null,
  product: { name, category: extra.category ?? null },
});

test('the aisles in their default order, without « Entrée » nor « Caisses », « Autres » last', () => {
  expect(SHOPPING_AISLES.map(aisle => aisle.name)).toEqual(['Fruits et légumes', 'Boulangerie', 'Boucherie et poissonnerie',
    'Charcuterie et traiteur', 'Crèmerie', 'Épicerie salée', 'Épicerie sucrée', 'Surgelés', 'Boissons', 'Hygiène et beauté',
    'Maison et entretien', 'Autres']);
  expect(new Set(SHOPPING_AISLES.map(aisle => aisle.key)).size).toBe(SHOPPING_AISLES.length);
});

test('the aisle chosen wins, an old name included; otherwise the product category gives it; otherwise « Autres »', () => {
  expect(shoppingAisleOf('Fruits & Légumes', 'Boissons').name).toBe('Fruits et légumes');
  expect(shoppingAisleOf('Frais/Produits laitiers', null).name).toBe('Crèmerie');
  expect(shoppingAisleOf('  crèmerie ', null).name).toBe('Crèmerie');
  expect(shoppingAisleOf('Caisses', 'Produits laitiers').name).toBe('Crèmerie');
  expect(shoppingAisleOf(null, 'Pâtes, riz et féculents').name).toBe('Épicerie salée');
  expect(shoppingAisleOf(null, 'viandes').name).toBe('Boucherie et poissonnerie');
  expect(shoppingAisleOf(null, 'Gâteaux et biscuits').name).toBe('Épicerie sucrée');
  expect(shoppingAisleOf('', 'Entretien').name).toBe('Maison et entretien');
  expect(shoppingAisleOf(null, 'Fruits/Légumes').name).toBe('Fruits et légumes');
  expect(shoppingAisleOf(null, 'Hygiène').name).toBe('Hygiène et beauté');
  expect(shoppingAisleOf(null, 'Plantes et tisanes').name).toBe('Épicerie sucrée');
  expect(shoppingAisleOf(null, 'Autres').name).toBe('Autres');
  expect(shoppingAisleOf(null, 'Inconnue').name).toBe('Autres');
  expect(shoppingAisleOf(null, null).name).toBe('Autres');
});

test('the account order first, unknown or repeated keys dropped, the aisles it leaves out after, by default order', () => {
  expect(orderedAisles(['cremerie', 'inconnu', 'fruits-et-legumes', 'cremerie']).slice(0, 4).map(aisle => aisle.key))
    .toEqual(['cremerie', 'fruits-et-legumes', 'boulangerie', 'boucherie-poissonnerie']);
  expect(orderedAisles(null).map(aisle => aisle.key)).toEqual(SHOPPING_AISLES.map(aisle => aisle.key));
  expect(orderedAisles(['autres']).map(aisle => aisle.key)[0]).toBe('autres');
});

test('the rows grouped by aisle in that order, each group keeping the rows order, empty aisles left out', () => {
  const rows = [row('Lait', { category: 'Produits laitiers' }), row('Pommes', { category: 'Fruits et légumes' }),
    row('Beurre', { store_section: 'Crèmerie' }), row('Éponges', { category: 'Entretien' })];
  expect(groupByAisle(rows, ['cremerie']).map(group => [group.aisle.name, group.rows.map(item => item.id)])).toEqual([
    ['Crèmerie', ['Lait', 'Beurre']], ['Fruits et légumes', ['Pommes']], ['Maison et entretien', ['Éponges']],
  ]);
});

test('the total adds the known line prices of what is left to buy, and counts the others; none known, no total', () => {
  expect(lineTotal([row('Lait', { estimated_line_price: 1.25 }), row('Pain', { estimated_line_price: 2.1 }), row('Œufs'),
    row('Riz', { estimated_line_price: 9, is_purchased: true })])).toEqual({ total: 3.35, priced: 2, missing: 1 });
  expect(lineTotal([row('Œufs'), row('Lait')])).toEqual({ total: null, priced: 0, missing: 2 });
  expect(lineTotal([row('Lait', { estimated_line_price: 0 })])).toEqual({ total: 0, priced: 1, missing: 0 });
  expect(lineTotal([])).toEqual({ total: null, priced: 0, missing: 0 });
});

test('the shared text lists what is left to buy by aisle, quantities written the French way', () => {
  const rows = [row('Lait', { category: 'Produits laitiers', quantity: 1.5, unit: 'l' }), row('Pommes', { category: 'Fruits et légumes', quantity: 2, unit: 'kg' }),
    row('Riz', { category: 'Épicerie', is_purchased: true })];
  expect(shoppingShareText(rows, null)).toBe('Ma liste de courses\n\nFruits et légumes\n- Pommes : 2 kg\n\nCrèmerie\n- Lait : 1,5 l');
  expect(shoppingShareText([row('Riz', { is_purchased: true })], null)).toBe('Ma liste de courses\n\nRien à acheter pour l’instant.');
});

test('a section names an aisle or none; the default order is kept as none; a price read as the database gives it', () => {
  expect(knownShoppingAisle('Caisses')).toBeNull();
  expect(knownShoppingAisle('Entrée')).toBeNull();
  expect(knownShoppingAisle('Hygiène/Beauté')?.key).toBe('hygiene-beaute');
  expect(aisleOrderKeys(SHOPPING_AISLES)).toBeNull();
  expect(aisleOrderKeys(orderedAisles(['cremerie']))?.slice(0, 2)).toEqual(['cremerie', 'fruits-et-legumes']);
  expect(linePriceOf({ estimated_line_price: '2.40' })).toBe(2.4);
  expect(linePriceOf({ estimated_line_price: 'abc' })).toBeNull();
  expect(linePriceOf({ estimated_line_price: null })).toBeNull();
  expect(linePriceOf({})).toBeNull();
});
