import { z } from 'zod';
import { calendarDaysUntil } from './calendar.js';
import { convertQuantityOrNull, describeUnit } from './quantities.js';

/**
 * V11-05 E7: what the shopping list proposes, computed without writing anything.
 * - Restock (D5): a followed product (a staple, or a threshold) below its threshold. The deficit up
 *   to the threshold is proposed, never the threshold. Lots of unverified quantity are counted, and
 *   the proposal says so (decided 2026-12-01). A use-by date passed: the lot is not counted. A
 *   best-before or unknown date passed, or a lot that does not convert to the threshold's unit:
 *   the proposal is « to verify », without an amount. An empty lot never blocks anything.
 * - Frequent purchases (D10): products put away at least twice (two storings not undone) in 60 days.
 * A product already on the list, to buy or to put away, is never proposed.
 */

export interface SuggestionSetting {
  product_id: string;
  product_name: string;
  /** The product's unit, for lots and rows without one. */
  unit_type: string | null;
  is_staple: boolean;
  min_quantity: number | null;
  min_unit: string | null;
}

export interface SuggestionLot {
  product_id: string;
  quantity: number;
  unit: string | null;
  unit_type?: string | null;
  expiry_date: string | null;
  date_kind: 'use_by' | 'best_before' | 'unknown';
  quantity_quality: 'measured' | 'estimated' | 'unknown';
  created_at?: string | null;
  /** The lot's version: grows with every change of the lot. */
  stock_version?: number | null;
}

export interface SuggestionShoppingRow {
  product_id: string;
  quantity: number;
  unit: string | null;
  unit_type?: string | null;
  is_purchased: boolean;
}

/** A line of the list put away in the stock (a transfer_shopping movement). */
export interface StoringMovement {
  command_id: string;
  /** The list row, kept when it is put away again after an undo. */
  shopping_id: string;
  product_id: string;
  created_at: string;
  /** The row as it was listed. */
  quantity: number | null;
  unit: string | null;
  /** What was put away. */
  delta: number;
  delta_unit: string | null;
}

export type RestockVerifyReason = 'past_date' | 'unit';

export interface RestockSuggestion {
  productId: string;
  name: string;
  /** deficit: below the threshold; missing: a staple without threshold none is left of; verify: no amount can be told. */
  kind: 'deficit' | 'missing' | 'verify';
  /** The amount proposed, or null when it is to type. */
  quantity: number | null;
  unit: string | null;
  /** What was counted, in the threshold's unit (null without threshold). */
  counted: number | null;
  threshold: { quantity: number; unit: string } | null;
  /** Counted lots of unverified quantity lowered the deficit. */
  unverified: boolean;
  reason: RestockVerifyReason | null;
  /** Lots past their use-by date, left out of the count. */
  expiredUseBy: number;
  /** Grows with any change of the product's lots (a refill, a use, a new lot): a dismissal compares it. */
  mark: number;
}

export type RestockNeed =
  | (Omit<RestockSuggestion, 'kind'> & { kind: RestockSuggestion['kind'] | 'enough' });

const EPSILON = 1e-9;
const DAY = 86_400_000;
const round9 = (value: number) => Math.round(value * 1e9) / 1e9;
const time = (value: string | null | undefined) => (value ? Date.parse(value) : Number.NaN);
/** A unit as written, or null when blank: a blank unit is the product's. */
const named = (unit: string | null | undefined) => unit?.trim() || null;

/** A setting the list follows: a staple, or a threshold. */
export function isFollowed(setting: Pick<SuggestionSetting, 'is_staple' | 'min_quantity' | 'min_unit'>): boolean {
  return setting.is_staple || (setting.min_quantity != null && !!setting.min_unit);
}

/** Pieces and packages are bought whole; masses and volumes as they are. */
function proposedAmount(deficit: number, unit: string): number {
  const dimension = describeUnit(unit)?.dimension;
  return dimension === 'mass' || dimension === 'volume' ? round9(deficit) : Math.ceil(deficit - EPSILON);
}

interface LotCount { counted: number; unverified: number; usable: number; blocking: RestockVerifyReason | null; expiredUseBy: number }

/** The lots of one product, counted in a unit (or only told apart when there is none). */
function countLots(lots: readonly SuggestionLot[], unit: string | null, now: Date): LotCount {
  const result: LotCount = { counted: 0, unverified: 0, usable: 0, blocking: null, expiredUseBy: 0 };
  for (const lot of lots) {
    if (!(lot.quantity > 0)) continue;
    const days = calendarDaysUntil(lot.expiry_date, now);
    if (days !== null && days < 0) {
      if (lot.date_kind === 'use_by') result.expiredUseBy++;
      else result.blocking ??= 'past_date';
      continue;
    }
    result.usable++;
    if (unit === null) continue;
    const amount = convertQuantityOrNull(lot.quantity, named(lot.unit) ?? named(lot.unit_type), unit);
    if (amount === null) { result.blocking ??= 'unit'; continue; }
    result.counted = round9(result.counted + amount);
    if (lot.quantity_quality !== 'measured') result.unverified = round9(result.unverified + amount);
  }
  return result;
}

/** The last line put away of each product, undone storings left out. */
export function lastStoredAtByProduct(storings: readonly StoringMovement[], undone: ReadonlySet<string>): Map<string, string> {
  const last = new Map<string, string>();
  for (const movement of storings) {
    if (undone.has(movement.command_id)) continue;
    const known = last.get(movement.product_id);
    if (!known || time(movement.created_at) > time(known)) last.set(movement.product_id, movement.created_at);
  }
  return last;
}

/** The last line put away of a product: its listed amount, else what was stored. */
function lastStoredAmount(storings: readonly StoringMovement[], undone: ReadonlySet<string>, product: string): { quantity: number; unit: string } | null {
  const last = storings.filter(item => item.product_id === product && !undone.has(item.command_id))
    .sort((a, b) => time(b.created_at) - time(a.created_at))[0];
  if (!last) return null;
  if (last.quantity != null && last.quantity > 0 && named(last.unit)) return { quantity: last.quantity, unit: named(last.unit)! };
  return last.delta > 0 && named(last.delta_unit) ? { quantity: last.delta, unit: named(last.delta_unit)! } : null;
}

interface NeedInput {
  setting: SuggestionSetting;
  lots: readonly SuggestionLot[];
  storings?: readonly StoringMovement[];
  undone?: ReadonlySet<string>;
  now: Date;
}

function need({ setting, lots, storings = [], undone = new Set(), now }: NeedInput): RestockNeed {
  const own = lots.filter(lot => lot.product_id === setting.product_id);
  const mark = own.reduce((sum, lot) => sum + (lot.stock_version ?? 0) + 1, 0);
  const base = { productId: setting.product_id, name: setting.product_name, mark };
  if (setting.min_quantity != null && setting.min_unit) {
    const unit = setting.min_unit, threshold = { quantity: setting.min_quantity, unit };
    const count = countLots(own, unit, now);
    const deficit = round9(setting.min_quantity - count.counted);
    const shared = { ...base, unit, counted: count.counted, threshold, expiredUseBy: count.expiredUseBy };
    if (deficit <= EPSILON) return { ...shared, kind: 'enough', quantity: null, unverified: false, reason: null };
    if (count.blocking) return { ...shared, kind: 'verify', quantity: null, unverified: false, reason: count.blocking };
    const quantity = proposedAmount(deficit, unit);
    // Said only when the unverified lots change what is proposed (an amount rounded up may not move).
    const unverified = count.unverified > EPSILON && proposedAmount(round9(deficit + count.unverified), unit) !== quantity;
    return { ...shared, kind: 'deficit', quantity, unverified, reason: null };
  }
  const count = countLots(own, null, now);
  const shared = { ...base, counted: null, threshold: null, unverified: false, expiredUseBy: count.expiredUseBy };
  if (count.usable > 0) return { ...shared, kind: 'enough', quantity: null, unit: null, reason: null };
  if (count.blocking) return { ...shared, kind: 'verify', quantity: null, unit: lotUnit(own, setting), reason: count.blocking };
  const last = lastStoredAmount(storings, undone, setting.product_id);
  return { ...shared, kind: 'missing', quantity: last?.quantity ?? null, unit: last?.unit ?? lotUnit(own, setting), reason: null };
}

/** The unit of the product's latest lot, else the product's. */
function lotUnit(lots: readonly SuggestionLot[], setting: SuggestionSetting): string | null {
  const latest = [...lots].sort((a, b) => (time(b.created_at) || 0) - (time(a.created_at) || 0))[0];
  return named(latest?.unit) ?? named(latest?.unit_type) ?? named(setting.unit_type);
}

export interface RestockInput {
  settings: readonly SuggestionSetting[];
  lots: readonly SuggestionLot[];
  shopping: readonly SuggestionShoppingRow[];
  storings: readonly StoringMovement[];
  undone: ReadonlySet<string>;
  now: Date;
}

/** The followed products the list proposes to restock, by name. */
export function restockSuggestions({ settings, lots, shopping, storings, undone, now }: RestockInput): RestockSuggestion[] {
  const listed = new Set(shopping.map(row => row.product_id));
  return settings.filter(isFollowed).filter(setting => !listed.has(setting.product_id))
    .map(setting => need({ setting, lots, storings, undone, now }))
    .filter((item): item is RestockSuggestion => item.kind !== 'enough')
    .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
}

/**
 * One product's need, for « Ajouter aux courses » from the stock: what is already listed (to buy or to
 * put away, in the threshold's unit) is deducted from the amount proposed.
 */
export function restockNeed(input: NeedInput & { shopping: readonly SuggestionShoppingRow[] }): RestockNeed & { listed: number; listedOther: boolean; proposed: number | null } {
  const result = need(input);
  const unit = input.setting.min_unit;
  const rows = input.shopping.filter(row => row.product_id === input.setting.product_id);
  const amounts = unit ? rows.map(row => convertQuantityOrNull(row.quantity, named(row.unit) ?? named(row.unit_type), unit)) : [];
  const listed = round9(amounts.reduce<number>((sum, amount) => sum + (amount ?? 0), 0));
  // A listed row in a unit that does not convert is not deducted: the dialog says so.
  const listedOther = amounts.some(amount => amount === null);
  // Rounded once, from the raw deficit: what is listed is taken off before rounding up.
  const rest = result.threshold && result.counted != null ? round9(result.threshold.quantity - result.counted - listed) : 0;
  const proposed = result.kind === 'deficit' && unit ? (rest > EPSILON ? proposedAmount(rest, unit) : 0) : result.kind === 'missing' ? result.quantity : null;
  return { ...result, listed, listedOther, proposed };
}

export interface FrequentPurchase { productId: string; count: number; lastStoredAt: string; quantity: number | null; unit: string | null }

export interface FrequentInput {
  storings: readonly StoringMovement[];
  undone: ReadonlySet<string>;
  /** Products with a setting: the restock follows them. */
  followed: ReadonlySet<string>;
  shopping: readonly SuggestionShoppingRow[];
  now: Date;
  windowDays?: number;
  minCount?: number;
  /** Days after a storing before the product is proposed again. */
  restDays?: number;
}

/** D10: products put away in at least two storings not undone in the window, by count then by product. */
export function frequentPurchases({ storings, undone, followed, shopping, now, windowDays = 60, minCount = 2, restDays = 3 }: FrequentInput): FrequentPurchase[] {
  const since = now.getTime() - windowDays * DAY, rested = now.getTime() - restDays * DAY;
  const listed = new Set(shopping.map(row => row.product_id));
  const counted = storings.filter(item => !undone.has(item.command_id) && time(item.created_at) >= since);
  const byProduct = new Map<string, StoringMovement[]>();
  for (const item of counted) byProduct.set(item.product_id, [...(byProduct.get(item.product_id) ?? []), item]);
  const result: FrequentPurchase[] = [];
  for (const [productId, items] of byProduct) {
    // A line put away again after an undo is in one storing not undone: commands are counted, not lines.
    const count = new Set(items.map(item => item.command_id)).size;
    if (count < minCount || followed.has(productId) || listed.has(productId)) continue;
    const last = [...items].sort((a, b) => time(b.created_at) - time(a.created_at))[0];
    if (time(last.created_at) > rested) continue;
    const amount = lastStoredAmount(items, undone, productId);
    result.push({ productId, count, lastStoredAt: last.created_at, quantity: amount?.quantity ?? null, unit: amount?.unit ?? null });
  }
  return result.sort((a, b) => b.count - a.count || a.productId.localeCompare(b.productId));
}

/** What a dismissal keeps: the last storing read on the server then, and the stock counted then. */
export interface Dismissal { storedAt: string | null; counted: number | null; mark?: number | null }
export type Dismissals = Record<string, Dismissal>;

const buildDismissalsSchema = () => z.record(z.string().uuid(),
  z.object({ storedAt: z.string().nullable(), counted: z.number().nullable(), mark: z.number().nullable().optional() }).strict());
let dismissalsSchema: ReturnType<typeof buildDismissalsSchema> | null = null;
/**
 * What the device keeps for dismissals, checked: anything else reads as null (none kept). The schema
 * is built on first use: nothing runs when the shared package loads, so this module stays out of the
 * chunks that never read it.
 */
export function parseDismissals(value: unknown): Dismissals | null {
  dismissalsSchema ??= buildDismissalsSchema();
  const result = dismissalsSchema.safeParse(value);
  // As Dismissals: a compiler without strict null checks reads the inferred fields as optional.
  return result.success ? result.data as Dismissals : null;
}

/**
 * A dismissed proposal stays away until a later storing of the product (both dates read on the
 * server, never the device's clock), until the stock counted grows (stock added without the list),
 * or until the product's lots change at all (their versions). A storing that left the window, or was
 * undone, brings nothing back.
 */
export function isDismissed(entry: Dismissal | undefined, lastStoredAt: string | null | undefined, counted: number | null, mark?: number | null): boolean {
  if (!entry) return false;
  if (lastStoredAt && (!entry.storedAt || time(lastStoredAt) > time(entry.storedAt))) return false;
  if (counted != null && entry.counted != null && counted > entry.counted + EPSILON) return false;
  // Any change of the product's lots since (refilled and emptied out of the list, say) brings it back.
  if (mark != null && entry.mark != null && mark > entry.mark) return false;
  return true;
}
