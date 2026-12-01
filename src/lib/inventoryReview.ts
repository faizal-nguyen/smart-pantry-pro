/**
 * V11-05 E8 — the plan of an inventory review, pure: the lots left, by location in the order of
 * « Mon stock », cut into segments of 20 that never span two locations (decided 2026-12-01: the PRP
 * allowed 100). The plan is frozen when the review starts: a lot added later is outside it, a lot
 * changed since is told apart and chosen again. Each segment is sent as one review_inventory.
 */
import { storageLocationKey, type WasteReason } from '@smart/shared';
import { groupByLocation, sortLots } from './stockOrder';

export const REVIEW_SEGMENT_SIZE = 20;

/** Where a review in progress is kept for its account (`v10-draft:`, cleared when another account signs in). */
export const reviewProgressKey = (owner: string): string => `v10-draft:${owner}:inventory-review`;

/** Whether a review is kept on this device for the account; its content is checked when it resumes. */
export function hasReviewInProgress(owner: string): boolean {
  try { return localStorage.getItem(reviewProgressKey(owner)) !== null; } catch { return false; }
}

export interface ReviewLot {
  id: string;
  product_id: string;
  quantity: number;
  unit: string | null;
  location: string | null;
  expiry_date: string | null;
  stock_version: number;
  product: { name: string; unit_type: string | null } | null;
  created_at?: string;
}
export interface PlannedLot { id: string; version: number }
export interface ReviewSegment {
  key: string;
  /** The location's key; null for « À ranger ». */
  location: string | null;
  label: string;
  /** Its place among the segments of its location (0 first). */
  index: number;
  /** The lots of its location, all segments together. */
  count: number;
  lots: PlannedLot[];
}
export interface ReviewPlan { segments: ReviewSegment[] }

export type ReviewChoice =
  | { action: 'keep'; location?: string }
  | { action: 'set_quantity'; quantity: number; unit: string; location?: string }
  | { action: 'consumed' }
  | { action: 'waste'; reason: WasteReason; whole_lot: true }
  | { action: 'waste'; reason: WasteReason; quantity: number; unit: string };
/** A choice, on the version of the lot it was made on. */
export interface ChosenLot { version: number; choice: ReviewChoice }
export type ChosenLots = Record<string, ChosenLot>;
export type ReviewItem = { id: string; expected_version: number } & ReviewChoice;

/** The lots left, by location then by name, cut into segments of `size` within each location. */
export function buildReviewPlan(lots: readonly ReviewLot[], size = REVIEW_SEGMENT_SIZE): ReviewPlan {
  const left = sortLots(lots.filter(lot => lot.quantity > 0), 'name', new Date());
  const segments = groupByLocation(left).flatMap(group => {
    const chunks = Array.from({ length: Math.ceil(group.lots.length / size) }, (_, index) => group.lots.slice(index * size, (index + 1) * size));
    return chunks.map((chunk, index): ReviewSegment => ({
      key: `${group.key ?? 'a-ranger'}:${index}`, location: group.key, label: group.label, index, count: group.lots.length,
      lots: chunk.map(lot => ({ id: lot.id, version: lot.stock_version })),
    }));
  });
  return { segments };
}

export interface ReviewLocation { key: string | null; label: string; lots: number; reviewed: number; segments: string[]; done: boolean }

/**
 * Each location of the plan, with what is reviewed: done when every segment is confirmed or has no lot left.
 * Its lots are those still in the stock: a lot gone since is not counted.
 */
export function reviewLocations(plan: ReviewPlan, confirmed: ReadonlySet<string>, gone: ReadonlySet<string>): ReviewLocation[] {
  const locations = new Map<string, ReviewLocation>();
  for (const segment of plan.segments) {
    const id = segment.location ?? '';
    const location = locations.get(id) ?? { key: segment.location, label: segment.label, lots: 0, reviewed: 0, segments: [], done: true };
    const live = segment.lots.filter(lot => !gone.has(lot.id));
    const settled = confirmed.has(segment.key) || live.length === 0;
    locations.set(id, { ...location, lots: location.lots + live.length, segments: [...location.segments, segment.key],
      reviewed: location.reviewed + (confirmed.has(segment.key) ? live.length : 0), done: location.done && settled });
  }
  return [...locations.values()];
}

/** The items of a segment, each on the version its choice was made on; null while a lot has no choice. Gone lots are left out. */
export function segmentItems(segment: ReviewSegment, chosen: ChosenLots, gone: ReadonlySet<string>): ReviewItem[] | null {
  const live = segment.lots.filter(lot => !gone.has(lot.id));
  if (live.some(lot => !chosen[lot.id])) return null;
  return live.map(lot => ({ id: lot.id, expected_version: chosen[lot.id].version, ...chosen[lot.id].choice }));
}

/**
 * « Le reste : j'en ai encore »: every lot of the segment without a choice is kept, on its planned version,
 * except the lots left out (gone, or told as changed since).
 */
export function keepRest(segment: ReviewSegment, chosen: ChosenLots, excluded: ReadonlySet<string>): ChosenLots {
  const rest = segment.lots.filter(lot => !chosen[lot.id] && !excluded.has(lot.id));
  return { ...chosen, ...Object.fromEntries(rest.map(lot => [lot.id, { version: lot.version, choice: { action: 'keep' } } satisfies ChosenLot])) };
}

export type Drift = { id: string; kind: 'changed' | 'moved'; lot: ReviewLot } | { id: string; kind: 'gone' };

/** The lots of a segment changed since their choice (or their plan): moved elsewhere, changed, or gone; in the segment's order. */
export function driftedLots(segment: ReviewSegment, chosen: ChosenLots, current: ReadonlyMap<string, ReviewLot>): Drift[] {
  return segment.lots.flatMap((planned): Drift[] => {
    const lot = current.get(planned.id);
    if (!lot) return [{ id: planned.id, kind: 'gone' }];
    const version = chosen[planned.id]?.version ?? planned.version;
    if (lot.stock_version === version) return [];
    return [{ id: planned.id, kind: movedFrom(segment, lot) ? 'moved' : 'changed', lot }];
  });
}

/** A lot now in another location than its segment's. */
const movedFrom = (segment: ReviewSegment, lot: ReviewLot) => storageLocationKey(lot.location) !== segment.location;

/** A copy of the plan whose lots carry the versions of the stock as read now (gone lots keep theirs). */
export function refreshPlan(plan: ReviewPlan, current: ReadonlyMap<string, ReviewLot>): ReviewPlan {
  return { segments: plan.segments.map(segment => ({ ...segment,
    lots: segment.lots.map(lot => ({ id: lot.id, version: current.get(lot.id)?.stock_version ?? lot.version })) })) };
}

/** The lots left that the plan does not hold: added since the review started. */
export function addedSince(plan: ReviewPlan, lots: readonly ReviewLot[]): ReviewLot[] {
  const planned = new Set(plan.segments.flatMap(segment => segment.lots.map(lot => lot.id)));
  return lots.filter(lot => lot.quantity > 0 && !planned.has(lot.id));
}
