import { createEvent, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { SHOPPING_AISLES } from '@smart/shared';
import AisleOrderDialog from '../AisleOrderDialog';

const DEFAULT_KEYS = SHOPPING_AISLES.map(aisle => aisle.key);
const names = () => within(screen.getByRole('list', { name: 'Rayons, dans l’ordre du magasin' })).getAllByRole('listitem')
  .map(item => item.getAttribute('data-aisle'));
const finePointer = (matches: boolean) => jest.mocked(window.matchMedia).mockImplementation(query => ({
  matches: matches && query === '(hover: hover) and (pointer: fine)', media: query, onchange: null, addListener: jest.fn(),
  removeListener: jest.fn(), addEventListener: jest.fn(), removeEventListener: jest.fn(), dispatchEvent: jest.fn(),
}));

beforeEach(() => finePointer(false));

test('the account order is shown first, then the aisles it leaves out; the ends cannot move further', () => {
  render(<AisleOrderDialog open onOpenChange={jest.fn()} order={['cremerie', 'boissons']} onSave={jest.fn()} />);
  expect(names().slice(0, 3)).toEqual(['cremerie', 'boissons', 'fruits-et-legumes']);
  expect(screen.getByRole('button', { name: 'Monter Crèmerie' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Descendre Autres' })).toBeDisabled();
  for (const button of screen.getAllByRole('button', { name: /^(Monter|Descendre) / })) expect(button).toHaveClass('min-h-11');
});

test('up and down move an aisle, keep the focus on it and say where it is; the default order comes back', () => {
  render(<AisleOrderDialog open onOpenChange={jest.fn()} order={null} onSave={jest.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Descendre Fruits et légumes' }));
  expect(names().slice(0, 2)).toEqual(['boulangerie', 'fruits-et-legumes']);
  expect(screen.getByRole('button', { name: 'Descendre Fruits et légumes' })).toHaveFocus();
  expect(screen.getByRole('status')).toHaveTextContent('Fruits et légumes : 2e sur 12.');
  fireEvent.click(screen.getByRole('button', { name: 'Monter Fruits et légumes' }));
  expect(screen.getByRole('status')).toHaveTextContent('Fruits et légumes : 1er sur 12.');
  // At the top, « Monter » is disabled: the focus goes to « Descendre » rather than being lost.
  expect(screen.getByRole('button', { name: 'Descendre Fruits et légumes' })).toHaveFocus();
  fireEvent.click(screen.getByRole('button', { name: 'Monter Autres' }));
  fireEvent.click(screen.getByRole('button', { name: 'Revenir à l’ordre par défaut' }));
  expect(names()).toEqual(DEFAULT_KEYS);
  expect(screen.getByRole('status')).toHaveTextContent('Ordre par défaut rétabli.');
});

test('the order is saved as keys, the default one as none; a refusal stays in the dialog', async () => {
  const onSave = jest.fn().mockRejectedValueOnce(new Error('Choix non enregistré. Réessayez.')).mockResolvedValue(undefined);
  const onOpenChange = jest.fn();
  const { rerender } = render(<AisleOrderDialog open onOpenChange={onOpenChange} order={null} onSave={onSave} />);
  fireEvent.click(screen.getByRole('button', { name: 'Monter Autres' }));
  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer l’ordre' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Choix non enregistré. Réessayez.');
  expect(onSave).toHaveBeenLastCalledWith([...DEFAULT_KEYS.slice(0, 10), 'autres', 'maison-entretien']);
  expect(onOpenChange).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Revenir à l’ordre par défaut' }));
  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer l’ordre' }));
  await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  expect(onSave).toHaveBeenLastCalledWith(null);
  // Opened again, the dialog starts from the saved order, not from the last edit.
  rerender(<AisleOrderDialog open={false} onOpenChange={onOpenChange} order={['boissons']} onSave={onSave} />);
  rerender(<AisleOrderDialog open onOpenChange={onOpenChange} order={['boissons']} onSave={onSave} />);
  expect(names()[0]).toBe('boissons');
});

test('with a fine pointer, an aisle is dragged onto another; on touch, nothing is draggable', () => {
  finePointer(true);
  const { unmount } = render(<AisleOrderDialog open onOpenChange={jest.fn()} order={null} onSave={jest.fn()} />);
  const item = (key: string) => screen.getAllByRole('listitem').find(row => row.getAttribute('data-aisle') === key)!;
  expect(item('boissons')).toHaveAttribute('draggable', 'true');
  fireEvent.dragStart(item('boissons'), { dataTransfer: { setData: jest.fn(), effectAllowed: '' } });
  const over = createEvent.dragOver(item('fruits-et-legumes'), { dataTransfer: { dropEffect: '' } });
  fireEvent(item('fruits-et-legumes'), over);
  expect(over.defaultPrevented).toBe(true);
  fireEvent.drop(item('fruits-et-legumes'), { dataTransfer: {} });
  expect(names().slice(0, 2)).toEqual(['boissons', 'fruits-et-legumes']);
  expect(screen.getByRole('status')).toHaveTextContent('Boissons : 1er sur 12.');
  unmount();
  finePointer(false);
  render(<AisleOrderDialog open onOpenChange={jest.fn()} order={null} onSave={jest.fn()} />);
  expect(item('boissons')).not.toHaveAttribute('draggable');
});

test('while the order is being saved, nothing moves: buttons disabled, rows no longer draggable', async () => {
  finePointer(true);
  let settle: () => void = () => undefined;
  const onSave = jest.fn(() => new Promise<void>(resolve => { settle = resolve; }));
  render(<AisleOrderDialog open onOpenChange={jest.fn()} order={null} onSave={onSave} />);
  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer l’ordre' }));
  expect(screen.getByRole('button', { name: 'Descendre Boulangerie' })).toBeDisabled();
  expect(screen.getAllByRole('listitem').find(row => row.getAttribute('data-aisle') === 'boissons')).not.toHaveAttribute('draggable');
  settle();
  await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
});
