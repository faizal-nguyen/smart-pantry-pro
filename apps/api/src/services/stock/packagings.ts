import type { SupabaseClient } from '@supabase/supabase-js';
import { describeUnit, isPackagingUnit, type StockPackaging } from '@smart/shared';

/** A database without V11-05 E9 (or without the settings of E3): no packaging, as before. */
const ABSENT = new Set(['42703', 'PGRST204', '42P01', 'PGRST205']);

interface PackagingRow {
  product_id: string; settings_version: number | string;
  equivalence_count_unit?: string | null; equivalence_quantity?: number | string | null; equivalence_unit?: string | null;
}

/**
 * V11-05 E9: the packagings the account entered (« 1 boîte = 400 g »), by product. Only a complete
 * one counts (a unit without conversion, a positive amount of a mass or a volume), as the database
 * checks it. Any other read error is the caller's to report.
 */
export async function readPackagings(client: SupabaseClient, userId: string): Promise<Map<string, StockPackaging>> {
  const { data, error } = await client.from('pantry_product_settings')
    .select('product_id,settings_version,equivalence_count_unit,equivalence_quantity,equivalence_unit').eq('user_id', userId);
  if (error) {
    if (ABSENT.has((error as { code?: string }).code ?? '')) return new Map();
    throw error;
  }
  const packagings = new Map<string, StockPackaging>();
  for (const row of (data ?? []) as PackagingRow[]) {
    const quantity = Number(row.equivalence_quantity);
    const dimension = describeUnit(row.equivalence_unit)?.dimension;
    if (!row.equivalence_count_unit || !isPackagingUnit(row.equivalence_count_unit) || !(quantity > 0) || !Number.isFinite(quantity)
      || (dimension !== 'mass' && dimension !== 'volume')) continue;
    packagings.set(row.product_id, { count_unit: row.equivalence_count_unit, quantity, unit: row.equivalence_unit!,
      settings_version: Number(row.settings_version) });
  }
  return packagings;
}
