/**
 * Refonte 2026-12-10 — ce que montre la nouvelle fiche recette. Pur : les données viennent du contrôleur
 * de la fiche (`useRecipeDetailController`).
 */
import { formatNumber, needsPurchase, type StockMissing } from '@smart/shared';
import { nameKey } from '../today/todayLook';

/** « Facile », « Moyen », « Difficile » : la difficulté enregistrée, de 1 à 5. */
export function difficultyLabel(difficulty: number): string {
  if (difficulty <= 2) return 'Facile';
  if (difficulty === 3) return 'Moyen';
  return 'Difficile';
}

export type IngredientState = 'buy' | 'verify';

/** « Tomates concassées » → « tomate concassee » : chaque mot sans accents ni pluriel simple. */
function looseKey(name: string): string {
  return name.split(/\s+/).map(nameKey).filter(Boolean).join(' ');
}

/**
 * L'état d'un ingrédient affiché, d'après les manquants de l'évaluation. Le manquant désigne sa ligne par
 * sa position (`ingredient_index`, la même que l'anneau « 7/8 ») ; elle n'est retenue que si le nom
 * concorde, car l'ordre du serveur n'est pas garanti identique à celui de la fiche. Sinon, repli sur le
 * nom. Un manquant à acheter l'emporte sur un doute. Un ingrédient sans manquant n'a pas d'état.
 */
export function ingredientStates(
  ingredients: readonly { id: string; ingredient_name: string }[],
  missing: readonly StockMissing[] | undefined,
): Map<string, IngredientState> {
  const states = new Map<string, IngredientState>();
  const mark = (id: string, state: IngredientState) => { if (states.get(id) !== 'buy') states.set(id, state); };
  for (const item of missing ?? []) {
    const key = looseKey(item.ingredient_name);
    if (!key) continue;
    const state: IngredientState = needsPurchase(item) ? 'buy' : 'verify';
    const byIndex = ingredients[item.ingredient_index];
    if (byIndex && looseKey(byIndex.ingredient_name) === key) { mark(byIndex.id, state); continue; }
    for (const ingredient of ingredients) if (looseKey(ingredient.ingredient_name) === key) mark(ingredient.id, state);
  }
  return states;
}

/**
 * La quantité pour les portions choisies ; null si elle n'est pas enregistrée. Au centième à partir de 1,
 * trois chiffres significatifs en dessous : 0,004 kg de safran ne devient pas « 0 ».
 */
export function scaledQuantity(quantity: number | null, scale: number | null): number | null {
  if (quantity == null) return null;
  const value = scale == null ? quantity : quantity * scale;
  if (value === 0) return 0;
  return Math.abs(value) >= 1 ? Math.round(value * 100) / 100 : Number(value.toPrecision(3));
}

/** « 50 g de riz » : une ligne de manquant, telle que l'ancien écran la lisait. */
export function missingLine(item: StockMissing): string {
  const amount = item.quantity != null ? ` · ${formatNumber(item.quantity)} ${item.unit ?? ''}`.trimEnd() : ' · quantité à préciser';
  return `${needsPurchase(item) ? 'À acheter' : 'En stock, quantité à vérifier'} : ${item.ingredient_name}${amount}${item.is_essential === false ? ' (facultatif)' : ''}.`;
}

/** Libellés du type de repas, repris de l'ancien écran. */
export const MEAL_LABELS: Record<string, string> = {
  breakfast: 'Petit-déjeuner', lunch: 'Déjeuner', dinner: 'Dîner', snack: 'Collation', starter: 'Entrée', dessert: 'Dessert',
};
