/**
 * V11-05 E8 — an inventory review in progress, kept on this device for its account (`v10-draft:`,
 * cleared when another account signs in). The plan is frozen when the review starts. A segment's
 * command is kept before it is sent: a lost reply is settled by its receipt when the review resumes
 * (sent again only when the server never had it; taken back to review when it was undone since).
 * Abandoning writes nothing for the lots not confirmed.
 */
import { z } from 'zod';
import { StockCommandSchema, WasteReasonSchema, type StockCommand, type StockCommandResult } from '@smart/shared';
import { supabase } from '@/integrations/supabase/client';
import { ApiError } from '@/lib/api';
import {
  buildReviewPlan, driftedLots, keepRest, refreshPlan, reviewProgressKey, segmentItems, type ChosenLots, type ReviewChoice, type ReviewLot, type ReviewPlan, type ReviewSegment,
} from '@/lib/inventoryReview';
import { executeStockCommand, getStockCommandResult, undoStockCommand } from './stockCommands';
import { isRolledBackRefusal } from './stockCommandRefusal';

/** A choice as ReviewChoice types it: a loss names the whole lot, or its amount with its unit. */
const ChoiceSchema = z.union([
  z.object({ action: z.literal('keep'), location: z.string().min(1).max(100).optional() }).strict(),
  z.object({ action: z.literal('set_quantity'), quantity: z.number().finite().nonnegative(), unit: z.string().min(1).max(40), location: z.string().min(1).max(100).optional() }).strict(),
  z.object({ action: z.literal('consumed') }).strict(),
  z.object({ action: z.literal('waste'), reason: WasteReasonSchema, whole_lot: z.literal(true) }).strict(),
  z.object({ action: z.literal('waste'), reason: WasteReasonSchema, quantity: z.number().finite().positive(), unit: z.string().min(1).max(40) }).strict(),
]);
const DriftSchema = z.object({ kind: z.enum(['changed', 'moved', 'gone']), quantity: z.number().optional(), unit: z.string().nullable().optional(), location: z.string().nullable().optional() }).strict();
export const ReviewProgressSchema = z.object({
  owner: z.string().uuid(),
  started_at: z.string(),
  plan: z.object({ segments: z.array(z.object({
    key: z.string(), location: z.string().nullable(), label: z.string(), index: z.number().int(), count: z.number().int(),
    lots: z.array(z.object({ id: z.string().uuid(), version: z.number().int().nonnegative() }).strict()),
  }).strict()) }).strict(),
  chosen: z.record(z.string().uuid(), z.object({ version: z.number().int().nonnegative(), choice: ChoiceSchema }).strict()),
  confirmed: z.record(z.string(), z.object({ command_id: z.string().uuid() }).strict()),
  pending: z.object({ segment: z.string(), command: StockCommandSchema }).strict().nullable(),
  drifts: z.record(z.string().uuid(), DriftSchema),
}).strict();
export type ReviewProgress = z.infer<typeof ReviewProgressSchema>;
export type ReviewDrift = z.infer<typeof DriftSchema>;

const PAGE = 1000;
const LOT_COLUMNS = 'id,product_id,quantity,unit,location,expiry_date,stock_version,created_at,product:products(name,unit_type)';
const keyOf = reviewProgressKey;

export function readReviewProgress(owner: string): ReviewProgress | null {
  let raw: string | null;
  try { raw = localStorage.getItem(keyOf(owner)); } catch { throw new Error('L’inventaire en cours ne peut pas être relu sur cet appareil.'); }
  if (raw === null) return null;
  let value: unknown;
  try { value = JSON.parse(raw); } catch { value = null; }
  const parsed = ReviewProgressSchema.safeParse(value);
  if (!parsed.success || parsed.data.owner !== owner) throw new Error('L’inventaire en cours ne peut pas être relu.');
  return parsed.data;
}

/** Writes the progress, and reads it back: a progress that cannot be kept stops before anything is sent. */
export function writeReviewProgress(owner: string, progress: ReviewProgress | null): void {
  try {
    if (progress === null) { localStorage.removeItem(keyOf(owner)); return; }
    const text = JSON.stringify(ReviewProgressSchema.parse(progress));
    localStorage.setItem(keyOf(owner), text);
    if (localStorage.getItem(keyOf(owner)) !== text) throw new Error('read back');
  } catch { throw new Error('Impossible de conserver l’inventaire sur cet appareil. Aucun lot n’a été modifié.'); }
}

type LotRow = ReviewLot & { product: ReviewLot['product'] | ReviewLot['product'][] };
const asLot = (row: LotRow): ReviewLot => ({ ...row, quantity: Number(row.quantity), stock_version: Number(row.stock_version),
  product: Array.isArray(row.product) ? row.product[0] ?? null : row.product });

/**
 * Every lot of the account, page after page until an empty one: a stock beyond one page is read whole.
 * A lot added during the read can shift the pages: a lot read twice is kept once.
 */
export async function readReviewLots(owner: string): Promise<ReviewLot[]> {
  const rows = new Map<string, ReviewLot>();
  // Each page starts after the rows received, never after a full page: a server that caps a page skips nothing.
  for (let offset = 0; ;) {
    const { data, error } = await supabase.from('inventory').select(LOT_COLUMNS).eq('user_id', owner).order('id').range(offset, offset + PAGE - 1);
    if (error) throw new Error('Le stock ne peut pas être lu pour l’inventaire. Réessaie.');
    const page = ((data ?? []) as unknown as LotRow[]).map(asLot);
    if (!page.length) return [...rows.values()];
    for (const lot of page) rows.set(lot.id, lot);
    offset += page.length;
  }
}

async function readLotsById(owner: string, ids: string[]): Promise<Map<string, ReviewLot>> {
  const { data, error } = await supabase.from('inventory').select(LOT_COLUMNS).eq('user_id', owner).in('id', ids);
  if (error) throw new Error('Ces lots ne peuvent pas être relus. Réessaie.');
  return new Map(((data ?? []) as unknown as LotRow[]).map(asLot).map(lot => [lot.id, lot]));
}

export async function startReview(owner: string): Promise<ReviewProgress> {
  const lots = await readReviewLots(owner);
  const progress: ReviewProgress = { owner, started_at: new Date().toISOString(), plan: buildReviewPlan(lots), chosen: {}, confirmed: {}, pending: null, drifts: {} };
  writeReviewProgress(owner, progress);
  return progress;
}

const segmentOf = (progress: ReviewProgress, key: string) => {
  const segment = progress.plan.segments.find(item => item.key === key);
  if (!segment) throw new Error('Ce segment n’est plus dans l’inventaire.');
  return segment;
};
export const goneLots = (progress: ReviewProgress) => new Set(Object.entries(progress.drifts).filter(([, drift]) => drift.kind === 'gone').map(([id]) => id));

/** The choice for one lot, on the version of the plan (the stock as read last); its drift is settled by it. */
export function chooseLot(owner: string, progress: ReviewProgress, lotId: string, choice: ReviewChoice | null): ReviewProgress {
  const planned = progress.plan.segments.flatMap(segment => segment.lots).find(lot => lot.id === lotId);
  if (!planned) throw new Error('Ce lot n’est plus dans l’inventaire.');
  const chosen = { ...progress.chosen } as ChosenLots;
  if (choice) chosen[lotId] = { version: planned.version, choice }; else delete chosen[lotId];
  const { [lotId]: _settled, ...drifts } = progress.drifts;
  const next: ReviewProgress = { ...progress, chosen: chosen as ReviewProgress['chosen'], drifts: progress.drifts[lotId]?.kind === 'gone' ? progress.drifts : drifts };
  writeReviewProgress(owner, next);
  return next;
}

/**
 * « Le reste : j'en ai encore » for a segment. A lot told as changed since is left out: it asks for a
 * choice of its own.
 */
export function chooseLots(owner: string, progress: ReviewProgress, key: string, _rest: 'keep-rest'): ReviewProgress {
  const told = new Set(Object.keys(progress.drifts));
  const next = { ...progress, chosen: keepRest(segmentOf(progress, key), progress.chosen as ChosenLots, told) as ReviewProgress['chosen'] };
  writeReviewProgress(owner, next);
  return next;
}

/**
 * The lots of a segment changed since their choice (or the plan) lose their choice and are told; the plan
 * follows the stock as read now. The other choices are kept.
 */
function withDrifts(progress: ReviewProgress, segment: ReviewSegment, current: ReadonlyMap<string, ReviewLot>): { next: ReviewProgress; count: number } {
  const drifts = driftedLots(segment, progress.chosen as ChosenLots, current);
  const changed = new Set(drifts.map(drift => drift.id));
  const next: ReviewProgress = { ...progress, plan: refreshPlan(progress.plan, current) as ReviewPlan,
    chosen: Object.fromEntries(Object.entries(progress.chosen).filter(([id]) => !changed.has(id))),
    drifts: { ...progress.drifts, ...Object.fromEntries(drifts.map(drift => [drift.id, drift.kind === 'gone' ? { kind: 'gone' as const }
      : { kind: drift.kind, quantity: drift.lot.quantity, unit: drift.lot.unit ?? drift.lot.product?.unit_type ?? null, location: drift.lot.location }])) } };
  return { next, count: drifts.length };
}

/** The progress as kept now: an action that waited on the network starts again from it, not from its snapshot. */
const latestOf = (owner: string, fallback: ReviewProgress) => readReviewProgress(owner) ?? fallback;

export interface OpenedSegment { progress: ReviewProgress; lots: Map<string, ReviewLot>; reopened: boolean }

/**
 * The lots of a segment as they are now, to show it. A segment not yet sent is checked against them: a lot
 * changed since the plan (or its choice) is told before anything is sent. A confirmed segment is checked
 * against its receipt: undone since (on another device), it comes back to review (`reopened`).
 */
export async function refreshSegment(owner: string, progress: ReviewProgress, key: string): Promise<OpenedSegment> {
  const segment = segmentOf(progress, key), done = progress.confirmed[key];
  const [lots, receipt] = await Promise.all([readLotsById(owner, segment.lots.map(lot => lot.id)),
    done ? getStockCommandResult(done.command_id, owner) : Promise.resolve(null)]);
  const latest = latestOf(owner, progress);
  if (latest.pending?.segment === key) return { progress: latest, lots, reopened: false };
  if (latest.confirmed[key]) {
    if (!receipt?.reversed_by_command_id || latest.confirmed[key].command_id !== done?.command_id) return { progress: latest, lots, reopened: false };
    const next = backToReview(latest, key, lots);
    writeReviewProgress(owner, next);
    return { progress: next, lots, reopened: true };
  }
  const { next, count } = withDrifts(latest, segmentOf(latest, key), lots);
  if (!count) return { progress: latest, lots, reopened: false };
  writeReviewProgress(owner, next);
  return { progress: next, lots, reopened: false };
}

/**
 * A command refused with its rollback: nothing waits any more, written first. On a conflict, the lots of
 * the segment are read again: only those changed since lose their choice, and are told.
 */
async function settleRefusal(owner: string, progress: ReviewProgress, segment: ReviewSegment, failure: unknown): Promise<never> {
  const cleared: ReviewProgress = { ...progress, pending: null };
  writeReviewProgress(owner, cleared);
  if (!(failure instanceof ApiError && failure.code === 'CONFLICT')) throw failure;
  const lots = await readLotsById(owner, segment.lots.map(lot => lot.id));
  const { next, count } = withDrifts(latestOf(owner, cleared), segment, lots);
  writeReviewProgress(owner, next);
  if (!count) throw new Error('Le stock a changé pendant l’envoi : vérifie ce segment, puis confirme de nouveau.');
  throw new Error(count === 1 ? 'Un lot a changé depuis : vérifie-le, puis confirme de nouveau.'
    : `${count} lots ont changé depuis : vérifie-les, puis confirme de nouveau.`);
}

const confirm = (progress: ReviewProgress, key: string, commandId: string): ReviewProgress =>
  ({ ...progress, pending: null, confirmed: { ...progress.confirmed, [key]: { command_id: commandId } } });

/** The segment back to review: its choices cleared, its lots on the versions of the stock as read now. */
function backToReview(progress: ReviewProgress, key: string, versions: Map<string, ReviewLot>): ReviewProgress {
  const segment = segmentOf(progress, key), ids = new Set(segment.lots.map(lot => lot.id));
  const { [key]: _undone, ...confirmed } = progress.confirmed;
  return { ...progress, pending: null, confirmed, plan: refreshPlan(progress.plan, versions) as ReviewPlan,
    chosen: Object.fromEntries(Object.entries(progress.chosen).filter(([id]) => !ids.has(id))) };
}

/** Sends a segment as one review_inventory, its command kept first. */
export async function sendSegment(owner: string, progress: ReviewProgress, key: string): Promise<{ progress: ReviewProgress; result: StockCommandResult }> {
  if (progress.pending) throw new Error('Un segment attend encore sa confirmation : reprends l’inventaire pour la vérifier.');
  const segment = segmentOf(progress, key);
  const items = segmentItems(segment, progress.chosen as ChosenLots, goneLots(progress));
  if (!items) throw new Error('Choisis une action pour chaque lot de ce segment.');
  if (!items.length) throw new Error('Aucun lot de ce segment n’est encore dans ton stock.');
  const command = StockCommandSchema.parse({ command_id: crypto.randomUUID(), command_type: 'review_inventory', payload_version: 1, payload: { items } });
  const sending = { ...progress, pending: { segment: key, command } };
  writeReviewProgress(owner, sending);
  let result: StockCommandResult;
  try { result = await executeStockCommand(command, owner); }
  catch (failure) {
    // Without a rollback the outcome is unknown: the command stays kept, to be settled by its receipt.
    if (!isRolledBackRefusal(failure)) throw failure;
    return settleRefusal(owner, progress, segment, failure);
  }
  const next = confirm(sending, key, result.command_id);
  writeReviewProgress(owner, next);
  return { progress: next, result };
}

/** Settles a segment whose reply was lost: by its receipt; sent again only when the server never had it. */
export async function resumeReview(owner: string, progress: ReviewProgress): Promise<ReviewProgress> {
  if (!progress.pending) return progress;
  const { segment: key, command } = progress.pending;
  let receipt: StockCommandResult | null = null;
  try { receipt = await getStockCommandResult(command.command_id, owner); }
  catch (failure) { if (!(failure instanceof ApiError) || failure.status !== 404) throw failure; }
  let next: ReviewProgress;
  if (receipt?.reversed_by_command_id) {
    // Confirmed, then undone elsewhere: its lots are reviewed again, on the stock as it is now.
    next = backToReview(progress, key, await readLotsById(owner, segmentOf(progress, key).lots.map(lot => lot.id)));
  } else {
    let result = receipt;
    if (!result) {
      // The server never had it: sent again, the same. Refused now (a lot changed since), it waits no more.
      try { result = await executeStockCommand(command as StockCommand, owner); }
      catch (failure) { if (isRolledBackRefusal(failure)) await settleRefusal(owner, progress, segmentOf(progress, key), failure); throw failure; }
    }
    next = confirm(progress, key, result.command_id);
  }
  writeReviewProgress(owner, next);
  return next;
}

/**
 * « Annuler ce segment »: undone in one command, its lots back to review on the stock as read after it.
 * Read again rather than taken from the undo: a « J'en ai encore » without a location has nothing to
 * restore, so the undo leaves its lot (and its version) as the segment wrote it.
 */
export async function undoSegment(owner: string, progress: ReviewProgress, key: string): Promise<ReviewProgress> {
  const done = progress.confirmed[key];
  if (!done) throw new Error('Ce segment n’est pas confirmé.');
  await undoStockCommand(done.command_id);
  // Undone: back to review first, whatever the read that follows.
  const undone = backToReview(progress, key, new Map());
  writeReviewProgress(owner, undone);
  let lots: Map<string, ReviewLot>;
  try { lots = await readLotsById(owner, segmentOf(progress, key).lots.map(lot => lot.id)); }
  catch { throw new Error('Segment annulé, mais ses lots n’ont pas pu être relus : ouvre-le de nouveau.'); }
  const next = backToReview(latestOf(owner, undone), key, lots);
  writeReviewProgress(owner, next);
  return next;
}

/** Ends the review (abandoned or finished): refused while a segment waits for its receipt. */
export async function abandonReview(owner: string, progress: ReviewProgress): Promise<void> {
  if (progress.pending) throw new Error('Un segment attend encore sa confirmation : reprends l’inventaire pour la vérifier avant de l’arrêter.');
  writeReviewProgress(owner, null);
}
