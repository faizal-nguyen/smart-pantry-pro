import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import BulkStockDialog from '../BulkStockDialog';
import StockSelectionBar from '../StockSelectionBar';
import type { InventoryItem } from '@/hooks/useInventory';

jest.mock('@/hooks/useStorageLocations', () => ({ useStorageLocations: () => ({ custom: [{ id: 'c1', name: 'Cave', kind: 'pantry', sort_order: 0 }], available: true, create: jest.fn() }) }));
const lot = (id: string, name: string, quantity = 1, unit = 'pièce'): InventoryItem =>
  ({ id, product_id: `p-${id}`, quantity, unit, product: { id: `p-${id}`, name, category: '', unit_type: unit } } as InventoryItem);
const LOTS = [lot('a', 'Riz', 2, 'paquet'), lot('b', 'Farine', 500, 'g')];

describe('the selection bar', () => {
  test('says how many lots are selected and offers the two actions only with a selection', () => {
    const handlers = { onSelectAll: jest.fn(), onClear: jest.fn(), onMove: jest.fn(), onEmpty: jest.fn(), onOpen: jest.fn(), onDone: jest.fn() };
    const { rerender } = render(<StockSelectionBar count={0} visible={5} {...handlers} />);
    expect(screen.getByRole('status').textContent).toBe('Aucun lot sélectionné');
    expect(screen.getByRole('button', { name: 'Déplacer…' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Marquer épuisés' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Tout sélectionner (5)' }));
    expect(handlers.onSelectAll).toHaveBeenCalled();
    rerender(<StockSelectionBar count={5} visible={5} {...handlers} />);
    expect(screen.getByRole('status').textContent).toBe('5 lots sélectionnés');
    fireEvent.click(screen.getByRole('button', { name: 'Tout désélectionner' }));
    fireEvent.click(screen.getByRole('button', { name: 'Déplacer…' }));
    fireEvent.click(screen.getByRole('button', { name: 'Marquer épuisés' }));
    fireEvent.click(screen.getByRole('button', { name: 'Marquer ouverts…' }));
    fireEvent.click(screen.getByRole('button', { name: 'Terminer la sélection' }));
    expect([handlers.onClear, handlers.onMove, handlers.onEmpty, handlers.onOpen, handlers.onDone].every(handler => handler.mock.calls.length === 1)).toBe(true);
  });

  test('over 100 lots, the actions say to reduce the selection', () => {
    render(<StockSelectionBar count={101} visible={120} onSelectAll={jest.fn()} onClear={jest.fn()} onMove={jest.fn()} onEmpty={jest.fn()} onOpen={jest.fn()} onDone={jest.fn()} />);
    expect(screen.getByText('Réduis la sélection à 100 lots au plus.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Déplacer…' })).toBeDisabled();
  });
});

describe('the bulk confirmation', () => {
  test('a move lists the lots, asks where, and confirms once, with the lots as listed at opening', async () => {
    const confirm = jest.fn().mockResolvedValue(undefined);
    const { rerender } = render(<BulkStockDialog action="move" lots={LOTS} today="2026-12-01" onConfirm={confirm} onOpenChange={jest.fn()} />);
    rerender(<BulkStockDialog action="move" lots={[LOTS[0]]} today="2026-12-01" onConfirm={confirm} onOpenChange={jest.fn()} />);
    expect(screen.getByText('Choisis où les ranger, « Aucun emplacement » compris.')).toBeTruthy();
    const list = screen.getByRole('list', { name: 'Lots concernés' });
    expect(within(list).getAllByRole('listitem').map(item => item.textContent)).toEqual(['Riz · 2 paquet', 'Farine · 500 g']);
    expect(screen.getByRole('button', { name: 'Déplacer 2 lots' })).toBeDisabled();
    fireEvent.change(screen.getByRole('combobox', { name: 'Ranger dans' }), { target: { value: 'Cave' } });
    fireEvent.click(screen.getByRole('button', { name: 'Déplacer 2 lots' }));
    await waitFor(() => expect(confirm).toHaveBeenCalledWith(LOTS, { location: 'Cave' }));
  });

  test('moving to no location is a choice of its own', async () => {
    const confirm = jest.fn().mockResolvedValue(undefined);
    render(<BulkStockDialog action="move" lots={LOTS} today="2026-12-01" onConfirm={confirm} onOpenChange={jest.fn()} />);
    fireEvent.change(screen.getByRole('combobox', { name: 'Ranger dans' }), { target: { value: 'Frigo' } });
    fireEvent.change(screen.getByRole('combobox', { name: 'Ranger dans' }), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Déplacer 2 lots' }));
    await waitFor(() => expect(confirm).toHaveBeenCalledWith(LOTS, { location: null }));
  });

  test('marking empty says it can be undone, and a refusal stays in the dialog with its reason', async () => {
    const confirm = jest.fn().mockRejectedValue(new Error('Un des lots a changé : vérifie la sélection et confirme de nouveau.'));
    render(<BulkStockDialog action="empty" lots={LOTS} today="2026-12-01" onConfirm={confirm} onOpenChange={jest.fn()} />);
    expect(screen.getByText(/annulable en une fois/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Marquer 2 lots épuisés' }));
    expect((await screen.findByRole('alert')).textContent).toBe('Un des lots a changé : vérifie la sélection et confirme de nouveau.');
    expect(confirm).toHaveBeenCalledWith(LOTS, {});
  });
});

// V11-05 E4: lots marked opened on a day, in one command; never in the future.
describe('marking lots opened', () => {
  test('on today by default, a day can be chosen, never later than today', async () => {
    const confirm = jest.fn().mockResolvedValue(undefined);
    render(<BulkStockDialog action="open" lots={LOTS} today="2026-12-01" onConfirm={confirm} onOpenChange={jest.fn()} />);
    expect(screen.getByRole('heading', { name: 'Marquer 2 lots ouverts' })).toBeTruthy();
    expect(screen.getByText(/Leur repère de conservation repart du jour d’ouverture/)).toBeTruthy();
    const day = screen.getByLabelText('Ouverts le') as HTMLInputElement;
    expect(day.value).toBe('2026-12-01');
    expect(day.max).toBe('2026-12-01');
    fireEvent.change(day, { target: { value: '2026-12-02' } });
    expect(screen.getByText('Un lot ne peut pas être ouvert dans le futur.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Marquer 2 lots ouverts' })).toBeDisabled();
    fireEvent.change(day, { target: { value: '2026-11-28' } });
    fireEvent.click(screen.getByRole('button', { name: 'Marquer 2 lots ouverts' }));
    await waitFor(() => expect(confirm).toHaveBeenCalledWith(LOTS, { opened_at: '2026-11-28' }));
  });
  // Review 2026-12-01: several lots marked opened never move the day of one already opened.
  test('among several lots, those already opened keep their day: said, and left out of the command', async () => {
    const confirm = jest.fn().mockResolvedValue(undefined);
    const opened = { ...LOTS[0], opened_at: '2026-11-20' };
    render(<BulkStockDialog action="open" lots={[opened, LOTS[1]]} today="2026-12-01" onConfirm={confirm} onOpenChange={jest.fn()} />);
    expect(screen.getByText('1 lot déjà ouvert garde sa date.')).toBeTruthy();
    expect(screen.getByText(/Ouvert le 20\/11/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Marquer 1 lot ouvert' }));
    await waitFor(() => expect(confirm).toHaveBeenCalledWith([LOTS[1]], { opened_at: '2026-12-01' }));
  });
  test('a lot already opened shows its day to correct, or « Pas encore ouvert »', async () => {
    const confirm = jest.fn().mockResolvedValue(undefined);
    const opened = { ...LOTS[0], opened_at: '2026-11-20' };
    render(<BulkStockDialog action="open" lots={[opened]} today="2026-12-01" onConfirm={confirm} onOpenChange={jest.fn()} />);
    expect(screen.getByRole('heading', { name: 'Date d’ouverture' })).toBeTruthy();
    expect((screen.getByLabelText('Ouvert le') as HTMLInputElement).value).toBe('2026-11-20');
    fireEvent.click(screen.getByRole('button', { name: 'Pas encore ouvert' }));
    await waitFor(() => expect(confirm).toHaveBeenCalledWith([opened], { opened_at: null }));
  });
});
