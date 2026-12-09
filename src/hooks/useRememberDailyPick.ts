import { useEffect } from 'react';
import { calendarDate } from '@smart/shared';
import { DAILY_PICK_STORAGE, dailyPickKey } from '@/lib/dailyPick';
import { useOwnedValue } from '@/lib/ownedStorage';

interface DailyPickMemory { date: string; key: string }
interface Pickable { reference: { id: string; source: string } }

/**
 * Garde sur cet appareil la recette du jour montrée (correctif de l'accueil du 2026-12-07) : la lecture
 * suivante des idées la renvoie au serveur, pour qu'un changement du stock dans la journée ne la remplace
 * pas tant qu'elle reste faisable. Même mémoire que l'interface actuelle (`DAILY_PICK_STORAGE`).
 */
export function useRememberDailyPick(owner: string | undefined, now: Date, pick: Pickable | null): void {
  const [memory, remember] = useOwnedValue<unknown>(owner ?? '', DAILY_PICK_STORAGE, null);
  const saved = memory && typeof memory === 'object' && typeof (memory as DailyPickMemory).date === 'string' && typeof (memory as DailyPickMemory).key === 'string'
    ? memory as DailyPickMemory : null;
  const today = calendarDate(now);
  const pickKey = pick ? dailyPickKey(pick) : null;
  useEffect(() => {
    if (!owner || !today || !pickKey || (saved?.date === today && saved.key === pickKey)) return;
    try { remember({ date: today, key: pickKey }); } catch { /* Non gardée sur cet appareil : la rotation du jour tient quand même. */ }
  }, [owner, today, pickKey, saved?.date, saved?.key, remember]);
}
