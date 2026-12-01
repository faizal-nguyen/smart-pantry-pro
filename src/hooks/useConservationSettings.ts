import { useQuery } from '@tanstack/react-query';
import { listConservationSettings, type ConservationSetting } from '@/services/pantryProductSettings';
import { useAuthenticatedUser } from './useAuthenticatedUser';

export const conservationSettingsKey = (owner: string) => ['pantry-product-settings', owner];
const NONE: ReadonlyMap<string, ConservationSetting> = new Map();

/**
 * V11-05 E4 — the account's settings that change a conservation marker, by product. Until they are
 * read (or when they cannot be), `ready` is false: no marker is shown rather than one the account hid.
 */
export function useConservationSettings() {
  const user = useAuthenticatedUser();
  const query = useQuery({ queryKey: conservationSettingsKey(user.id), queryFn: () => listConservationSettings(user.id), staleTime: 60_000 });
  return { settings: query.data ?? NONE, ready: query.isSuccess };
}
