import { useState } from 'react';
import { calendarDate } from '@smart/shared';
import { useOwnedValue } from '@/lib/ownedStorage';
import { mealContextForDay, type MealContext } from '@/lib/mealContext';

interface UnsavedMeal { owner: string; day: string | null; value: MealContext }

/**
 * The meal settings of the home (meal, time, portions, craving), kept on this device for the account
 * and the Paris day: they come back after leaving the page and give way to the default meal at
 * midnight. An unreadable kept value gives the default meal; the next choice replaces it.
 */
export function useDayMealContext(owner: string, now: Date): [MealContext, (value: MealContext) => void] {
  const day = calendarDate(now);
  const [stored, store] = useOwnedValue<unknown>(owner, 'meal-context', null);
  const [unsaved, setUnsaved] = useState<UnsavedMeal | null>(null);
  const context = unsaved && unsaved.owner === owner && unsaved.day === day ? unsaved.value : mealContextForDay(stored, day);
  const update = (value: MealContext) => {
    try {
      store({ day, value });
      setUnsaved(null);
    } catch {
      // The device refuses to keep it: the choice still applies until the page is left, as before.
      setUnsaved({ owner, day, value });
    }
  };
  return [context, update];
}
