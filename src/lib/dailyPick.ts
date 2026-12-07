import { DailyPickKeySchema } from '@smart/shared';
import { readOwnedValue } from './ownedStorage';

interface Pickable { reference: { id: string; source: string } }

/** Where this device keeps the recipe of the day it showed: its Paris day and its `source:id`. */
export const DAILY_PICK_STORAGE = 'daily-pick';

/** `source:id`, the key a recipe of the day is kept under. */
export const dailyPickKey = (item: Pickable): string => `${item.reference.source}:${item.reference.id}`;

/**
 * Home fix 2026-12-07: the server picks the recipe of the day among every cookable dish. This device sends
 * back the one it showed on `date` (`keep`), so that a change of the stock during the day does not replace
 * it. Nothing kept, another day or an unreadable value: null.
 */
export function keptDailyPick(owner: string, date: string): string | null {
  let saved: unknown;
  try { saved = readOwnedValue<unknown>(owner, DAILY_PICK_STORAGE, null); } catch { return null; }
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return null;
  const { date: day, key } = saved as { date?: unknown; key?: unknown };
  return day === date && DailyPickKeySchema.safeParse(key).success ? key as string : null;
}
