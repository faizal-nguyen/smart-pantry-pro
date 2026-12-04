import { formatNumber } from '@smart/shared';

export interface CookingIngredient { ingredient_name: string; quantity?: number | null; unit?: string | null }

/** The amount for the portions chosen (same scaling as the review), or « quantité à vérifier ». */
export function ingredientAmount(ingredient: CookingIngredient, servings: number, baseServings: number): string {
  if (ingredient.quantity == null) return 'quantité à vérifier';
  const scaled = Number((ingredient.quantity * servings / baseServings).toFixed(6));
  return [formatNumber(scaled, { maximumFractionDigits: 3 }), ingredient.unit?.trim()].filter(Boolean).join(' ');
}
