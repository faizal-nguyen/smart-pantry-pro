/**
 * V11-05 E3 (D6, decided 2026-11-30) — where a lot is kept.
 *
 * Three base locations, each with the synonyms brought back to it, then the account's own
 * locations. The text of inventory.location stays authoritative: the database derives the
 * location from it (private.inventory_derive_location, 20261130150000), with the same list in
 * private.storage_base_locations(), which a database test compares with this module.
 */
import { normalizeIngredientName } from './quantities.js';

export type StorageLocationKind = 'fridge' | 'freezer' | 'pantry' | 'other';
export const STORAGE_LOCATION_KINDS: readonly StorageLocationKind[] = ['fridge', 'freezer', 'pantry', 'other'];
/** How a location keeps food, as the screens name it. */
export const STORAGE_KIND_LABELS: Readonly<Record<StorageLocationKind, string>> = {
  fridge: 'Au frais', freezer: 'Congelé', pantry: 'À température ambiante', other: 'Autre',
};
/** As inventory.location and storage_locations.name in the database. */
export const LOCATION_MAX = 100;

export interface BaseStorageLocation {
  name: string;
  kind: Exclude<StorageLocationKind, 'other'>;
  synonyms: readonly string[];
}

export const BASE_STORAGE_LOCATIONS: readonly BaseStorageLocation[] = [
  { name: 'Frigo', kind: 'fridge', synonyms: ['réfrigérateur', 'frigidaire'] },
  { name: 'Congélateur', kind: 'freezer', synonyms: ['congélo', 'freezer'] },
  { name: 'Placard', kind: 'pantry', synonyms: [] },
];

const keyOf = (text: string): string => normalizeIngredientName(text);

/** The keys each base location answers to: its own name first, then its synonyms. */
export function baseStorageLocationKeys(): Array<{ name: string; kind: BaseStorageLocation['kind']; keys: string[] }> {
  return BASE_STORAGE_LOCATIONS.map(({ name, kind, synonyms }) => ({ name, kind, keys: [name, ...synonyms].map(keyOf) }));
}

/** The base location a text names, by its own name or a synonym; null for any other text. */
export function baseStorageLocation(text: string | null | undefined): BaseStorageLocation | null {
  if (!text?.trim()) return null;
  const key = keyOf(text);
  return BASE_STORAGE_LOCATIONS.find(base => [base.name, ...base.synonyms].some(word => keyOf(word) === key)) ?? null;
}

/** One key per location: a synonym gives its base location's key; a blank text has none. */
export function storageLocationKey(text: string | null | undefined): string | null {
  if (!text?.trim()) return null;
  const base = baseStorageLocation(text);
  return keyOf(base ? base.name : text);
}
