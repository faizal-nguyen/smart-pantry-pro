import { describeUnit, formatNumber, isPackagingUnit, normalizeIngredientName, samePackagingUnit } from '@smart/shared';
import { gaugeLevels, quarterLabel, type AskRow, type TakeRow, type UsedChoice } from '@/lib/cookingReview';
import { amountText, removedText, takenText } from '@/lib/cookingReviewText';

/**
 * V11-03 E5b — what the lines of « Ce que tu as utilisé » say and offer, taken out of the former
 * components (UsedAskCard, UsedTakeList) unchanged (removed with the old interface, 2026-12-12); read by the cooking mode.
 */
const exact = (value: number) => Math.round(value * 1e9) / 1e9;

/** What this ingredient takes, as the review settled it, in the unit of each lot: the truth whatever was picked. */
export function usedResultText(row: AskRow): string {
  const taken = takenText(row.lines, removedText);
  return taken ? `Je retire ${taken}.` : 'Je n’y touche pas.';
}

export interface GaugeLevel {
  level: number;
  label: string;
  pressed: boolean;
  /** What a tap records: nothing for « Comme avant », otherwise what is left. */
  choice: UsedChoice | null;
}
export interface GaugeModel {
  levels: GaugeLevel[];
  /** The opened packaging, drawn at its level: 1 ¾ shows ¾, 1 shows full. */
  fill: number;
}

/** « Il en reste combien ? »: as before, then down by quarters (a packaging) or by pieces. */
export function gaugeModel(row: AskRow, step: number): GaugeModel {
  const { lot, before } = row;
  // A level picked here, « Comme avant » once above what is left now; « Comme avant » when nothing is chosen;
  // none after an amount set in the sheet. A level picked out of the steps shown is added to them.
  const picked = row.choice?.kind === 'left' ? Math.min(row.choice.left, before) : row.choice ? null : before;
  const steps = gaugeLevels(before, step);
  const levels = picked == null || steps.includes(picked) ? steps : [...steps, picked].sort((a, b) => b - a);
  const left = exact(before - row.lines.filter(line => line.lot.id === lot.id).reduce((sum, line) => sum + line.taken, 0));
  const label = (level: number, index: number) => index === 0 ? 'Comme avant'
    : level === 0 ? (step === 1 ? 'Plus rien' : 'Vide') : step === 1 ? formatNumber(level, { maximumFractionDigits: 2 }) : quarterLabel(level);
  return {
    levels: levels.map((level, index) => ({ level, label: label(level, index), pressed: picked === level,
      choice: index === 0 ? null : { kind: 'left', lot: lot.id, left: level } })),
    fill: left <= 0 ? 0 : exact(left % 1) || 1,
  };
}

/** Optional: what one packaging holds, so that next time the recipe's grams or litres convert. */
export function asksPackaging(row: AskRow): boolean {
  const dimension = describeUnit(row.unit)?.dimension;
  return isPackagingUnit(row.lot.unit) && (dimension === 'mass' || dimension === 'volume') && !samePackagingUnit(row.lot.packaging?.count_unit, row.lot.unit);
}

/** « 1 boîte = 400 g, ton conditionnement »: the packaging a line went through. */
export function takePackagingText(row: TakeRow): string | null {
  const lot = row.lines.find(line => line.viaPackaging && line.lot.packaging)?.lot;
  return lot?.packaging ? `1 ${lot.packaging.count_unit} = ${amountText(lot.packaging.quantity, lot.packaging.unit)}, ton conditionnement` : null;
}

/** Each lot is named when a line takes from several, or from a product named otherwise. */
export const takeLotsNamed = (row: TakeRow): boolean =>
  row.lines.length > 1 || row.lines.some(line => normalizeIngredientName(line.lot.product_name) !== normalizeIngredientName(row.name));
