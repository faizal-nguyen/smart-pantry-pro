/**
 * V11-05 E4 (D1, decided 2026-12-01) — the conservation marker of a lot: a range of days to check it
 * around, computed when read, never written as a date. It is an estimation: it does not certify the
 * state of a lot, and the label on its pack prevails. Pure: « Mon stock » computes it; V11-02 and
 * V11-04 may call it later.
 *
 * In this order (PRP V11-05, section 9):
 * - a date written on the lot prevails: no marker;
 * - notes asking for a conservation check, a product whose marker is hidden, a lot « À ranger » or in
 *   a place of another kind: no marker;
 * - an opened lot starts from its opening: the account's own duration after opening first, else the
 *   reference's; none known, no marker. In the freezer no source gives one: no marker (review 2026-12-01);
 * - otherwise from the day it entered its kind of place (stored_since); a lot from before E4 starts
 *   from the day it was added (« si non ouvert »), never in the freezer (its freezing day is unknown).
 */
import { calendarDate } from './calendar.js';
import { conservationReviewRequired } from './stock-conservation.js';
import type { StorageLocationKind } from './storage-locations.js';
import {
  CONSERVATION_GUIDE_VERSION, CONSERVATION_SOURCES, conservationEntryFor,
  type ConservationPlace, type ConservationSource, type ConservationSpan, type ConservationUnit,
} from './conservation-guide.js';

export interface HintLot {
  expiry_date?: string | null;
  opened_at?: string | null;
  stored_since?: string | null;
  created_at?: string | null;
  notes?: string | null;
  product?: { name?: string | null } | null;
}
export interface HintSettings { opened_shelf_life_days?: number | null; conservation_hidden?: boolean | null }
export type HintStartKind = 'opened' | 'stored' | 'added';
export type HintState = 'opened' | 'unopened' | 'if_unopened';
export interface ConservationHint {
  /** The first and last day of the range (YYYY-MM-DD, calendar of Paris). */
  from: string;
  to: string;
  start: { date: string; kind: HintStartKind };
  state: HintState;
  place: ConservationPlace;
  duration: { min: number; max: number; unit: ConservationUnit };
  /** Null for the account's own duration after opening. */
  source: (ConservationSource & { line: string }) | null;
  entry: { id: string; label: string } | null;
  version: string;
}

const day = (value: string | null | undefined) => (value ? calendarDate(value) : null);

/** A calendar day plus a duration; a month ends on its last day (31 January plus a month: 28 February). */
export function addConservationSpan(date: string, amount: number, unit: ConservationUnit): string {
  const [year, month, dayOfMonth] = date.split('-').map(Number);
  if (unit !== 'month') return new Date(Date.UTC(year, month - 1, dayOfMonth + amount * (unit === 'week' ? 7 : 1))).toISOString().slice(0, 10);
  const last = new Date(Date.UTC(year, month - 1 + amount + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month - 1 + amount, Math.min(dayOfMonth, last))).toISOString().slice(0, 10);
}

function hint(start: { date: string; kind: HintStartKind }, state: HintState, place: ConservationPlace,
  duration: { min: number; max: number; unit: ConservationUnit }, span: ConservationSpan | null,
  entry: { id: string; label: string } | null): ConservationHint {
  return {
    from: addConservationSpan(start.date, duration.min, duration.unit), to: addConservationSpan(start.date, duration.max, duration.unit),
    start, state, place, duration: { min: duration.min, max: duration.max, unit: duration.unit }, entry, version: CONSERVATION_GUIDE_VERSION,
    source: span ? { ...CONSERVATION_SOURCES[span.source], line: span.line } : null,
  };
}

export function conservationHint(lot: HintLot, context: { locationKind: StorageLocationKind | null; settings?: HintSettings | null }): ConservationHint | null {
  if (lot.expiry_date || conservationReviewRequired(lot.notes) || context.settings?.conservation_hidden) return null;
  const kind = context.locationKind;
  if (!kind || kind === 'other') return null;
  const place: ConservationPlace = kind;
  const found = conservationEntryFor(lot.product?.name);
  const entry = found ? { id: found.id, label: found.label } : null;
  const spans = found?.places[place];
  const opened = day(lot.opened_at);
  if (opened && place === 'freezer') return null;
  if (opened) {
    const own = context.settings?.opened_shelf_life_days;
    if (own && own > 0) return hint({ date: opened, kind: 'opened' }, 'opened', place, { min: own, max: own, unit: 'day' }, null, entry);
    const span = spans?.opened;
    return span ? hint({ date: opened, kind: 'opened' }, 'opened', place, span, span, entry) : null;
  }
  const span = spans?.unopened;
  if (!span) return null;
  const stored = day(lot.stored_since);
  if (stored) return hint({ date: stored, kind: 'stored' }, 'unopened', place, span, span, entry);
  const added = place === 'freezer' ? null : day(lot.created_at);
  return added ? hint({ date: added, kind: 'added' }, 'if_unopened', place, span, span, entry) : null;
}
