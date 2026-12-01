import { formatNumber } from './format.js';

/**
 * V11-05 E6 (D8): the aisles of the shopping list, one list for the client and the API. The database
 * keeps the text chosen (`store_section`) and the account's order (`aisle_order`, keys only); the
 * aisle is deduced at display: the one chosen when it is known, else the product category's, else
 * « Autres ». « Entrée » and « Caisses » are no longer aisles.
 */
export interface ShoppingAisle { readonly key: string; readonly name: string }

export const SHOPPING_AISLES: readonly ShoppingAisle[] = [
  { key: 'fruits-et-legumes', name: 'Fruits et légumes' },
  { key: 'boulangerie', name: 'Boulangerie' },
  { key: 'boucherie-poissonnerie', name: 'Boucherie et poissonnerie' },
  { key: 'charcuterie-traiteur', name: 'Charcuterie et traiteur' },
  { key: 'cremerie', name: 'Crèmerie' },
  { key: 'epicerie-salee', name: 'Épicerie salée' },
  { key: 'epicerie-sucree', name: 'Épicerie sucrée' },
  { key: 'surgeles', name: 'Surgelés' },
  { key: 'boissons', name: 'Boissons' },
  { key: 'hygiene-beaute', name: 'Hygiène et beauté' },
  { key: 'maison-entretien', name: 'Maison et entretien' },
  { key: 'autres', name: 'Autres' },
];


/** Lower case, without accents nor punctuation, « & » read as « et »: « Fruits & Légumes » → « fruits et legumes ». */
function normalized(value: string): string {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/&/g, ' et ')
    .replace(/[^a-z0-9]+/g, ' ').trim();
}

/** The names a chosen aisle may carry: today's, the list's older ones, and their short forms. */
const AISLE_NAMES: Readonly<Record<string, readonly string[]>> = {
  'fruits-et-legumes': ['Fruits et légumes', 'Fruits', 'Légumes', 'Primeur'],
  boulangerie: ['Boulangerie', 'Pain', 'Boulangerie pâtisserie'],
  'boucherie-poissonnerie': ['Boucherie et poissonnerie', 'Boucherie/Poissonnerie', 'Boucherie', 'Poissonnerie', 'Viandes et poissons'],
  'charcuterie-traiteur': ['Charcuterie et traiteur', 'Charcuterie/Fromagerie', 'Charcuterie', 'Traiteur'],
  cremerie: ['Crèmerie', 'Frais/Produits laitiers', 'Produits laitiers', 'Frais', 'Fromagerie', 'Crémerie'],
  'epicerie-salee': ['Épicerie salée', 'Épicerie'],
  'epicerie-sucree': ['Épicerie sucrée'],
  surgeles: ['Surgelés'],
  boissons: ['Boissons'],
  'hygiene-beaute': ['Hygiène et beauté', 'Hygiène/Beauté', 'Hygiène', 'Beauté'],
  'maison-entretien': ['Maison et entretien', 'Maison/Entretien', 'Entretien', 'Maison'],
  autres: ['Autres'],
};

/** Product categories: the 16 of the product form, and the keys the API classifier gives. */
const CATEGORY_AISLES: Readonly<Record<string, string>> = {
  'Fruits et légumes': 'fruits-et-legumes', 'Viandes et poissons': 'boucherie-poissonnerie',
  'Produits laitiers': 'cremerie', 'Pain et viennoiseries': 'boulangerie',
  'Pâtes, riz et féculents': 'epicerie-salee', 'Épices et condiments': 'epicerie-salee',
  'Sauces et huiles': 'epicerie-salee', Conserves: 'epicerie-salee', 'Épicerie sucrée': 'epicerie-sucree',
  'Café, thé et infusions': 'epicerie-sucree', 'Gâteaux et biscuits': 'epicerie-sucree', Surgelés: 'surgeles',
  Boissons: 'boissons', 'Hygiène et beauté': 'hygiene-beaute', Entretien: 'maison-entretien', Autres: 'autres',
  viandes: 'boucherie-poissonnerie', poissons: 'boucherie-poissonnerie', epices: 'epicerie-salee',
  epicerie: 'epicerie-salee', surgeles: 'surgeles', boulangerie: 'boulangerie', feculents: 'epicerie-salee',
  laitiers: 'cremerie', legumes: 'fruits-et-legumes', fruits: 'fruits-et-legumes', boissons: 'boissons',
  snacks: 'epicerie-sucree', autres: 'autres',
  // The older categories of the list's edit form and of the stock filters.
  'Fruits/Légumes': 'fruits-et-legumes', Viandes: 'boucherie-poissonnerie', Hygiène: 'hygiene-beaute',
  'Plantes et tisanes': 'epicerie-sucree',
};

interface AisleTables {
  byKey: ReadonlyMap<string, ShoppingAisle>;
  sections: ReadonlyMap<string, string>;
  categories: ReadonlyMap<string, string>;
}
let built: AisleTables | null = null;

/**
 * The lookup tables, built on first use: nothing runs when the module loads, so the bundler leaves it
 * out of the chunks that never read an aisle (the shared package is imported by the main chunk).
 */
function tables(): AisleTables {
  built ??= {
    byKey: new Map(SHOPPING_AISLES.map(aisle => [aisle.key, aisle])),
    sections: new Map(Object.entries(AISLE_NAMES).flatMap(([key, names]) => names.map(name => [normalized(name), key] as const))),
    categories: new Map(Object.entries(CATEGORY_AISLES).map(([category, key]) => [normalized(category), key] as const)),
  };
  return built;
}

function lookup(table: 'sections' | 'categories', value: string | null | undefined): ShoppingAisle | null {
  if (!value) return null;
  const key = tables()[table].get(normalized(value));
  return key ? tables().byKey.get(key) ?? null : null;
}

/** The aisle a chosen section names, or null when it names none (empty, « Caisses », unknown). */
export function knownShoppingAisle(storeSection: string | null | undefined): ShoppingAisle | null {
  return lookup('sections', storeSection);
}

/** The aisle chosen when it is known; else the product category's; else « Autres ». */
export function shoppingAisleOf(storeSection: string | null | undefined, category: string | null | undefined): ShoppingAisle {
  return knownShoppingAisle(storeSection) ?? lookup('categories', category) ?? lookup('sections', category) ?? tables().byKey.get('autres')!;
}

/** The account's order first (unknown and repeated keys dropped), then the aisles it leaves out, by default order. */
export function orderedAisles(order: readonly string[] | null | undefined): ShoppingAisle[] {
  const first = [...new Set(order ?? [])].flatMap(key => tables().byKey.get(key) ?? []);
  const named = new Set(first.map(aisle => aisle.key));
  return [...first, ...SHOPPING_AISLES.filter(aisle => !named.has(aisle.key))];
}

/** The keys of an order, as `aisle_order` keeps them; the default order is kept as none. */
export function aisleOrderKeys(aisles: readonly ShoppingAisle[]): string[] | null {
  const keys = aisles.map(aisle => aisle.key);
  return keys.every((key, index) => key === SHOPPING_AISLES[index]?.key) ? null : keys;
}

export interface ShoppingAisleRow {
  store_section?: string | null;
  product?: { category?: string | null } | null;
}

export interface ShoppingAisleGroup<T> { aisle: ShoppingAisle; rows: T[] }

/** The rows by aisle, in the account's order, each group in the rows' order; aisles without rows left out. */
export function groupByAisle<T extends ShoppingAisleRow>(rows: readonly T[], order: readonly string[] | null | undefined): ShoppingAisleGroup<T>[] {
  const byKey = new Map<string, T[]>();
  for (const row of rows) {
    const key = shoppingAisleOf(row.store_section, row.product?.category).key;
    byKey.set(key, [...(byKey.get(key) ?? []), row]);
  }
  return orderedAisles(order).flatMap(aisle => {
    const grouped = byKey.get(aisle.key);
    return grouped ? [{ aisle, rows: grouped }] : [];
  });
}

export interface ShoppingPriceRow { is_purchased?: boolean | null; estimated_line_price?: number | string | null }
export interface ShoppingLineTotal { total: number | null; priced: number; missing: number }

/** A line price as the database gives it, or null when it is unknown. */
export function linePriceOf(row: ShoppingPriceRow): number | null {
  if (row.estimated_line_price === null || row.estimated_line_price === undefined || row.estimated_line_price === '') return null;
  const value = Number(row.estimated_line_price);
  return Number.isFinite(value) ? value : null;
}

/**
 * D9: the known line prices of what is left to buy, and how many have none. Without a single known
 * price there is no total: an estimate is never presented as complete when it is not.
 */
export function lineTotal(rows: readonly ShoppingPriceRow[]): ShoppingLineTotal {
  const prices = rows.filter(row => !row.is_purchased).map(linePriceOf);
  const known = prices.filter((price): price is number => price !== null);
  const cents = known.reduce((sum, price) => sum + Math.round(price * 100), 0);
  return { total: known.length ? cents / 100 : null, priced: known.length, missing: prices.length - known.length };
}

export interface ShoppingShareRow extends ShoppingAisleRow {
  is_purchased?: boolean | null;
  quantity?: number | null;
  unit?: string | null;
  product?: { name?: string | null; category?: string | null; unit_type?: string | null } | null;
}

function shareLine(row: ShoppingShareRow): string {
  const name = row.product?.name?.trim() || 'Article';
  const unit = (row.unit ?? row.product?.unit_type ?? '').trim();
  const quantity = typeof row.quantity === 'number' && Number.isFinite(row.quantity) ? formatNumber(row.quantity) : '';
  const amount = [quantity, unit].filter(Boolean).join(' ');
  return amount ? `- ${name} : ${amount}` : `- ${name}`;
}

/** What is left to buy, by aisle in the account's order, to send by the system's share sheet or to copy. */
export function shoppingShareText(rows: readonly ShoppingShareRow[], order: readonly string[] | null | undefined): string {
  const groups = groupByAisle(rows.filter(row => !row.is_purchased), order);
  const body = groups.length
    ? groups.map(group => [group.aisle.name, ...group.rows.map(shareLine)].join('\n')).join('\n\n')
    : 'Rien à acheter pour l’instant.';
  return `Ma liste de courses\n\n${body}`;
}
