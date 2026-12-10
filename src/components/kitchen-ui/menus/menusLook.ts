import { useEffect, useRef } from 'react';
import { APP_LOCALE, formatDate, type RecipeReference } from '@smart/shared';
import type { Recipe } from '@/hooks/useRecipes';
import type { MenuEntryView, MenuMealType } from '@/hooks/useWeeklyMenu';
import type { MenuCardActions } from '@/components/meal-planning/MenuEntryCard';
import { DAY_LABELS, MEALS, MEAL_LABELS, slotDate } from '@/lib/menuEdit';

/** What a meal of the new Menus may do: the card's edits, and the page's refusal said in its sheet. */
export interface MenuMealActions extends MenuCardActions {
  error: string | null;
  /** A sheet opens on a clean slate: an older refusal is not about it. */
  clearError: () => void;
}

/** A day of the week shown: Monday = 0, as the menu stores it. */
export interface MenuWeekDay {
  index: number;
  /** AAAA-MM-JJ. */
  date: string;
  /** « Jeudi ». */
  label: string;
  /** « J », in the strip of days. */
  letter: string;
  /** « 10 ». */
  number: string;
  /** « 10 déc. ». */
  short: string;
  /** « 10 décembre », read by VoiceOver. */
  long: string;
}

export function weekDays(weekStart: string): MenuWeekDay[] {
  return DAY_LABELS.map((label, index) => {
    const date = slotDate(weekStart, index);
    return { index, date, label, letter: label.charAt(0), number: formatDate(date, 'day'), short: formatDate(date, 'dayMonthShort'), long: formatDate(date, 'dayMonth') };
  });
}

/** Breakfast to snack, in the order of the day. */
export const MENU_MEALS: { value: MenuMealType; label: string; emoji: string }[] = MEALS.map(value => ({
  value, label: MEAL_LABELS[value], emoji: ({ breakfast: 'egg', lunch: 'salad', dinner: 'stew', snack: 'bread' } as const)[value],
}));

export const mealLabel = (meal: MenuMealType) => MEAL_LABELS[meal];
export const lower = (text: string) => text.toLocaleLowerCase(APP_LOCALE);

/** The slot's group, focused when the meal it held, or the button that filled it, is gone. */
export const slotId = (day: number, meal: MenuMealType) => `menu-slot-${day}-${meal}`;
/** The « … » of a meal: its sheet opens from it and gives focus back to it. */
export const mealMenuId = (entryId: string) => `menu-meal-${entryId}`;
/** The day's title in the new Menus, focused when the day is opened from the home. */
export const dayTitleId = (date: string) => `menu-day-${date}`;

export const meals = (count: number) => `${count} repas`;

/** « Cette semaine », « La semaine prochaine », « Il y a 3 semaines » : la semaine affichée, vue d'aujourd'hui. */
export function relativeWeek(weekStart: string, currentWeek: string): string {
  const weeks = Math.round((Date.parse(`${weekStart}T12:00:00Z`) - Date.parse(`${currentWeek}T12:00:00Z`)) / (7 * 86_400_000));
  if (weeks === 0) return 'Cette semaine';
  if (weeks === 1) return 'La semaine prochaine';
  if (weeks === -1) return 'La semaine dernière';
  return weeks > 1 ? `Dans ${weeks} semaines` : `Il y a ${-weeks} semaines`;
}
export const portions = (count: number) => `${count} portion${count > 1 ? 's' : ''}`;

/** The recipe a meal opens: a leftover opens the one of its meal (PRP-234 PR2, V11-01 E3b). */
export function entryReference(entry: MenuEntryView, origin: MenuEntryView | null): RecipeReference | null {
  const source = origin ?? entry;
  return source.recipe_reference ?? (source.recipe_id ? { id: source.recipe_id, source: 'auto' as const } : null);
}

/**
 * The photo of a meal, from the library the add sheet reads anyway (no other request): the recipe itself,
 * or the catalogue recipe a library entry points to. Without one, the plate stands in.
 */
export function mealPhoto(reference: RecipeReference | null, library: Recipe[]): string | null {
  if (!reference) return null;
  const recipe = library.find(item => item.id === reference.id) ?? library.find(item => item.canonicalId === reference.id);
  return recipe?.image_url ?? null;
}

/** Le nom affiché d'un repas ; un repas sans nom ne laisse pas de guillemets vides. */
export function mealName(entry: Pick<MenuEntryView, 'recipe_name'>): string {
  return entry.recipe_name.trim() || 'Repas sans nom';
}

/**
 * The last value given while it is set: a sheet keeps showing its meal while it slides away, after the
 * page has let go of it.
 */
export function useShownWhileClosing<T>(value: T | null): T | null {
  const last = useRef<T | null>(value);
  useEffect(() => { if (value !== null) last.current = value; });
  return value ?? last.current;
}
