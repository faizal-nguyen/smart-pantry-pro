import { z } from 'zod';

export const defaultMealContext = { minutes: '', query: '', occasion: 'dinner', servings: '', craving: 'any' };
export type MealContext = typeof defaultMealContext;

/** What the home keeps on the device: the meal settings and the Paris day they were chosen. */
const DayMealContextSchema = z.object({
  day: z.string(),
  value: z.object({
    minutes: z.string().regex(/^(\d{1,3})?$/),
    query: z.string().max(40),
    occasion: z.enum(['lunch', 'dinner', 'snack']),
    servings: z.string().regex(/^(\d{1,2})?$/),
    craving: z.enum(['any', 'warm', 'fresh', 'comfort']),
  }).strict(),
});

/** The meal settings kept for `day`; another day, nothing kept, or a value of the wrong shape gives the default meal. */
export function mealContextForDay(stored: unknown, day: string | null): MealContext {
  const parsed = DayMealContextSchema.safeParse(stored);
  return parsed.success && day !== null && parsed.data.day === day ? parsed.data.value : defaultMealContext;
}

export interface MealDefaults { minutes?: number | null; servings?: number | null }

/** What the ideas are chosen for (`details`, blank fields taking the profile), and with the meal (`summary`). */
export function describeMeal(value: MealContext, defaults?: MealDefaults): { details: string[]; summary: string } {
  const minutes=value.minutes || defaults?.minutes,servings=value.servings || defaults?.servings;
  const details = [minutes ? `${minutes} min` : null, servings ? `${servings} ${Number(servings)===1 ? 'personne' : 'personnes'}` : null, value.query || null, value.craving === 'warm' ? 'Chaud' : value.craving === 'fresh' ? 'Frais' : value.craving === 'comfort' ? 'Réconfortant' : null].filter((item): item is string => Boolean(item));
  return { details, summary:[value.occasion === 'lunch' ? 'Ce midi' : value.occasion === 'snack' ? 'Collation' : 'Ce soir', ...details].join(' · ') };
}
