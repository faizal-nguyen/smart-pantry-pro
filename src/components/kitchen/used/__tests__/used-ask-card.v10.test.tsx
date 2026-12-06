import { render, screen, within } from '@testing-library/react';
import type { StockIngredient, StockLot } from '@smart/shared';
import { buildUsedReview, type AskRow, type UsedChoices } from '@/lib/cookingReview';
import UsedAskCard from '../UsedAskCard';

jest.mock('@/hooks/useProductSetting', () => ({ useProductSetting: () => ({ isLoading: false, isError: false, available: false, setting: null, save: jest.fn(), refetch: jest.fn() }) }));

// V11-03 E5b, independent review of 6 December 2026: what the card says is what the review takes.
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const lot = (n: number, product_name: string, quantity: number, unit: string, extra: Partial<StockLot> = {}): StockLot =>
  ({ id: id(n), product_id: id(100 + n), product_name, quantity, unit, stock_version: 1, ...extra });
const ingredient = (ingredient_name: string, quantity: number, unit: string): StockIngredient => ({ ingredient_name, quantity, unit, is_essential: true });
const AIL = lot(1, 'Ail', 100, 'g', { expiry_date: '2026-12-10' }), POUDRE = lot(2, 'Ail en poudre', 1, 'kg');
const HUILE = lot(3, 'Huile d’olive', 1, 'bouteille');

function card(ingredients: StockIngredient[], lots: StockLot[], choices: UsedChoices, index: number) {
  const row = buildUsedReview({ ingredients, lots, base: 2, servings: 2, choices }).rows.find(item => item.index === index) as AskRow;
  expect(row.group).toBe('ask');
  return render(<UsedAskCard row={row} onChoice={jest.fn()} onEdit={jest.fn()} onPackagingSaved={jest.fn()} />);
}

test('an amount taken from another product than the one asked about is said in its own unit', () => {
  card([ingredient('Ail', 2, 'gousse')], [AIL, POUDRE], { 0: { kind: 'amount', quantity: 0.5, unit: 'kg', lot: POUDRE.id } }, 0);
  expect(screen.getByRole('button', { name: '0,5 kg, préciser Ail' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('status').textContent).toBe('Je retire 0,5 kg.');
});

test('an amount spread over lots in different units is never added up', () => {
  const more = lot(4, 'Ail', 1, 'kg', { expiry_date: '2026-12-20' });
  card([ingredient('Ail', 2, 'gousse')], [AIL, more], { 0: { kind: 'amount', quantity: 150, unit: 'g' } }, 0);
  expect(screen.getByRole('status').textContent).toBe('Je retire 100 g + 0,05 kg.');
});

test('a level stored above what is left now shows « Comme avant »', () => {
  const oil = [ingredient('Huile d’olive', 2, 'c. à soupe'), ingredient('Huile d’olive', 1, 'c. à café')];
  card(oil, [HUILE], { 0: { kind: 'left', lot: HUILE.id, left: 0.5 }, 1: { kind: 'left', lot: HUILE.id, left: 0.75 } }, 1);
  const gauge = screen.getByRole('group', { name: 'Ce qu’il reste de Huile d’olive' });
  expect(within(gauge).getAllByRole('button').map(button => button.textContent)).toEqual(['Comme avant', '¼', 'Vide']);
  expect(within(gauge).getByRole('button', { name: 'Comme avant' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('status').textContent).toBe('Je n’y touche pas.');
});
