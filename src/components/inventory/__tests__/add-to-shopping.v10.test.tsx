import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import AddToShoppingDialog from '../AddToShoppingDialog';
import type { InventoryItem } from '@/hooks/useInventory';
import type { ShoppingItem } from '@/hooks/useShoppingList';

let mockSetting: Record<string, unknown>;
jest.mock('@/hooks/useProductSetting', () => ({ useProductSetting: () => mockSetting }));
jest.mock('@/hooks/useCalendarNow', () => ({ useCalendarNow: () => new Date('2026-12-01T10:00:00Z') }));

const PASTA = '10000000-0000-4000-8000-000000000001';
const lot = (id: string, quantity: number, unit: string, extra: Partial<InventoryItem> = {}) => ({ id, product_id: PASTA, quantity, unit, stock_version: 1,
  expiry_date: null, date_kind: 'unknown', quantity_quality: 'measured', product: { id: PASTA, name: 'Pâtes', category: 'epicerie', unit_type: 'paquet' }, ...extra }) as InventoryItem;
const listed = (quantity: number, unit: string, is_purchased = false) => ({ id: `row-${quantity}-${unit}`, product_id: PASTA, quantity, unit, is_purchased,
  priority: 1, created_at: '', updated_at: '', product: { id: PASTA, name: 'Pâtes', category: null, unit_type: 'paquet' } }) as ShoppingItem;
const threshold = (quantity: number, unit = 'paquet') => ({ isLoading: false, isError: false, available: true,
  setting: { is_staple: true, min_quantity: quantity, min_unit: unit, settings_version: 0 } });

function setup(lots: InventoryItem[], shopping: ShoppingItem[] = []) {
  const onAdd = jest.fn().mockResolvedValue(undefined), onOpenChange = jest.fn();
  render(<AddToShoppingDialog item={lots[0]} lots={lots} shoppingList={shopping} open onOpenChange={onOpenChange} onAdd={onAdd} />);
  return { onAdd, onOpenChange };
}
const quantity = () => screen.getByRole('textbox', { name: 'Quantité à acheter' });
beforeEach(() => { mockSetting = threshold(3); });

test('with a threshold, the deficit is proposed, what the list already holds deducted', async () => {
  const { onAdd, onOpenChange } = setup([lot('a', 1, 'paquet')], [listed(1, 'paquet')]);
  expect(screen.getByText('Il en reste 1 paquet sur 3 ; déjà 1 paquet sur la liste.')).toBeInTheDocument();
  expect(quantity()).toHaveValue('1');
  expect(screen.getByRole('combobox', { name: 'Unité' })).toHaveValue('paquet');
  fireEvent.click(screen.getByRole('button', { name: 'Ajouter aux courses' }));
  await waitFor(() => expect(onAdd).toHaveBeenCalledWith({ quantity: 1, unit: 'paquet' }));
  await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
});

test('what the count leaves aside is said: unverified quantities, lots past their use-by date', () => {
  setup([lot('a', 1, 'paquet', { quantity_quality: 'unknown' }), lot('b', 2, 'paquet', { expiry_date: '2026-11-20', date_kind: 'use_by' })]);
  expect(screen.getByText('D’après des quantités non vérifiées.')).toBeInTheDocument();
  expect(screen.getByText('1 lot à DLC dépassée n’est pas compté.')).toBeInTheDocument();
  expect(quantity()).toHaveValue('2');
});

test('enough in stock, or the deficit already on the list: said, and the quantity is asked', () => {
  setup([lot('a', 4, 'paquet')]);
  expect(screen.getByText('Il en reste assez : 4 paquet pour 3 à garder.')).toBeInTheDocument();
  expect(quantity()).toHaveValue('');
  fireEvent.click(screen.getByRole('button', { name: 'Ajouter aux courses' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Indique une quantité positive.');
});

test('the deficit fully listed already: nothing proposed', () => {
  setup([lot('a', 1, 'paquet')], [listed(2, 'paquet', true)]);
  expect(screen.getByText('Il en reste 1 paquet sur 3 ; déjà 2 paquet sur la liste.')).toBeInTheDocument();
  expect(quantity()).toHaveValue('');
});

test('a stock in another unit than the threshold: to verify, nothing proposed', () => {
  setup([lot('a', 500, 'g')]);
  expect(screen.getByText('Quantité à vérifier : ton stock n’est pas compté en paquet.')).toBeInTheDocument();
  expect(quantity()).toHaveValue('');
  expect(screen.getByRole('combobox', { name: 'Unité' })).toHaveValue('paquet');
});

test('without a threshold, the quantity is asked in the unit of the lot; a setting not read yet does not block', async () => {
  mockSetting = { isLoading: false, isError: false, available: true, setting: null };
  const { onAdd } = setup([lot('a', 1, 'kg')]);
  expect(screen.getByText('Indique la quantité à acheter.')).toBeInTheDocument();
  expect(screen.getByRole('combobox', { name: 'Unité' })).toHaveValue('kg');
  fireEvent.change(quantity(), { target: { value: '2,5' } });
  fireEvent.click(screen.getByRole('button', { name: 'Ajouter aux courses' }));
  await waitFor(() => expect(onAdd).toHaveBeenCalledWith({ quantity: 2.5, unit: 'kg' }));
});

test('a refused add stays in the dialog, with its reason', async () => {
  const onAdd = jest.fn().mockRejectedValue(new Error('Action non confirmée.')), onOpenChange = jest.fn();
  render(<AddToShoppingDialog item={lot('a', 1, 'paquet')} lots={[lot('a', 1, 'paquet')]} shoppingList={[]} open onOpenChange={onOpenChange} onAdd={onAdd} />);
  fireEvent.click(screen.getByRole('button', { name: 'Ajouter aux courses' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Action non confirmée.');
  expect(onOpenChange).not.toHaveBeenCalled();
});
