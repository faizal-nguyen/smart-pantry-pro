import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import StockRow, { type StockRowProps } from '../StockRow';
import type { InventoryItem } from '@/hooks/useInventory';

const NOW = new Date('2026-11-30T10:00:00Z');
const lot = (extra: Partial<InventoryItem> = {}): InventoryItem => ({
  id: 'lot-1', product_id: 'p-1', quantity: 2, unit: 'paquet', expiry_date: '2026-12-02', location: 'Placard',
  product: { id: 'p-1', name: 'Riz', category: 'epicerie', unit_type: 'paquet' }, ...extra,
} as InventoryItem);
const renderRow = (props: Partial<StockRowProps> = {}) => {
  const handlers = { onStep: jest.fn(), onEdit: jest.fn(), onSheet: jest.fn(), onShopping: jest.fn(), onDiscard: jest.fn(), onMove: jest.fn(), onEmpty: jest.fn(), onOpen: jest.fn(), onRemove: jest.fn() };
  const item = props.item ?? lot();
  render(<MemoryRouter><ul><StockRow item={item} now={NOW} quantity={item.quantity} pending={false} {...handlers} {...props} /></ul></MemoryRouter>);
  return handlers;
};

test('a lot in packets steps by one; each step names the lot for a screen reader', () => {
  const { onStep } = renderRow();
  const group = screen.getByRole('group', { name: 'Ajuster la quantité de Riz' });
  expect(within(group).getAllByRole('button').map(button => button.textContent)).toEqual(['−', '+']);
  fireEvent.click(screen.getByRole('button', { name: 'Retirer 1 paquet de Riz' }));
  fireEvent.click(screen.getByRole('button', { name: 'Ajouter 1 paquet à Riz' }));
  expect(onStep.mock.calls).toEqual([['minus'], ['plus']]);
});

test('a lot in grams keeps half or none, shown with a decimal comma', () => {
  const { onStep } = renderRow({ item: lot({ quantity: 0.5, unit: 'kg' }), quantity: 0.5 });
  expect(screen.getByText(/0,5 kg/)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Garder la moitié de Riz' }));
  fireEvent.click(screen.getByRole('button', { name: 'Il n’en reste plus de Riz' }));
  expect(onStep.mock.calls).toEqual([['half'], ['empty']]);
});

test('a stepped quantity shows as waiting and is announced with its value; at nothing only « + » stays', () => {
  renderRow({ quantity: 0, pending: true });
  expect(screen.getByText(/0 paquet · épuisé/)).toBeTruthy();
  expect(screen.getByText('En attente…')).toBeTruthy();
  expect(document.querySelector('[aria-live="polite"]')?.textContent).toBe('En attente… Riz : 0 paquet');
  expect(screen.getByRole('button', { name: 'Retirer 1 paquet de Riz' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Ajouter 1 paquet à Riz' })).toBeEnabled();
});

test('no step without a known quantity; the row keeps its correction, recipes and menu', () => {
  const { onEdit } = renderRow({ quantity: Number.NaN });
  expect(screen.queryByRole('group', { name: /Ajuster/ })).toBeNull();
  expect(screen.getByText('Quantité à vérifier')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Corriger Riz' }));
  expect(onEdit).toHaveBeenCalled();
  expect(screen.getByRole('link', { name: /Cuisiner avec/ })).toHaveAttribute('href', '/kitchen/recipes?ingredient=p-1&ingredient_name=Riz');
  expect(screen.getByRole('button', { name: 'Autres actions pour Riz' })).toBeTruthy();
});

test('grouped, the lot name is a level-3 heading', () => {
  renderRow({ heading: 'h3' });
  expect(screen.getByRole('heading', { level: 3, name: /Riz/ })).toBeTruthy();
});

test('in selection mode, a box names the lot and the quick steps wait', () => {
  const onSelect = jest.fn();
  renderRow({ selecting: true, selected: false, onSelect });
  fireEvent.click(screen.getByRole('checkbox', { name: 'Sélectionner Riz' }));
  expect(onSelect).toHaveBeenCalledWith(true);
  expect(screen.getByRole('button', { name: 'Ajouter 1 paquet à Riz' })).toBeDisabled();
});

// Review 2026-11-30: a lost reply blocked the lot's steps with no way to send the correction again.
test('a correction with no known outcome shows as such, steps wait, and it can be sent again', () => {
  const onRetry = jest.fn();
  renderRow({ quantity: 3, pending: true, failed: true, onRetry });
  expect(document.querySelector('[aria-live="polite"]')?.textContent).toBe('Non confirmée');
  expect(screen.getByRole('button', { name: 'Ajouter 1 paquet à Riz' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Renvoyer la correction de Riz' }));
  expect(onRetry).toHaveBeenCalled();
});

// V11-05 E4: a marker for a lot without a date, the day it was opened, and the menu to mark it.
test('a lot without a date shows its marker as an estimation; an opened lot its day; the menu marks or corrects the opening', async () => {
  const hint = { from: '2026-12-05', to: '2026-12-07', start: { date: '2026-12-01', kind: 'stored' as const }, state: 'unopened' as const, place: 'fridge' as const,
    duration: { min: 4, max: 6, unit: 'day' as const }, entry: null, source: null, version: 'conservation-guide-2026-12-01' };
  const handlers = renderRow({ item: lot({ expiry_date: undefined, opened_at: '2026-11-28' }), hint });
  expect(screen.getByText('Repère : du 05/12 au 07/12 · estimation')).toHaveAttribute('data-estimate', 'true');
  expect(screen.getByText('Ouvert le 28/11')).toBeTruthy();
  await userEvent.setup().click(screen.getByRole('button', { name: 'Autres actions pour Riz' }));
  await userEvent.setup().click(await screen.findByRole('menuitem', { name: 'Date d’ouverture…' }));
  expect(handlers.onOpen).toHaveBeenCalled();
});

// Stock fix 2026-12-06: a lot entered by mistake is removed from the menu, an empty one too.
test('« Supprimer… » is in the menu, also for an empty lot, and opens its confirmation', async () => {
  const user = userEvent.setup();
  const handlers = renderRow({ item: lot({ quantity: 0 }), quantity: 0 });
  await user.click(screen.getByRole('button', { name: 'Autres actions pour Riz' }));
  expect(await screen.findByRole('menuitem', { name: 'Il n’en reste plus' })).toHaveAttribute('aria-disabled', 'true');
  const remove = screen.getByRole('menuitem', { name: 'Supprimer…' });
  expect(remove).not.toHaveAttribute('aria-disabled');
  await user.click(remove);
  expect(handlers.onRemove).toHaveBeenCalledTimes(1);
  expect(handlers.onDiscard).not.toHaveBeenCalled();
});
