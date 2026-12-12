import { useState } from 'react';
import { convertQuantityFor, describeUnit, formatNumber, normalizeIngredientName, type StockIngredient, type StockLot } from '@smart/shared';
import { availableFor, relatedLots, type UsedChoice, type UsedReview, type UsedRow } from '@/lib/cookingReview';
import { amountText } from '@/lib/cookingReviewText';
import { parseDecimalInput } from '@/lib/decimalInput';

export interface UsedLineEditorInput {
  row: UsedRow;
  ingredient: StockIngredient;
  review: UsedReview;
  lots: StockLot[];
  onSave: (index: number, choice: UsedChoice | null) => void;
}

/** A shortcut of the amount: « 200 g · la recette », « Tout ce qui reste », « Rien ». */
export interface AmountShortcut { label: string; pressed: boolean; apply: () => void }

const exact = (value: number) => Math.round(value * 1e9) / 1e9;
const round3 = (value: number) => Math.round(value * 1000) / 1000;
const typed = (value: number) => formatNumber(round3(value), { maximumFractionDigits: 3, useGrouping: false });
function convert(quantity: number, from: string | null, to: string, lot?: StockLot): number | null {
  try { return convertQuantityFor(quantity, from, to, lot?.packaging); } catch { return null; }
}
const SIBLINGS: Record<string, string[]> = { mass: ['g', 'kg'], volume: ['ml', 'cl', 'l'] };
/** The ingredient's unit, the lot's, and their kin (g and kg; ml, cl and l) that the lot converts to: never free text. */
function unitOptions(ingredientUnit: string | null, lot: StockLot | undefined): string[] {
  const seeds = [ingredientUnit, lot?.unit].filter((unit): unit is string => !!unit?.trim());
  const candidates = [...seeds, ...seeds.flatMap(unit => SIBLINGS[describeUnit(unit)?.dimension ?? ''] ?? [])];
  const unique = candidates.filter((unit, index) => candidates.findIndex(other =>
    (describeUnit(other)?.unit ?? normalizeIngredientName(other)) === (describeUnit(unit)?.unit ?? normalizeIngredientName(unit))) === index);
  return lot ? unique.filter(unit => convert(1, unit, lot.unit ?? '', lot) !== null) : unique;
}
const STEPS: Record<string, number> = { g: 10, kg: 0.1, mg: 100, ml: 10, cl: 1, dl: 0.5, l: 0.1, 'c. a soupe': 1, 'c. a cafe': 1, piece: 0.5 };
/** g and ml by 10, kg and l by 0,1, cl by 1, pieces by half, packagings by quarters. */
const stepFor = (unit: string) => STEPS[describeUnit(unit)?.unit ?? ''] ?? 0.25;

function initialState(row: UsedRow, related: StockLot[]) {
  const choice = row.choice;
  const lot = choice?.kind === 'amount' ? choice.lot ?? '' : choice?.kind === 'left' ? choice.lot
    : row.lines.length === 1 ? row.lines[0].lot.id : related.length === 1 ? related[0].id : '';
  return { lot, choice };
}

/** « Dans ton stock : 1 kg + 500 g », or that the stock has nothing under this name. */
export function usedStockLine(ingredient: StockIngredient, lots: StockLot[]): string {
  const related = relatedLots(ingredient, lots);
  return related.length ? `Dans ton stock : ${related.map(lot => amountText(lot.quantity, lot.unit)).join(' + ')}` : 'Pas dans ton stock sous ce nom.';
}

/**
 * V11-03 E5b (A2) — one ingredient corrected: how much, from which product, bounded by what the stock
 * holds. The logic of the sheet of the former `UsedLineSheet` (removed with the old interface, 2026-12-12).
 */
export function useUsedLineEditor({ row, ingredient, review, lots, onSave }: UsedLineEditorInput) {
  const related = relatedLots(ingredient, lots);
  const start = initialState(row, related);
  const [lotId, setLotId] = useState(start.lot);
  const [searching, setSearching] = useState(related.length === 0);
  const [query, setQuery] = useState('');
  const selected = lotId ? lots.find(lot => lot.id === lotId) : undefined;
  const pool = selected ? [selected] : related;
  const units = unitOptions(row.unit, selected ?? related[0]);
  const [unitState, setUnit] = useState(() => {
    const choice = start.choice;
    return choice?.kind === 'amount' && units.includes(choice.unit) ? choice.unit : row.unit && units.includes(row.unit) ? row.unit : units[0] ?? '';
  });
  const unit = units.includes(unitState) ? unitState : units[0] ?? '';
  const [text, setText] = useState(() => {
    const choice = start.choice;
    if (choice?.kind === 'none') return '0';
    if (choice?.kind === 'amount') return typed(choice.quantity);
    if (row.lines.length) return typed(row.lines.reduce((sum, line) => sum + (convert(line.taken, line.lot.unit, unit, line.lot) ?? 0), 0));
    return row.quantity != null && unit === row.unit ? typed(row.quantity) : '';
  });
  const quantity = parseDecimalInput(text);
  const available = round3(pool.reduce((sum, lot) => sum + (convert(availableFor(review, row.index, lot), lot.unit, unit, lot) ?? 0), 0));
  const over = quantity != null && quantity > available + 1e-9;
  const step = stepFor(unit);
  const ready = quantity != null && !over && !!unit && (quantity === 0 || pool.length > 0);
  const others = lots.filter(lot => lot.quantity > 0 && !related.some(item => item.id === lot.id)
    && (lot.id === lotId || (query.trim() && normalizeIngredientName(lot.product_name).includes(normalizeIngredientName(query))))).slice(0, 8);

  let status: string;
  if (!pool.length && quantity !== 0) status = 'Choisis le produit pris dans ton stock.';
  else if (quantity == null) status = 'Indique la quantité utilisée.';
  else if (over) status = `Ton stock n’en compte que ${amountText(available, unit)}.`;
  else if (quantity === 0) status = 'Je n’y touche pas.';
  else if (selected) status = `Il te restera ${amountText(Math.max(0, exact(availableFor(review, row.index, selected) - (convert(quantity, unit, selected.unit ?? '', selected) ?? 0))), selected.unit)}.`;
  else status = `Il te restera ${amountText(round3(available - quantity), unit)} en tout.`;

  // Another unit: what is typed is converted, through the packaging of the lot; dropped when it cannot be.
  const changeUnit = (next: string) => {
    if (quantity) { const value = convert(quantity, unit, next, selected ?? related[0]); setText(value == null ? '' : typed(value)); }
    setUnit(next);
  };
  // Another product that does not count in this unit: its own unit, and the amount asked again, never carried over.
  const pickLot = (id: string) => {
    const next = unitOptions(row.unit, (id ? lots.find(lot => lot.id === id) : undefined) ?? related[0]);
    if (!next.includes(unit)) { setUnit(next[0] ?? ''); if (quantity) setText(''); }
    setLotId(id);
  };
  const shortcuts: AmountShortcut[] = [
    ...(row.quantity != null && !!row.unit && units.includes(row.unit)
      ? [{ label: `${amountText(row.quantity, row.unit)} · la recette`, pressed: unit === row.unit && quantity === row.quantity, apply: () => { setUnit(row.unit!); setText(typed(row.quantity!)); } }] : []),
    ...(pool.length > 0 && available > 0 ? [{ label: 'Tout ce qui reste', pressed: quantity === available, apply: () => setText(typed(available)) }] : []),
    { label: 'Rien', pressed: quantity === 0, apply: () => setText('0') },
  ];
  const save = () => {
    if (!ready || quantity == null) return;
    if (quantity === 0) onSave(row.index, row.group === 'take' ? { kind: 'none' } : null);
    else onSave(row.index, { kind: 'amount', quantity, unit, ...(lotId ? { lot: lotId } : {}) });
  };

  return {
    related, lotId, pickLot, searching, openSearch: () => setSearching(true), query, setQuery, others,
    units, unit, changeUnit, text, setText, quantity, over, step, available, ready, status, shortcuts, save,
    canLess: !!quantity, canMore: !(quantity != null && quantity >= available),
    less: () => setText(typed(Math.max(0, exact((quantity ?? 0) - step)))),
    more: () => setText(typed(Math.min(available, exact((quantity ?? 0) + step)))),
  };
}

export type UsedLineEditor = ReturnType<typeof useUsedLineEditor>;
