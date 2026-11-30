/**
 * V11-05 E3 — the stock's « zone » filter, by location rather than by exact text: « congélateur »,
 * « Congélateur » and « Congélo » are one zone, as the database derives one location from them.
 */
import { APP_LOCALE, BASE_STORAGE_LOCATIONS, baseStorageLocation, storageLocationKey } from '@smart/shared';

export interface ZoneOption {
  key: string;
  label: string;
}

/**
 * One option per location the lots name: the base locations first, in their order, then the others
 * by name. The zone the filter kept is offered even when no lot is left in it, so an active filter shows.
 */
export function zoneOptions(locations: ReadonlyArray<string | null | undefined>, kept = 'all'): ZoneOption[] {
  const found = new Map<string, string>();
  for (const location of kept === 'all' ? locations : [...locations, kept]) {
    const key = storageLocationKey(location);
    if (key && !found.has(key)) found.set(key, baseStorageLocation(location)?.name ?? location!.trim());
  }
  const baseOrder = (key: string) => BASE_STORAGE_LOCATIONS.findIndex(base => storageLocationKey(base.name) === key);
  return [...found].map(([key, label]) => ({ key, label })).sort((a, b) => {
    const [first, second] = [baseOrder(a.key), baseOrder(b.key)];
    if (first >= 0 || second >= 0) return (first < 0 ? Infinity : first) - (second < 0 ? Infinity : second);
    return a.label.localeCompare(b.label, APP_LOCALE, { sensitivity: 'base' });
  });
}

/** Whether a lot is in the zone the filter kept: « all », a key, or the text an older version kept. */
export function inZone(location: string | null | undefined, zone: string): boolean {
  if (zone === 'all') return true;
  const key = storageLocationKey(location);
  return key !== null && key === storageLocationKey(zone);
}

/** The select's value for what the filter kept. */
export function zoneFilterValue(zone: string): string {
  return zone === 'all' ? 'all' : storageLocationKey(zone) ?? 'all';
}
