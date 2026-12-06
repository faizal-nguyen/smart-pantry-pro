import { formatNumber, isPackagingUnit } from '@smart/shared';
import { gaugeStep, quarterLabel, type NoneReason, type UsedLotLine, type UsedRow } from '@/lib/cookingReview';

// Abbreviations and units of 1 or 2 letters stay as they are (« 2 g », « 2 tsp »).
const ABBREVIATIONS = new Set(['tsp', 'tbsp', 'pcs', 'cas', 'cac']);
/** « 2 boîte » reads « 2 boîtes »; 1,5 stays singular, as in French. */
function unitFor(quantity: number, unit: string): string {
  const word = unit.trim();
  if (quantity < 2 || !/^\p{L}{3,}$/u.test(word) || /[sxz]$/i.test(word) || ABBREVIATIONS.has(word.toLowerCase())) return word;
  return `${word}s`;
}

/** « 320 g », « 1 ½ boîte », « 2 bouteilles »: quarters for a packaging, the number alone without a unit. */
export function amountText(quantity: number, unit: string | null | undefined): string {
  const number = unit && isPackagingUnit(unit) ? quarterLabel(quantity) : formatNumber(quantity, { maximumFractionDigits: 3 });
  return unit?.trim() ? `${number} ${unitFor(quantity, unit)}` : number;
}

/** What a gauge takes: « ¼ de bouteille », « ½ d’unité », « 1 ¼ bouteille »; a mass or a volume as an amount (« 0,5 kg »). */
export function removedText(quantity: number, unit: string): string {
  const label = quarterLabel(quantity);
  if (gaugeStep(unit) == null || quantity >= 1 || !['¼', '½', '¾'].includes(label)) return amountText(quantity, unit);
  return `${label} ${/^[aeiouyhâàéèêîïôûœ]/i.test(unit.trim()) ? 'd’' : 'de '}${unit.trim()}`;
}

/** What a row takes, unit by unit in the order of its lots, never added across units: « 100 g + 0,05 kg ». */
export function takenText(lines: readonly UsedLotLine[], say: (quantity: number, unit: string) => string = amountText): string {
  const totals = lines.reduce((sum, line) => {
    const unit = line.lot.unit ?? '';
    return new Map(sum).set(unit, (sum.get(unit) ?? 0) + line.taken);
  }, new Map<string, number>());
  return [...totals].filter(([, quantity]) => quantity > 0)
    .map(([unit, quantity]) => say(Math.round(quantity * 1e9) / 1e9, unit)).join(' + ');
}

/** What the recipe asks, or that it gives no amount. */
export function recipeText(row: Pick<UsedRow, 'quantity' | 'unit'>): string {
  return row.quantity == null ? 'sans quantité' : amountText(row.quantity, row.unit);
}

export const NONE_TEXT: Record<Exclude<NoneReason, 'trace'>, string> = {
  absent: 'pas dans ton stock',
  quantity: 'quantité non précisée, je n’y touche pas',
  unit: 'unité à préciser, je n’y touche pas',
  water: 'eau du robinet, jamais suivie',
};

/** Why an ingredient takes nothing: « une pincée » is said with its amount. */
export function noneText(row: Pick<UsedRow, 'quantity' | 'unit'>, reason: NoneReason): string {
  return reason === 'trace' ? `${recipeText(row)}, je n’y touche pas` : NONE_TEXT[reason];
}

/** The line under the name of an ingredient taken. */
export function takeText(row: Extract<UsedRow, { group: 'take' }>): string {
  const recipe = recipeText(row);
  switch (row.status) {
    case 'recipe': return `${recipe}, comme la recette`;
    case 'partial': return `Tout ce qu’il restait · la recette en demandait ${recipe}`;
    case 'corrected': return row.quantity == null ? 'Corrigé' : `Corrigé · la recette disait ${recipe}`;
    case 'untouched': return row.quantity == null ? 'Rien retiré' : `Rien retiré · la recette disait ${recipe}`;
  }
}
