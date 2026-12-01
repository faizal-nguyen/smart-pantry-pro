/**
 * V11-05 E8 — the inventory review in the visual bench: review_inventory applied in short, and a stock
 * spread over several locations (more than one segment of 20). Visual QA only: versions, units,
 * losses and their undo are tested on PostgreSQL (scripts/test-stock-review-db.py).
 */
import { convertQuantity, type StockCommand, type StockCommandResult } from '@smart/shared';
import { data, OWNER } from './supabase';

type Row = Record<string, unknown>;
type Review = Extract<StockCommand, { command_type: 'review_inventory' }>;

/** All or nothing on the versions read; one version more per lot; a loss written with its command. */
export function applyReviewFixture(command: Review, result: StockCommandResult, conflict: () => never): void {
  for (const item of command.payload.items) {
    const lot = data.inventory.find(row => row.id === item.id);
    if (!lot || Number(lot.stock_version) !== item.expected_version) conflict();
  }
  result.changes = []; result.waste_ids = [];
  for (const item of command.payload.items) {
    const lot = data.inventory.find(row => row.id === item.id)!;
    const before = Number(lot.quantity), unit = String(lot.unit ?? data.products.find(product => product.id === lot.product_id)?.unit_type ?? '');
    let next = before;
    if (item.action === 'consumed') next = 0;
    else if (item.action === 'set_quantity') next = convertQuantity(item.quantity, item.unit, unit);
    else if (item.action === 'waste') next = 'whole_lot' in item && item.whole_lot ? 0 : before - convertQuantity(item.quantity!, item.unit!, unit);
    if ((item.action === 'keep' || item.action === 'set_quantity') && item.location) lot.location = item.location;
    Object.assign(lot, { quantity: next, stock_version: Number(lot.stock_version) + 1, updated_at: new Date().toISOString() });
    if (item.action === 'waste') {
      const product = data.products.find(row => row.id === lot.product_id);
      const id = crypto.randomUUID();
      data.food_waste_events = [...(data.food_waste_events ?? []), { id, user_id: OWNER, product_id: lot.product_id, product_name: product?.name ?? 'Produit',
        category: product?.category ?? null, quantity: before - next, unit_type: unit, reason: item.reason, notes: null, estimated_cost_eur: null,
        occurred_at: new Date().toISOString(), stock_command_id: command.command_id }];
      result.waste_ids.push(id);
    }
    result.changes.push({ id: item.id, before_quantity: before, after_quantity: next, unit, stock_version: Number(lot.stock_version) });
  }
  result.affected_tables = result.waste_ids.length ? ['inventory', 'food_waste_events'] : ['inventory'];
}

/** The losses written by a command, erased with its undo. */
export function undoReviewLosses(originalId: string): void {
  data.food_waste_events = (data.food_waste_events ?? []).filter(row => row.stock_command_id !== originalId);
}

// [name, quantity, unit, expiry (days from today), opened (days from today)]. V11-05 E4: lots without a date get a
// conservation marker when their product is covered; two are opened.
type SceneLot = [string, number, string, number | null, number?];
const SCENE: ReadonlyArray<[string | null, ReadonlyArray<SceneLot>]> = [
  ['Frigo', [['Beurre doux', 1, 'pièce', 6], ['Lait demi-écrémé', 0.75, 'l', 3], ['Yaourts nature', 4, 'pièce', null], ['Crème fraîche épaisse', 20, 'cl', -1],
    ['Comté 18 mois', 250, 'g', null, -5], ['Jambon blanc', 4, 'tranche', null, -1]]],
  ['Congélateur', [['Petits pois surgelés', 600, 'g', null], ['Filets de cabillaud', 2, 'pièce', null], ['Épinards en branches', 1, 'kg', 90]]],
  ['Placard', Array.from({ length: 24 }, (_, index): SceneLot =>
    [['Pâtes', 'Riz basmati', 'Lentilles vertes', 'Farine', 'Sucre', 'Huile d’olive'][index % 6] + (index >= 6 ? ` (réserve ${Math.floor(index / 6)})` : ''),
      [500, 1, 500, 1, 750, 0.5][index % 6], ['g', 'kg', 'g', 'kg', 'g', 'l'][index % 6], index % 4 === 0 ? null : 30 + index * 9])],
  [null, [['Bocal de sauce tomate maison préparée dimanche avec les dernières tomates du jardin', 1, 'pièce', 4], ['Oignons', 3, 'pièce', null],
    ['Ail', 1, 'tête', null], ['Pommes de terre', 2, 'kg', 20], ['Citrons', 2, 'pièce', 8]]],
];

/** About 40 lots over Frigo, Congélateur, Placard (24: two segments) and « À ranger ». */
export function reviewSceneStock(baseProduct: Row, baseLot: Row): { products: Row[]; inventory: Row[] } {
  const day = (offset: number | null) => offset === null ? null : new Date(Date.now() + offset * 86_400_000).toLocaleDateString('en-CA');
  const lots = SCENE.flatMap(([location, items]) => items.map(([name, quantity, unit, expiry, opened]) => ({ location, name, quantity, unit, expiry, opened })));
  const products = lots.map((lot, index) => ({ ...baseProduct, id: crypto.randomUUID(), name: lot.name, normalized_name: `inventaire-${index}`, unit_type: lot.unit }));
  const inventory = lots.map((lot, index) => ({ ...baseLot, id: crypto.randomUUID(), user_id: OWNER, product_id: products[index].id, quantity: lot.quantity,
    unit: lot.unit, location: lot.location, expiry_date: day(lot.expiry), stock_version: 0, created_at: '2026-11-20T10:00:00Z',
    stored_since: day(-10), opened_at: day(lot.opened ?? null) }));
  return { products, inventory };
}
