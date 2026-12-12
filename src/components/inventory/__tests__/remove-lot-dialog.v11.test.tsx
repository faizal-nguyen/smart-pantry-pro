// La confirmation de « Supprimer… » d'un lot, que le stock de la nouvelle interface ouvre (StockScreen).
// Retrait de l'ancienne interface (2026-12-12) : elle n'était vérifiée qu'à travers l'ancien écran Stock.
import { act, fireEvent, render, screen } from '@testing-library/react';
import RemoveLotDialog from '../RemoveLotDialog';
import type { InventoryItem } from '@/hooks/useInventory';

const LOT = { id: 'a', product_id: 'p-a', quantity: 2.5, unit: 'kg', location: 'Cave', product: { id: 'p-a', name: 'Pommes de terre', category: '', unit_type: 'kg' } } as InventoryItem;

test('le focus part sur « Garder » : une suppression n’est jamais à une touche', () => {
  render(<RemoveLotDialog item={LOT} onConfirm={jest.fn()} onOpenChange={jest.fn()} />);
  expect(screen.getByRole('alertdialog', { name: 'Supprimer Pommes de terre du stock ?' })).toBeTruthy();
  expect(screen.getByText('2,5 kg · Cave')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Garder' })).toHaveFocus();
});

test('« Garder » ferme sans rien supprimer', () => {
  const confirm = jest.fn(), change = jest.fn();
  render(<RemoveLotDialog item={LOT} onConfirm={confirm} onOpenChange={change} />);
  fireEvent.click(screen.getByRole('button', { name: 'Garder' }));
  expect(change).toHaveBeenCalledWith(false);
  expect(confirm).not.toHaveBeenCalled();
});

test('pendant la suppression, les boutons attendent et la fenêtre ne se ferme pas ; le lot lu à l’ouverture est envoyé', async () => {
  let answer!: () => void;
  const confirm = jest.fn(() => new Promise<void>(resolve => { answer = resolve; }));
  const change = jest.fn();
  render(<RemoveLotDialog item={LOT} onConfirm={confirm} onOpenChange={change} />);
  fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }));
  expect(confirm).toHaveBeenCalledWith(LOT);
  expect(screen.getByRole('button', { name: 'Suppression…' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Garder' })).toBeDisabled();
  fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Escape' });
  expect(change).not.toHaveBeenCalled();
  await act(async () => answer());
  expect(screen.getByRole('button', { name: 'Supprimer' })).toBeEnabled();
});

test('un refus reste dans la fenêtre avec sa raison', async () => {
  const confirm = jest.fn().mockRejectedValue(new Error('Ce lot a changé : relis-le avant de le supprimer.'));
  render(<RemoveLotDialog item={LOT} onConfirm={confirm} onOpenChange={jest.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }));
  expect((await screen.findByRole('alert')).textContent).toBe('Ce lot a changé : relis-le avant de le supprimer.');
  expect(screen.getByRole('alertdialog')).toBeTruthy();
});
