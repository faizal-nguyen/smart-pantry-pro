import { calendarDate } from '@smart/shared';

interface Pickable { reference: { id: string; source: string } }
export interface DailyPickOptions {
  now: Date;
  owner: string;
  /** The recipe already chosen today on this device: it stays while it is a candidate. */
  keep?: string | null;
  /** The recipe seen last on an earlier day: never chosen again while another one is possible. */
  avoid?: string | null;
}

const DAY_MS = 86_400_000;

/** The Paris day as a number: one more each day. */
function dayNumber(date: string): number {
  return Math.floor(Date.parse(`${date}T00:00:00Z`) / DAY_MS);
}

/** A stable offset per account, so that the rotation does not start on the same recipe for everyone. */
function accountOffset(owner: string): number {
  let hash = 0;
  for (const char of owner) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return hash;
}

/** `source:id`, the key a recipe of the day is kept under. */
export const dailyPickKey = (item: Pickable): string => `${item.reference.source}:${item.reference.id}`;

/**
 * Home fix 2026-12-06: the recipe of the day among the candidates. Another one each Paris day, the same
 * one all day long; the candidates are taken in the order of their references, never their scores, so
 * the order they come in does not move the pick. On the same candidates the rotation goes through each
 * of them in turn; `keep` and `avoid` hold that promise when the candidates change (review 2026-12-06).
 */
export function dailyPick<T extends Pickable>(candidates: readonly T[], { now, owner, keep, avoid }: DailyPickOptions): T | null {
  if (!candidates.length) return null;
  const kept = keep ? candidates.find(item => dailyPickKey(item) === keep) : undefined;
  if (kept) return kept;
  const date = calendarDate(now);
  if (!date) return candidates[0];
  const ordered = [...candidates].sort((a, b) => (dailyPickKey(a) < dailyPickKey(b) ? -1 : dailyPickKey(a) > dailyPickKey(b) ? 1 : 0));
  const index = (dayNumber(date) + accountOffset(owner)) % ordered.length;
  // The candidates changed since that day and the rotation lands on it again: the next one instead.
  if (avoid && ordered.length > 1 && dailyPickKey(ordered[index]) === avoid) return ordered[(index + 1) % ordered.length];
  return ordered[index];
}
