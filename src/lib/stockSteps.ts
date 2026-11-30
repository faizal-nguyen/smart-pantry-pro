/**
 * V11-05 E5 (D7, decided 2026-11-30) — the quick steps on a stock row. Pieces and packaging
 * (paquet, pot, tube: units without conversion) step by one unit; weights and volumes by half or
 * to nothing, since « − 1 » on 500 g means nothing. Pure: the page sends the resulting quantity.
 */
import { describeUnit } from '@smart/shared';

export type StockStep = 'minus' | 'plus' | 'half' | 'empty';

const round = (value: number) => Math.round(value * 1000) / 1000;

/** The steps a lot offers; none without a known, finite quantity and its unit. */
export function stepsFor(quantity: number, unit: string | null | undefined): StockStep[] {
  if (!Number.isFinite(quantity) || quantity < 0 || !unit?.trim()) return [];
  const dimension = describeUnit(unit)?.dimension;
  return dimension === 'mass' || dimension === 'volume' ? ['half', 'empty'] : ['minus', 'plus'];
}

/** The quantity after one step: never below nothing, a half kept to three decimals and above 0. */
export function applyStep(quantity: number, step: StockStep): number {
  switch (step) {
    case 'minus': return Math.max(0, round(quantity - 1));
    case 'plus': return round(quantity + 1);
    case 'half': return quantity > 0 ? Math.max(0.001, round(quantity / 2)) : 0;
    case 'empty': return 0;
  }
}
