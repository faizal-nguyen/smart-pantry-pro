/**
 * V11-05 E3 (D6, D17) — the account's storage locations (public.storage_locations, 20261130150000),
 * written by the account directly under RLS. A lot keeps its location as text (inventory.location):
 * the database derives the location from it, so picking a location only writes its name. A base
 * location is never created here: its name is enough, and the database makes it on first use.
 */
import { LOCATION_MAX, baseStorageLocation, storageLocationKey, type StorageLocationKind } from '@smart/shared';
import { supabase } from '@/integrations/supabase/client';

export interface StorageLocation {
  id: string;
  name: string;
  kind: StorageLocationKind;
  sort_order: number;
}

const COLUMNS = 'id,name,kind,sort_order';
const NOT_YET = 'Les emplacements ne sont pas encore disponibles. Réessaie un peu plus tard.';
const MISSING_TABLE = new Set(['PGRST205', '42P01']);
const REFUSALS: Record<string, string> = {
  '23503': 'Des produits y sont encore rangés : déplace-les d’abord.',
  '23514': 'Ce nom d’emplacement ne peut pas être enregistré.',
};

async function requireOwner(owner: string): Promise<void> {
  if ((await supabase.auth.getSession()).data.session?.user.id !== owner) throw new Error('Reconnecte-toi au compte de ce stock.');
}

/** The database refusal as the user reads it, never the raw message. */
function refusal(error: { code?: string }, fallback: string): Error {
  const code = error.code ?? '';
  return new Error(MISSING_TABLE.has(code) ? NOT_YET : REFUSALS[code] ?? fallback);
}

/** The account's locations in their order, or null while the database does not have them yet. */
export async function listStorageLocations(owner: string): Promise<StorageLocation[] | null> {
  const { data, error } = await supabase.from('storage_locations').select(COLUMNS).eq('user_id', owner).order('sort_order').order('name');
  if (error) {
    if (MISSING_TABLE.has(error.code ?? '')) return null;
    throw new Error('Les emplacements ne peuvent pas être lus. Réessaie.');
  }
  return (data ?? []) as StorageLocation[];
}

/** The name to write: a base location's own name for it or a synonym, otherwise the trimmed text. */
export function locationName(text: string): string {
  const name = text.trim();
  if (!name || name.length > LOCATION_MAX) throw new Error(`Donne un nom de 1 à ${LOCATION_MAX} caractères.`);
  return baseStorageLocation(name)?.name ?? name;
}

/**
 * Adds a location of the account and returns the name to write on a lot. A base location, or one
 * the account already has under another spelling, is returned as it is, without a second row.
 */
export async function createStorageLocation(owner: string, text: string, kind: StorageLocationKind): Promise<string> {
  const name = locationName(text);
  if (baseStorageLocation(name)) return name;
  await requireOwner(owner);
  const { error } = await supabase.from('storage_locations').insert({ user_id: owner, name, kind });
  if (!error) return name;
  if (error.code !== '23505') throw refusal(error, 'L’emplacement n’a pas pu être enregistré. Réessaie.');
  const existing = (await listStorageLocations(owner))?.find(location => storageLocationKey(location.name) === storageLocationKey(name));
  return existing?.name ?? name;
}

/** Deletes one of the account's locations; the database refuses while a lot is in it. */
export async function deleteStorageLocation(owner: string, id: string): Promise<void> {
  await requireOwner(owner);
  const { data, error } = await supabase.from('storage_locations').delete().eq('user_id', owner).eq('id', id).select('id');
  if (error) throw refusal(error, 'L’emplacement n’a pas pu être supprimé. Réessaie.');
  if (!data?.length) throw new Error('Cet emplacement n’existe plus.');
}
