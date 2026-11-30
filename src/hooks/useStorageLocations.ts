import { useQuery, useQueryClient } from '@tanstack/react-query';
import { baseStorageLocation, type StorageLocationKind } from '@smart/shared';
import { createStorageLocation, deleteStorageLocation, listStorageLocations, type StorageLocation } from '@/services/storageLocations';
import { useAuthenticatedUser } from './useAuthenticatedUser';

/**
 * V11-05 E3 — the account's own locations (the base ones are always offered by name), read once
 * per account and read again after each change made here.
 */
export function useStorageLocations() {
  const user = useAuthenticatedUser(), client = useQueryClient();
  const key = ['storage-locations', user.id];
  const query = useQuery({ queryKey: key, queryFn: () => listStorageLocations(user.id), staleTime: 60_000 });
  const custom: StorageLocation[] = (query.data ?? []).filter(location => !baseStorageLocation(location.name));
  const create = async (text: string, kind: StorageLocationKind): Promise<string> => {
    const name = await createStorageLocation(user.id, text, kind);
    await client.invalidateQueries({ queryKey: key });
    return name;
  };
  const remove = async (id: string): Promise<void> => {
    await deleteStorageLocation(user.id, id);
    await client.invalidateQueries({ queryKey: key });
  };
  return {
    custom,
    /** False while the database does not have the locations yet: a new name is then only written as text. */
    available: query.data !== null,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
    create,
    remove,
  };
}
