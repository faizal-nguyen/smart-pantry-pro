/**
 * V11-05 E3 (D4, D17) — the account's setting for one product (public.pantry_product_settings,
 * 20261130150100): a staple, a minimum with its unit, or both. Written by the account directly
 * under RLS, on the version it read: a change made elsewhere is never overwritten. An emptied
 * setting is deleted. The comparison with the stock and the restock suggestions come with E7.
 */
import { supabase } from '@/integrations/supabase/client';

export interface ProductSetting {
  is_staple: boolean;
  min_quantity: number | null;
  min_unit: string | null;
  settings_version: number;
  /** V11-05 E4: the account's own duration after opening, in days (1 to 365). */
  opened_shelf_life_days?: number | null;
  /** V11-05 E4: no conservation marker for this product. */
  conservation_hidden?: boolean;
}
/** V11-05 E4: what the conservation marker reads of a product's setting. */
export interface ConservationSetting { opened_shelf_life_days: number | null; conservation_hidden: boolean }
export interface SettingDraft {
  isStaple: boolean;
  minimum: { quantity: number; unit: string } | null;
  /** V11-05 E4: the account's own duration after opening (1 to 365 days); left out, the saved one is kept. */
  openedDays?: number | null;
  /** V11-05 E4: no conservation marker for this product; left out, the saved choice is kept. */
  hidden?: boolean;
}

/** The setting was changed or created elsewhere since it was read: read it again before saving. */
export class SettingConflictError extends Error {
  constructor() {
    super('Ce réglage a changé ailleurs : voici sa dernière version, vérifie-la avant d’enregistrer.');
    this.name = 'SettingConflictError';
  }
}

const COLUMNS = 'is_staple,min_quantity,min_unit,settings_version,opened_shelf_life_days,conservation_hidden';
/** The columns of E3: a database without the migration of E4 yet still reads its settings (review 2026-12-01). */
const E3_COLUMNS = 'is_staple,min_quantity,min_unit,settings_version';
const MISSING_COLUMN = new Set(['42703', 'PGRST204']);
const MAX_QUANTITY = 100000, MAX_UNIT = 40, MAX_OPENED_DAYS = 365;
const MISSING_TABLE = new Set(['PGRST205', '42P01']);
const REFUSALS: Record<string, string> = {
  '23503': 'Ce produit n’existe plus.',
  '23514': 'Ce réglage ne peut pas être enregistré : vérifie la quantité et l’unité.',
};

async function requireOwner(owner: string): Promise<void> {
  if ((await supabase.auth.getSession()).data.session?.user.id !== owner) throw new Error('Reconnecte-toi au compte de ce stock.');
}

/** The database refusal as the user reads it, never the raw message. */
function refusal(error: { code?: string }): Error {
  const code = error.code ?? '';
  if (MISSING_TABLE.has(code)) return new Error('Les réglages par produit ne sont pas encore disponibles. Réessaie un peu plus tard.');
  return new Error(REFUSALS[code] ?? 'Le réglage n’a pas pu être enregistré. Réessaie.');
}

/** As the table's checks: a quantity above 0 up to 100 000, a unit of 1 to 40 characters. */
function checkedMinimum(minimum: SettingDraft['minimum']): SettingDraft['minimum'] {
  if (!minimum) return null;
  if (!Number.isFinite(minimum.quantity) || minimum.quantity <= 0 || minimum.quantity > MAX_QUANTITY) {
    throw new Error('Indique une quantité supérieure à 0, jusqu’à 100 000.');
  }
  const unit = minimum.unit.trim();
  if (!unit || unit.length > MAX_UNIT) throw new Error('Indique l’unité du seuil, en 40 caractères au plus.');
  return { quantity: minimum.quantity, unit };
}

/** As the table's check: a whole number of days from 1 to 365, or none. */
function checkedOpenedDays(days: number | null): number | null {
  if (days === null) return null;
  if (!Number.isInteger(days) || days < 1 || days > MAX_OPENED_DAYS) throw new Error('Indique une durée après ouverture de 1 à 365 jours, en jours entiers.');
  return days;
}

/** The account's setting for the product (null without one); not available while the database lacks the table. */
export async function readProductSetting(owner: string, productId: string): Promise<{ available: boolean; setting: ProductSetting | null }> {
  const read = (columns: string) => supabase.from('pantry_product_settings').select(columns)
    .eq('user_id', owner).eq('product_id', productId).maybeSingle();
  let { data, error } = await read(COLUMNS);
  if (error && MISSING_COLUMN.has(error.code ?? '')) ({ data, error } = await read(E3_COLUMNS));
  if (error) {
    if (MISSING_TABLE.has(error.code ?? '')) return { available: false, setting: null };
    throw new Error('Le réglage de ce produit ne peut pas être lu. Réessaie.');
  }
  return { available: true, setting: (data as ProductSetting | null) ?? null };
}

/**
 * V11-05 E4 — the account's settings that change a conservation marker (its own duration after
 * opening, or the marker hidden), by product; read once for « Mon stock ».
 */
export async function listConservationSettings(owner: string): Promise<Map<string, ConservationSetting>> {
  const { data, error } = await supabase.from('pantry_product_settings').select('product_id,opened_shelf_life_days,conservation_hidden')
    .eq('user_id', owner);
  if (error) {
    if (MISSING_TABLE.has(error.code ?? '') || MISSING_COLUMN.has(error.code ?? '')) return new Map();
    throw new Error('Les réglages des produits ne peuvent pas être lus. Réessaie.');
  }
  const rows = (data ?? []) as Array<ConservationSetting & { product_id: string }>;
  return new Map(rows.filter(row => row.opened_shelf_life_days != null || row.conservation_hidden)
    .map(row => [row.product_id, { opened_shelf_life_days: row.opened_shelf_life_days ?? null, conservation_hidden: row.conservation_hidden === true }]));
}

/**
 * Saves the draft over the setting it was read from (`current`), and returns what is now saved:
 * null when the draft is empty. Throws SettingConflictError if the setting changed meanwhile.
 */
export async function saveProductSetting(owner: string, productId: string, draft: SettingDraft, current: ProductSetting | null): Promise<ProductSetting | null> {
  const minimum = checkedMinimum(draft.minimum);
  // V11-05 E4: a draft that leaves the conservation settings out keeps the saved ones, never clears them.
  const openedDays = checkedOpenedDays(draft.openedDays !== undefined ? draft.openedDays : current?.opened_shelf_life_days ?? null);
  const hidden = draft.hidden ?? current?.conservation_hidden ?? false;
  const empty = !draft.isStaple && !minimum && openedDays === null && !hidden;
  if (empty && !current) return null;
  await requireOwner(owner);
  const table = () => supabase.from('pantry_product_settings');
  if (empty) {
    const { data, error } = await table().delete().eq('user_id', owner).eq('product_id', productId)
      .eq('settings_version', current!.settings_version).select('product_id');
    if (error) throw refusal(error);
    if (!data?.length) throw new SettingConflictError();
    return null;
  }
  const values = { is_staple: draft.isStaple, min_quantity: minimum?.quantity ?? null, min_unit: minimum?.unit ?? null,
    opened_shelf_life_days: openedDays, conservation_hidden: hidden };
  if (!current) {
    const { data, error } = await table().insert({ user_id: owner, product_id: productId, ...values }).select(COLUMNS).single();
    if (error?.code === '23505') throw new SettingConflictError();
    if (error || !data) throw refusal(error ?? {});
    return data as ProductSetting;
  }
  const { data, error } = await table().update(values).eq('user_id', owner).eq('product_id', productId)
    .eq('settings_version', current.settings_version).select(COLUMNS);
  if (error) throw refusal(error);
  if (!data?.length) throw new SettingConflictError();
  return data[0] as ProductSetting;
}
