/**
 * V11-05 E4 — the kind of a lot's place, as the database derives it from the text (E3): a base
 * location, one of the account's own, or any other text, kept as « other ». No text: « À ranger ».
 */
import { baseStorageLocation, storageLocationKey, type StorageLocationKind } from '@smart/shared';

export function lotLocationKind(location: string | null | undefined,
  custom: ReadonlyArray<{ name: string; kind: StorageLocationKind }>): StorageLocationKind | null {
  const key = storageLocationKey(location);
  if (!key) return null;
  const base = baseStorageLocation(location);
  if (base) return base.kind;
  return custom.find(own => storageLocationKey(own.name) === key)?.kind ?? 'other';
}
