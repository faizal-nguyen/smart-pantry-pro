import { useMemo } from 'react';
import { formatNumber, ingredientNameTokens, ingredientsInStep } from '@smart/shared';
import { ingredientAmount, type CookingIngredient } from '@/lib/ingredientAmount';

export interface StepIngredientGroup {
  /** The first line of the recipe with this name: its name is shown. */
  index: number;
  name: string;
  /** Each line's amount, for the whole recipe at the portions chosen: joined, never added. */
  amounts: string[];
}

/** « 4 portions », « 1 portion »: what the amounts of a step are for. */
export const portionsText = (servings: number): string => `${formatNumber(servings, { maximumFractionDigits: 2 })} ${servings > 1 ? 'portions' : 'portion'}`;

/**
 * V11-03 E5 — the ingredients a step names (exact words only: nothing rather than a wrong list), the
 * same name listed twice kept as one group. Taken out of the former `components/kitchen/StepIngredients.tsx`
 * (removed with the old interface, 2026-12-12).
 */
export function useStepIngredients(step: string, ingredients: readonly CookingIngredient[], servings: number, baseServings: number): StepIngredientGroup[] {
  // The page draws every second: the matching runs again only when the step or the names change.
  const namesKey = ingredients.map(ingredient => ingredient.ingredient_name).join('\u0000');
  const names = useMemo(() => namesKey.split('\u0000'), [namesKey]);
  const cited = useMemo(() => ingredients.length ? ingredientsInStep(step, names) : [], [step, names, ingredients.length]);
  const groups = useMemo(() => {
    const byName = new Map<string, number[]>();
    for (const index of cited) {
      const key = ingredientNameTokens(names[index]).join(' ');
      byName.set(key, [...(byName.get(key) ?? []), index]);
    }
    return [...byName.values()];
  }, [cited, names]);
  return groups.map(indexes => ({
    index: indexes[0],
    name: ingredients[indexes[0]].ingredient_name,
    amounts: indexes.map(index => ingredientAmount(ingredients[index], servings, baseServings)),
  }));
}
