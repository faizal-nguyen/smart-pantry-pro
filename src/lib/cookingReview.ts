import { z } from 'zod';
import { allocateCookingStock, describeUnit, formatNumber, ingredientMatchRank, isAlwaysAvailableIngredient, isPackagingUnit, isTraceUnit,
  planCookFromStock, type CookingAdjustment, type StockAllocation, type StockIngredient, type StockLot, type StockMissing } from '@smart/shared';

/**
 * V11-03 E5b: « Ce que tu as utilisé » starts filled in with what « Cuisinée » would take
 * (planCookFromStock) and is corrected by exception. A choice per ingredient, kept on the device:
 * nothing taken, another amount (from a lot), or what is left of a lot counted in packagings.
 */
const Amount = z.number().finite().nonnegative().max(1e9);
export const UsedChoiceSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('none') }).strict(),
  z.object({ kind: z.literal('amount'), quantity: Amount, unit: z.string().trim().min(1).max(40), lot: z.string().uuid().optional() }).strict(),
  z.object({ kind: z.literal('left'), lot: z.string().uuid(), left: Amount }).strict(),
]);
export type UsedChoice = z.infer<typeof UsedChoiceSchema>;
export type UsedChoices = Readonly<Record<number, UsedChoice>>;

/** The choices read back from the device: an entry unreadable or out of the recipe is dropped, never an error. */
export function readUsedChoices(value: unknown, count: number): UsedChoices {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).flatMap(([key, raw]) => {
    const index = /^\d+$/.test(key) ? Number(key) : -1, parsed = UsedChoiceSchema.safeParse(raw);
    return index >= 0 && index < count && parsed.success ? [[index, parsed.data]] : [];
  }));
}

export type NoneReason = 'absent' | 'trace' | 'quantity' | 'unit' | 'water';
/** One lot an ingredient takes from, its quantities in the unit of the lot, in the order the stock takes them. */
export interface UsedLotLine { lot: StockLot; taken: number; before: number; after: number; viaPackaging: boolean }
interface UsedRowBase {
  index: number; name: string;
  /** What the recipe asks for the servings cooked. */
  quantity: number | null; unit: string | null;
  /** The choice applied; absent when the row is as by default, or its choice no longer applies. */
  choice?: UsedChoice;
  lines: UsedLotLine[];
}
export interface TakeRow extends UsedRowBase { group: 'take'; status: 'recipe' | 'partial' | 'corrected' | 'untouched' }
/** In stock, but in a unit the recipe's does not convert to: what is left (step) or an amount in the lot's unit (no step). */
export interface AskRow extends UsedRowBase { group: 'ask'; lot: StockLot; before: number; step: number | null }
export interface NoneRow extends UsedRowBase { group: 'none'; reason: NoneReason; inStock: boolean }
export type UsedRow = TakeRow | AskRow | NoneRow;
export interface UsedReview {
  rows: UsedRow[];
  /** What the confirmation sends (consume_recipe): allocateCookingStock finds nothing missing with them. */
  adjustments: CookingAdjustment[]; outside_inventory: number[];
  allocations: StockAllocation[]; missing: StockMissing[];
}
export interface UsedReviewInput { ingredients: StockIngredient[]; lots: StockLot[]; base: number; servings: number; choices?: UsedChoices }

const exact = (value: number) => Math.round(value * 1e9) / 1e9;
const scaled = (ingredient: StockIngredient, base: number, servings: number) => ingredient.quantity == null ? null : exact(ingredient.quantity * servings / base);
const QUARTERS: Record<string, string> = { '0.25': '¼', '0.5': '½', '0.75': '¾' };

/** « ¾ », « 1 ½ », « 2 »; any other amount as a number. */
export function quarterLabel(value: number): string {
  const whole = Math.floor(value + 1e-9), glyph = QUARTERS[String(exact(value - whole))];
  if (exact(value - whole) === 0) return formatNumber(whole);
  if (!glyph) return formatNumber(value, { maximumFractionDigits: 2 });
  return whole ? `${whole} ${glyph}` : glyph;
}

/** What can be left of a lot: as it was, then steps down to 4 steps less, five choices at most. */
export function gaugeLevels(before: number, step: number): number[] {
  const levels = [exact(before)];
  for (let level = Math.ceil(exact(before / step)) - 1; level >= 0 && levels.length < 5; level--) {
    const value = exact(level * step);
    if (value < before - 1e-9 && value >= before - 4 * step - 1e-9) levels.push(value);
  }
  return levels;
}

/** Quarters for a packaging (bouteille, boîte), whole pieces for a count, none for a mass or a volume. */
export function gaugeStep(unit: string | null): number | null {
  if (isPackagingUnit(unit)) return 0.25;
  return describeUnit(unit)?.dimension === 'count' ? 1 : null;
}

/** The lots in stock close to an ingredient, as the stock takes them: same name first, then by date. */
export function relatedLots(ingredient: StockIngredient, lots: readonly StockLot[]): StockLot[] {
  const rank = (lot: StockLot) => ingredient.inventory_product_id && lot.product_id === ingredient.inventory_product_id
    ? 1 : ingredientMatchRank(ingredient.ingredient_name, lot.product_name);
  return lots.filter(lot => lot.quantity > 0).map(lot => ({ lot, rank: rank(lot) })).filter(match => match.rank > 0)
    .sort((a, b) => a.rank - b.rank || (a.lot.expiry_date ?? '9999-12-31').localeCompare(b.lot.expiry_date ?? '9999-12-31') || a.lot.id.localeCompare(b.lot.id))
    .map(match => match.lot);
}

/** What a lot can still give an ingredient, the others served: the bound of a correction, in the lot's unit. */
export function availableFor(review: Pick<UsedReview, 'allocations'>, index: number, lot: StockLot): number {
  const others = review.allocations.filter(item => item.ingredient_index !== index && item.inventory_id === lot.id)
    .reduce((sum, item) => sum + item.quantity, 0);
  return Math.max(0, exact(lot.quantity - others));
}

type Chosen = ReadonlyMap<number, CookingAdjustment | null>;
/**
 * planCookFromStock, the chosen ingredients kept as chosen (null: untouched): what is short is cut
 * down to what is left, or left untouched, until nothing is missing.
 */
function settle({ ingredients, lots, base, servings }: UsedReviewInput, chosen: Chosen) {
  let adjustments = [...chosen.values()].filter((change): change is CookingAdjustment => !!change);
  const outside = new Set([...chosen].filter(([, change]) => !change).map(([index]) => index));
  for (let pass = 0; ; pass++) {
    const result = allocateCookingStock(ingredients, lots, base, servings, adjustments, [...outside]);
    if (!result.missing.length) return { ...result, adjustments: [...adjustments].sort((a, b) => a.ingredient_index - b.ingredient_index),
      outside_inventory: [...outside].sort((a, b) => a - b) };
    for (const item of result.missing) {
      const index = item.ingredient_index, current = adjustments.find(change => change.ingredient_index === index);
      const unit = current?.unit ?? ingredients[index].unit, asked = current?.quantity ?? scaled(ingredients[index], base, servings);
      const have = item.reason === 'INSUFFICIENT_QUANTITY' && asked != null && item.quantity != null ? exact(asked - item.quantity) : 0;
      adjustments = adjustments.filter(change => change.ingredient_index !== index);
      if (have > 0 && unit && pass < ingredients.length) adjustments = [...adjustments, { ...current, ingredient_index: index, quantity: have, unit }];
      else outside.add(index);
    }
  }
}

function lotLines(allocations: StockAllocation[], lots: readonly StockLot[]): Map<number, UsedLotLine[]> {
  const byId = new Map(lots.map(lot => [lot.id, lot])), left = new Map(lots.map(lot => [lot.id, Math.max(0, lot.quantity)]));
  const lines = new Map<number, UsedLotLine[]>();
  for (const allocation of allocations) {
    const lot = byId.get(allocation.inventory_id);
    if (!lot) continue;
    const before = left.get(lot.id) ?? 0, after = Math.max(0, exact(before - allocation.quantity));
    left.set(lot.id, after);
    lines.set(allocation.ingredient_index, [...(lines.get(allocation.ingredient_index) ?? []),
      { lot, taken: allocation.quantity, before, after, viaPackaging: !!allocation.via_packaging }]);
  }
  return lines;
}

/** The choices that still apply, gauges apart: what is left needs what the others take first. */
function readChoices(choices: UsedChoices, lots: readonly StockLot[]) {
  const byId = new Map(lots.map(lot => [lot.id, lot]));
  const chosen = new Map<number, CookingAdjustment | null>(), gauges = new Map<number, { lot: StockLot; left: number }>();
  for (const [key, choice] of Object.entries(choices)) {
    const index = Number(key), lot = 'lot' in choice && choice.lot ? byId.get(choice.lot) : undefined;
    if (choice.kind === 'none') chosen.set(index, null);
    else if (choice.kind === 'amount' && (!choice.lot || lot)) chosen.set(index, choice.quantity > 0
      ? { ingredient_index: index, quantity: choice.quantity, unit: choice.unit, ...(lot ? { inventory_id: lot.id, inventory_product_id: lot.product_id } : {}) } : null);
    else if (choice.kind === 'left' && lot?.unit) gauges.set(index, { lot, left: choice.left });
  }
  return { chosen, gauges };
}

export function buildUsedReview(input: UsedReviewInput): UsedReview {
  const { ingredients, lots, base, servings } = input, choices = input.choices ?? {};
  const plan = planCookFromStock(ingredients, lots, base, servings);
  const { chosen, gauges } = readChoices(choices, lots);
  const first = settle(input, chosen);
  // Gauges in the order of the recipe: each starts from what the others leave, the gauges before it included.
  const removals: Array<{ index: number; lot: string; quantity: number }> = [];
  const before = (index: number, lot: StockLot) => Math.max(0, exact(availableFor(first, index, lot)
    - removals.filter(item => item.lot === lot.id && item.index < index).reduce((sum, item) => sum + item.quantity, 0)));
  const withGauges = new Map(chosen);
  [...gauges].sort(([a], [b]) => a - b).forEach(([index, { lot, left }]) => {
    // A level above what is left now (another line took from the lot since) takes nothing.
    const removed = Math.max(0, exact(before(index, lot) - left));
    if (removed > 0) removals.push({ index, lot: lot.id, quantity: removed });
    withGauges.set(index, removed > 0 ? { ingredient_index: index, quantity: removed, unit: lot.unit!, inventory_id: lot.id, inventory_product_id: lot.product_id } : null);
  });
  const final = gauges.size ? settle(input, withGauges) : first;
  const lines = lotLines(final.allocations, lots);
  const taken = new Set([...plan.taken, ...plan.partial].map(item => item.ingredient_index));
  const reasons = new Map(plan.outside.map(item => [item.ingredient_index, item.reason]));
  const rows = ingredients.map((ingredient, index): UsedRow => {
    const applied = withGauges.has(index);
    const row = { index, name: ingredient.ingredient_name, quantity: scaled(ingredient, base, servings), unit: ingredient.unit ?? null,
      lines: lines.get(index) ?? [], ...(applied ? { choice: choices[index] } : {}) };
    const status = (): TakeRow['status'] => applied ? (row.lines.length ? 'corrected' : 'untouched')
      : final.outside_inventory.includes(index) ? 'untouched' : final.adjustments.some(item => item.ingredient_index === index) ? 'partial' : 'recipe';
    if (taken.has(index)) return { ...row, group: 'take', status: status() };
    if (isAlwaysAvailableIngredient(ingredient.ingredient_name)) return { ...row, group: 'none', reason: 'water', inStock: false };
    const related = relatedLots(ingredient, lots), reason = reasons.get(index);
    const unclear = reason === 'UNIT_UNKNOWN' || reason === 'UNIT_INCOMPATIBLE';
    const gauge = gauges.get(index)?.lot, lot = gauge && related.some(item => item.id === gauge.id) ? gauge : related[0];
    if (!isTraceUnit(ingredient.unit) && unclear && lot?.unit) return { ...row, group: 'ask', lot, before: before(index, lot), step: gaugeStep(lot.unit) };
    // An ingredient otherwise left untouched joins what is taken once a choice takes it from a lot.
    if (applied && row.lines.length) return { ...row, group: 'take', status: 'corrected' };
    const why: NoneReason = isTraceUnit(ingredient.unit) ? 'trace' : reason === 'QUANTITY_UNKNOWN' ? 'quantity' : unclear ? 'unit' : 'absent';
    return { ...row, group: 'none', reason: why, inStock: related.length > 0 };
  });
  return { rows, adjustments: final.adjustments, outside_inventory: final.outside_inventory, allocations: final.allocations, missing: final.missing };
}
