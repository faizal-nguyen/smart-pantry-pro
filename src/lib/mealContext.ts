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
