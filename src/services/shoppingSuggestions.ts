/**
 * V11-05 E7 — what the shopping list's suggestions are computed from, read by the account under RLS:
 * its product settings (E3), its lots, and its storings of the last 60 days (D10: transfer_shopping
 * movements, the undone ones told apart by their undo_stock). Light columns only; nothing is written.
 */
import { z } from 'zod';
import { supabase } from '@/integrations/supabase/client';
import { LotDateKindSchema, LotQuantityQualitySchema, type StoringMovement, type SuggestionLot, type SuggestionSetting } from '@smart/shared';

export interface SuggestionProduct { id: string; name: string; unit_type: string | null }
export interface SuggestionData {
  /** False while the database lacks the settings table: only frequent purchases are proposed. */
  available: boolean;
  settings: SuggestionSetting[];
  lots: SuggestionLot[];
  storings: StoringMovement[];
  /** Storings an undo_stock took back. */
  undone: string[];
  /** Names of the products put away that have no setting. */
  products: SuggestionProduct[];
}

export const SUGGESTION_WINDOW_DAYS = 60;
const DAY = 86_400_000;
/** PostgREST answers at most this many rows (max-rows), possibly fewer. */
const PAGE = 1000;
/** Ids per `in` filter: the address stays short. */
const CHUNK = 100;
const MISSING_TABLE = new Set(['PGRST205', '42P01']);
const STORING_COLUMNS = 'id,command_id,created_at,delta,unit,shopping_id:source_shopping->id,product_id:source_shopping->product_id,'
  + 'quantity:source_shopping->quantity,listed_unit:source_shopping->unit';

class SuggestionReadError extends Error {
  constructor() { super('Les suggestions ne peuvent pas être lues pour le moment.'); this.name = 'SuggestionReadError'; }
}

const amount = z.union([z.number(), z.string()]).transform(Number).pipe(z.number().finite());
const optionalAmount = z.union([amount, z.null()]).optional().transform(value => value ?? null);
const SettingRow = z.object({
  product_id: z.string().uuid(), is_staple: z.boolean(), min_quantity: optionalAmount, min_unit: z.string().nullable(),
  product: z.object({ name: z.string(), unit_type: z.string().nullable() }).nullable(),
});
const LotRow = z.object({
  id: z.union([z.string(), z.number()]), product_id: z.string().uuid().nullable(), quantity: optionalAmount, unit: z.string().nullable(), expiry_date: z.string().nullable(),
  date_kind: LotDateKindSchema.catch('unknown'), quantity_quality: LotQuantityQualitySchema.catch('unknown'), created_at: z.string().nullable(),
  stock_version: z.number().nullable().optional(), product: z.object({ unit_type: z.string().nullable() }).nullable(),
});
const StoringRow = z.object({
  id: z.union([z.string(), z.number()]), command_id: z.string().uuid(), created_at: z.string(), delta: amount, unit: z.string().nullable(),
  shopping_id: z.string().uuid(), product_id: z.string().uuid(), quantity: optionalAmount, listed_unit: z.string().nullable().optional(),
});
const ProductRow = z.object({ id: z.string().uuid(), name: z.string(), unit_type: z.string().nullable() });

/** A storing that does not read as expected is left out: a frequent purchase is then only less likely. */
function parsed<T>(schema: z.ZodType<T, z.ZodTypeDef, unknown>, rows: unknown[] | null): T[] {
  return (rows ?? []).flatMap(row => { const result = schema.safeParse(row); return result.success ? [result.data] : []; });
}

/** A lot or a setting that does not read as expected fails the read: left out, it would make a false deficit. */
function strict<T>(schema: z.ZodType<T, z.ZodTypeDef, unknown>, rows: unknown[] | null): T[] {
  return (rows ?? []).map(row => { const result = schema.safeParse(row); if (!result.success) throw new SuggestionReadError(); return result.data; });
}

/** Offset pages over a table that may grow meanwhile: a row read twice is kept once. */
function once<T extends { id: string | number }>(rows: T[]): T[] {
  const seen = new Set<string>();
  return rows.filter(row => { const key = String(row.id); if (seen.has(key)) return false; seen.add(key); return true; });
}

const chunks = <T,>(values: T[]) => Array.from({ length: Math.ceil(values.length / CHUNK) }, (_, index) => values.slice(index * CHUNK, (index + 1) * CHUNK));

async function readSettings(owner: string): Promise<{ available: boolean; settings: SuggestionSetting[] }> {
  const { data, error } = await supabase.from('pantry_product_settings')
    .select('product_id,is_staple,min_quantity,min_unit,product:products(name,unit_type)').eq('user_id', owner);
  if (error) {
    if (MISSING_TABLE.has(error.code ?? '')) return { available: false, settings: [] };
    throw new SuggestionReadError();
  }
  return { available: true, settings: strict(SettingRow, data).flatMap(row => row.product ? [{
    product_id: row.product_id, product_name: row.product.name, unit_type: row.product.unit_type,
    is_staple: row.is_staple, min_quantity: row.min_quantity, min_unit: row.min_unit,
  }] : []) };
}

/** Every page of a read, until the count: the next page starts after the rows actually read. */
async function paged(read: (from: number, to: number) => PromiseLike<{ data: unknown[] | null; error: unknown; count: number | null }>): Promise<unknown[]> {
  const rows: unknown[] = [];
  for (;;) {
    const { data, error, count } = await read(rows.length, rows.length + PAGE - 1);
    if (error) throw new SuggestionReadError();
    const page = data ?? [];
    rows.push(...page);
    if (!page.length || rows.length >= (count ?? 0)) return rows;
  }
}

async function readLots(owner: string): Promise<SuggestionLot[]> {
  const rows = await paged((from, to) => supabase.from('inventory')
    .select('id,product_id,quantity,unit,expiry_date,date_kind,quantity_quality,created_at,stock_version,product:products(unit_type)', { count: 'exact' })
    .eq('user_id', owner).order('id').range(from, to));
  return once(strict(LotRow, rows)).flatMap(row => row.product_id && row.quantity != null ? [{
    product_id: row.product_id, quantity: row.quantity, unit: row.unit, unit_type: row.product?.unit_type ?? null,
    expiry_date: row.expiry_date, date_kind: row.date_kind, quantity_quality: row.quantity_quality, created_at: row.created_at,
    stock_version: row.stock_version ?? null,
  }] : []);
}

async function readStorings(owner: string, since: string): Promise<StoringMovement[]> {
  const rows = await paged((from, to) => supabase.from('stock_movements').select(STORING_COLUMNS, { count: 'exact' })
    .eq('user_id', owner).not('source_shopping', 'is', null).gte('created_at', since).order('id').range(from, to));
  return once(parsed(StoringRow, rows)).map(row => ({
    command_id: row.command_id, shopping_id: row.shopping_id, product_id: row.product_id, created_at: row.created_at,
    quantity: row.quantity, unit: row.listed_unit ?? null, delta: row.delta, delta_unit: row.unit,
  }));
}

async function readUndone(owner: string, commands: string[]): Promise<string[]> {
  const pages = await Promise.all(chunks(commands).map(async ids => {
    const { data, error } = await supabase.from('stock_commands').select('reverses_command_id').eq('user_id', owner).in('reverses_command_id', ids);
    if (error) throw new SuggestionReadError();
    return parsed(z.object({ reverses_command_id: z.string().uuid() }), data).map(row => row.reverses_command_id);
  }));
  return pages.flat();
}

async function readProducts(ids: string[]): Promise<SuggestionProduct[]> {
  const pages = await Promise.all(chunks(ids).map(async page => {
    const { data, error } = await supabase.from('products').select('id,name,unit_type').in('id', page);
    if (error) throw new SuggestionReadError();
    return parsed(ProductRow, data);
  }));
  return pages.flat();
}

/** The data of the suggestions: three reads at once, then the undone storings and the names missing. */
export async function readSuggestionData(owner: string, now: Date): Promise<SuggestionData> {
  const since = new Date(now.getTime() - SUGGESTION_WINDOW_DAYS * DAY).toISOString();
  const [{ available, settings }, lots, storings] = await Promise.all([readSettings(owner), readLots(owner), readStorings(owner, since)]);
  const commands = [...new Set(storings.map(item => item.command_id))];
  const followed = new Set(settings.map(item => item.product_id));
  const unnamed = [...new Set(storings.map(item => item.product_id))].filter(id => !followed.has(id));
  const [undone, products] = await Promise.all([commands.length ? readUndone(owner, commands) : [], unnamed.length ? readProducts(unnamed) : []]);
  return { available, settings, lots, storings, undone, products };
}
