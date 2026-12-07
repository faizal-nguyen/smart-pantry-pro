import { createHash } from 'node:crypto';

interface Pickable { reference:{ id:string;source:string } }

/** `source:id`, the key a recipe of the day is known by (DailyPickKeySchema). */
export const dailyPickKey=(item:Pickable):string=>`${item.reference.source}:${item.reference.id}`;

export interface DailyPickOptions {
  /** The Paris day, `YYYY-MM-DD`. */
  date:string;
  owner:string;
  /** Days since the latest exposure before today, by `source:id`. Absent: not shown in the history read. */
  lastShown:ReadonlyMap<string,number>;
  /** The recipe of the day already shown today on the asking device: it stays while it is a candidate. */
  keep?:string|null;
}

/**
 * Home fix 2026-12-07: the recipe of the day is the candidate shown least recently before today, one never
 * shown first, so that every candidate takes its turn before one comes back, on every device. Exposures of
 * today do not count: the pick stays the same all day. Among equals, a draw of the day per account.
 */
export function selectDailyPick<T extends Pickable>(candidates:readonly T[],{ date,owner,lastShown,keep }:DailyPickOptions):T|null {
  if (!candidates.length) return null;
  const kept=keep ? candidates.find(item=>dailyPickKey(item)===keep) : undefined;
  if (kept) return kept;
  const ranked=candidates.map(item=>({ item,age:lastShown.get(dailyPickKey(item)) ?? Number.POSITIVE_INFINITY,
    draw:createHash('sha256').update(`${date}:${owner}:${dailyPickKey(item)}`).digest('hex') }));
  ranked.sort((a,b)=>(a.age===b.age ? 0 : b.age-a.age) || (a.draw<b.draw ? -1 : a.draw>b.draw ? 1 : 0));
  return ranked[0].item;
}
