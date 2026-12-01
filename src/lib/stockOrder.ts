/**
 * V11-05 E5 — the order of « Mon stock » and its groups by location. Pure: the page sorts and
 * groups the lots it shows; nothing is written. « À utiliser en premier » is the default
 * (decided 2026-11-30). V11-05 E4: a lot without a date takes the start of its conservation
 * marker, an estimation, in that order and in « À utiliser bientôt »; a written date always prevails.
 */
import { APP_LOCALE, BASE_STORAGE_LOCATIONS, baseStorageLocation, calendarDaysUntil, storageLocationKey } from '@smart/shared';

export type StockSort = 'use_first' | 'recent' | 'name' | 'updated' | 'location';
export const STOCK_SORTS: ReadonlyArray<{ value: StockSort; label: string }> = [
  { value: 'use_first', label: 'À utiliser en premier' },
  { value: 'recent', label: 'Derniers ajoutés' },
  { value: 'name', label: 'Nom' },
  { value: 'updated', label: 'Dernière modification' },
  { value: 'location', label: 'Emplacement' },
];
export const DEFAULT_STOCK_SORT: StockSort = 'use_first';

export function isStockSort(value: unknown): value is StockSort {
  return STOCK_SORTS.some(sort => sort.value === value);
}

interface SortableLot {
  id: string;
  quantity?: number;
  expiry_date?: string | null;
  created_at?: string;
  updated_at?: string;
  location?: string | null;
  product?: { name?: string | null } | null;
}

const nameOf = (lot: SortableLot) => lot.product?.name ?? '';
const byName = (a: SortableLot, b: SortableLot) =>
  nameOf(a).localeCompare(nameOf(b), APP_LOCALE, { sensitivity: 'base' }) || a.id.localeCompare(b.id);
const time = (value: string | undefined) => (value ? Date.parse(value) : Number.NEGATIVE_INFINITY) || Number.NEGATIVE_INFINITY;
/** Unknown values go last whatever the direction. */
const ascending = (a: number | null, b: number | null) => (a === b ? 0 : a === null ? 1 : b === null ? -1 : a - b);
/** A lot with nothing left has nothing to use first. */
const emptyLast = (a: SortableLot, b: SortableLot) => Number(a.quantity === 0) - Number(b.quantity === 0);

/** Base locations first in their order (0 to 2), any other location after (3), no location last (4). */
function locationRank(location: string | null | undefined): number {
  const key = storageLocationKey(location);
  if (!key) return BASE_STORAGE_LOCATIONS.length + 1;
  const base = baseStorageLocation(location);
  return base ? BASE_STORAGE_LOCATIONS.indexOf(base) : BASE_STORAGE_LOCATIONS.length;
}
const locationLabel = (location: string | null | undefined) => baseStorageLocation(location)?.name ?? location?.trim() ?? '';
const byLocation = (a: SortableLot, b: SortableLot) =>
  locationRank(a.location) - locationRank(b.location)
  || locationLabel(a.location).localeCompare(locationLabel(b.location), APP_LOCALE, { sensitivity: 'base' });

/** The days until a lot is to be used: its written date, else the start of its marker (estimated). */
function daysToUse(lot: SortableLot, now: Date, estimate?: string | null): { days: number | null; estimated: number } {
  if (lot.expiry_date) return { days: calendarDaysUntil(lot.expiry_date, now), estimated: 0 };
  return { days: calendarDaysUntil(estimate ?? null, now), estimated: 1 };
}

/** « À utiliser bientôt »: a lot still there whose date, or the start of its marker, is within 7 days (past ones included). */
export const USE_SOON_DAYS = 7;
export function isUseSoon(lot: Pick<SortableLot, 'expiry_date' | 'quantity'>, now: Date, estimate?: string | null): boolean {
  if (!(Number(lot.quantity) > 0)) return false;
  const { days } = daysToUse(lot as SortableLot, now, estimate);
  return days !== null && days <= USE_SOON_DAYS;
}

/**
 * A sorted copy of the lots; ties are broken by name, then by id, so the order never jumps.
 * `estimate` gives the start of a lot's conservation marker (none for a lot with a written date).
 */
export function sortLots<T extends SortableLot>(lots: readonly T[], sort: StockSort, now: Date, estimate?: (lot: T) => string | null): T[] {
  const toUse = (lot: T) => daysToUse(lot, now, estimate?.(lot));
  const compare: Record<StockSort, (a: T, b: T) => number> = {
    use_first: (a, b) => {
      const first = toUse(a), second = toUse(b);
      return emptyLast(a, b) || ascending(first.days, second.days) || first.estimated - second.estimated;
    },
    recent: (a, b) => time(b.created_at) - time(a.created_at),
    name: () => 0,
    updated: (a, b) => time(b.updated_at) - time(a.updated_at),
    location: byLocation,
  };
  return [...lots].sort((a, b) => (compare[sort](a, b) || byName(a, b)));
}

export interface LotGroup<T> {
  /** The location's key; null for the lots without location. */
  key: string | null;
  label: string;
  lots: T[];
}

/**
 * The lots by location, each group keeping the lots' order: base locations first, then the
 * others by name, then « À ranger » for the lots without location.
 */
export function groupByLocation<T extends Pick<SortableLot, 'location'>>(lots: readonly T[]): Array<LotGroup<T>> {
  const groups = new Map<string | null, LotGroup<T>>();
  for (const lot of lots) {
    const key = storageLocationKey(lot.location);
    const group = groups.get(key) ?? { key, label: key ? locationLabel(lot.location) : 'À ranger', lots: [] };
    group.lots.push(lot);
    groups.set(key, group);
  }
  const rank = (group: LotGroup<T>) => locationRank(group.key ? group.lots[0].location : null);
  return [...groups.values()].sort((a, b) =>
    rank(a) - rank(b) || a.label.localeCompare(b.label, APP_LOCALE, { sensitivity: 'base' }));
}
