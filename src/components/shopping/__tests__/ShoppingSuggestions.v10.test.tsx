import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ShoppingSuggestions, { type ShoppingSuggestionsProps } from '../ShoppingSuggestions';
import type { FrequentView, RestockView } from '@/hooks/useShoppingSuggestions';

const OWNER = '00000000-0000-4000-8000-000000000001';
const RICE = '10000000-0000-4000-8000-000000000001';
const PASTA = '10000000-0000-4000-8000-000000000002';
const MILK = '10000000-0000-4000-8000-000000000003';
const NOW = new Date('2026-12-01T10:00:00Z');
const restockItem = (extra: Partial<RestockView> = {}): RestockView => ({
  productId: RICE, name: 'Riz', kind: 'deficit', quantity: 0.75, unit: 'kg', counted: 0.25, threshold: { quantity: 1, unit: 'kg' },
  unverified: false, reason: null, expiredUseBy: 0, mark: 1, lastStoredAt: null, ...extra,
});
const PASTA_VERIFY = restockItem({ productId: PASTA, name: 'Pâtes', kind: 'verify', quantity: null, unit: 'paquet', counted: 0,
  threshold: { quantity: 2, unit: 'paquet' }, reason: 'unit', lastStoredAt: '2026-11-20T10:00:00Z' });
const MILK_FREQUENT: FrequentView = { productId: MILK, name: 'Lait', count: 3, lastStoredAt: '2026-11-22T10:00:00Z', quantity: 2, unit: 'l' };
const DISMISSED = `v10-routine:${OWNER}:shopping-suggestions-dismissed`;

function setup(extra: Partial<ShoppingSuggestionsProps> = {}) {
  const onAdd = jest.fn().mockResolvedValue(null);
  const props: ShoppingSuggestionsProps = { owner: OWNER, status: 'ready', restock: [restockItem(), PASTA_VERIFY], frequent: [MILK_FREQUENT],
    candidates: new Set([RICE, PASTA, MILK]), busy: false, now: NOW, onAdd, onRetry: jest.fn(), ...extra };
  const view = render(<MemoryRouter><ShoppingSuggestions {...props} /></MemoryRouter>);
  const rerender = (next: Partial<ShoppingSuggestionsProps>) => view.rerender(<MemoryRouter><ShoppingSuggestions {...props} {...next} /></MemoryRouter>);
  return { ...view, onAdd, props, rerender };
}
const open = (name: RegExp) => { fireEvent.click(screen.getByText(name)); };
beforeEach(() => localStorage.clear());

test('nothing is shown while the list is not read, nor when there is nothing to propose', () => {
  const { container, rerender } = setup({ status: 'waiting' });
  expect(container).toBeEmptyDOMElement();
  rerender({ status: 'ready', restock: [], frequent: [] });
  expect(container).toBeEmptyDOMElement();
});

test('two folded blocks with their counts; their reasons in words; the folding is kept on the device', () => {
  setup();
  const restock = screen.getByText('Réassort (2)').closest('details')!;
  expect(restock).not.toHaveAttribute('open');
  open(/^Réassort/);
  expect(restock).toHaveAttribute('open');
  expect(within(restock).getByText('Il en reste 0,25 kg sur 1 kg.')).toBeInTheDocument();
  expect(within(restock).getByText('Quantité à vérifier : ton stock n’est pas compté en paquet.')).toBeInTheDocument();
  open(/^Rachats fréquents/);
  expect(screen.getByText('Rangé 3 fois en 60 jours, la dernière il y a 9 jours.')).toBeInTheDocument();
  expect(JSON.parse(localStorage.getItem(`v10-routine:${OWNER}:shopping-suggestions-open`)!)).toEqual({ restock: true, frequent: true });
});

test('« Ajouter » adds the proposed amount in one tap with its origin; the product stays hidden until the list holds it', async () => {
  const { onAdd, rerender } = setup();
  open(/^Réassort/);
  fireEvent.click(screen.getByRole('button', { name: 'Ajouter 0,75 kg de Riz aux courses' }));
  await waitFor(() => expect(onAdd).toHaveBeenCalledWith({ productId: RICE, name: 'Riz', quantity: 0.75, unit: 'kg', origin: 'restock' }));
  await waitFor(() => expect(screen.queryByText('Riz')).not.toBeInTheDocument());
  // The list read again still lacks it (a read lost): it stays hidden; once the list holds it, it is no more a candidate.
  rerender({ candidates: new Set([RICE, PASTA, MILK]) });
  expect(screen.queryByText('Riz')).not.toBeInTheDocument();
  open(/^Rachats fréquents/);
  fireEvent.click(screen.getByRole('button', { name: 'Ajouter 2 l de Lait aux courses' }));
  await waitFor(() => expect(onAdd).toHaveBeenLastCalledWith({ productId: MILK, name: 'Lait', quantity: 2, unit: 'l', origin: 'frequent' }));
});

test('a refused add keeps the proposal, says why on it, and gives the focus back to its button', async () => {
  const { onAdd } = setup();
  onAdd.mockResolvedValueOnce('Action non confirmée.');
  open(/^Réassort/);
  fireEvent.click(screen.getByRole('button', { name: 'Ajouter 0,75 kg de Riz aux courses' }));
  const add = await screen.findByRole('button', { name: 'Ajouter 0,75 kg de Riz aux courses' });
  await waitFor(() => expect(add).toHaveFocus());
  expect(add).toHaveAccessibleDescription('Action non confirmée.');
});

test('« Modifier » puts the focus in the quantity; « Annuler » gives it back to the proposal', () => {
  setup();
  open(/^Réassort/);
  fireEvent.click(screen.getByRole('button', { name: 'Modifier la quantité de Riz' }));
  expect(screen.getByRole('textbox', { name: 'Quantité de Riz' })).toHaveFocus();
  fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));
  expect(screen.getByRole('button', { name: 'Ajouter 0,75 kg de Riz aux courses' })).toHaveFocus();
});

test('a dismissed proposal is back once the product lots change at all (their mark), even without a storing', () => {
  const { rerender } = setup();
  open(/^Réassort/);
  fireEvent.click(screen.getByRole('button', { name: 'Écarter Pâtes' }));
  rerender({ restock: [restockItem(), { ...PASTA_VERIFY, mark: 3 }] });
  expect(screen.getByText('Pâtes')).toBeInTheDocument();
});

test('a folding kept in another shape is read as folded', () => {
  localStorage.setItem(`v10-routine:${OWNER}:shopping-suggestions-open`, 'null');
  setup();
  expect(screen.getByText('Réassort (2)').closest('details')).not.toHaveAttribute('open');
});

test('« Modifier » lets the quantity and the unit be chosen; a quantity that is not one is refused', async () => {
  const { onAdd } = setup();
  open(/^Réassort/);
  fireEvent.click(screen.getByRole('button', { name: 'Modifier la quantité de Riz' }));
  const quantity = screen.getByRole('textbox', { name: 'Quantité de Riz' });
  expect(quantity).toHaveValue('0,75');
  fireEvent.change(quantity, { target: { value: 'beaucoup' } });
  fireEvent.click(screen.getByRole('button', { name: 'Ajouter Riz aux courses' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Indique une quantité positive.');
  expect(onAdd).not.toHaveBeenCalled();
  fireEvent.change(quantity, { target: { value: '1,5' } });
  fireEvent.change(screen.getByRole('combobox', { name: 'Unité de Riz' }), { target: { value: 'paquet' } });
  fireEvent.click(screen.getByRole('button', { name: 'Ajouter Riz aux courses' }));
  await waitFor(() => expect(onAdd).toHaveBeenCalledWith({ productId: RICE, name: 'Riz', quantity: 1.5, unit: 'paquet', origin: 'restock' }));
});

test('a proposal to verify has no amount to add in one tap: its quantity is asked, and the stock is one link away', () => {
  setup();
  open(/^Réassort/);
  const pasta = screen.getByText('Pâtes').closest('li')!;
  expect(within(pasta).queryByRole('button', { name: /^Ajouter \d/ })).not.toBeInTheDocument();
  expect(within(pasta).getByRole('link', { name: 'Voir le stock' })).toHaveAttribute('href', '/pantry/inventory');
  fireEvent.click(within(pasta).getByRole('button', { name: 'Ajouter… Pâtes' }));
  expect(within(pasta).getByRole('textbox', { name: 'Quantité de Pâtes' })).toHaveValue('');
  expect(within(pasta).getByRole('combobox', { name: 'Unité de Pâtes' })).toHaveValue('paquet');
});

test('« Écarter » keeps the server date of the last storing: the proposal is back after a later storing only', () => {
  const { rerender } = setup();
  open(/^Réassort/);
  fireEvent.click(screen.getByRole('button', { name: 'Écarter Pâtes' }));
  expect(screen.queryByText('Pâtes')).not.toBeInTheDocument();
  expect(JSON.parse(localStorage.getItem(DISMISSED)!)).toEqual({ [PASTA]: { storedAt: '2026-11-20T10:00:00Z', counted: 0, mark: 1 } });
  expect(screen.getByText('Réassort (1)')).toBeInTheDocument();
  rerender({ restock: [restockItem(), { ...PASTA_VERIFY, lastStoredAt: '2026-11-28T10:00:00Z' }] });
  expect(screen.getByText('Pâtes')).toBeInTheDocument();
});

test('a dismissal of a product no more proposed is forgotten: its next need is shown', () => {
  localStorage.setItem(DISMISSED, JSON.stringify({ [PASTA]: { storedAt: null, counted: 0 } }));
  const { rerender } = setup({ restock: [restockItem()], candidates: new Set([RICE, MILK]) });
  expect(JSON.parse(localStorage.getItem(DISMISSED)!)).toEqual({});
  rerender({ restock: [restockItem(), PASTA_VERIFY], candidates: new Set([RICE, PASTA, MILK]) });
  open(/^Réassort/);
  expect(screen.getByText('Pâtes')).toBeInTheDocument();
});

test('a dismissal the device cannot keep leaves the proposal shown and says so', () => {
  setup();
  open(/^Réassort/);
  const setItem = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota'); });
  fireEvent.click(screen.getByRole('button', { name: 'Écarter Pâtes' }));
  setItem.mockRestore();
  expect(screen.getByText('Pâtes')).toBeInTheDocument();
  expect(screen.getByRole('alert')).toHaveTextContent('Ce choix ne peut pas être gardé sur cet appareil : la proposition reste affichée.');
});

test('while an action runs or the stock is read again, nothing can be added nor dismissed', () => {
  const { rerender } = setup({ busy: true });
  open(/^Réassort/);
  expect(screen.getByRole('button', { name: 'Ajouter 0,75 kg de Riz aux courses' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Écarter Riz' })).toBeDisabled();
  rerender({ busy: false, status: 'refreshing' });
  expect(screen.getByRole('button', { name: 'Ajouter 0,75 kg de Riz aux courses' })).toBeDisabled();
  // Said without a line inserted above the list: the page does not move.
  expect(screen.getByRole('status')).toHaveTextContent('Mise à jour des suggestions…');
  expect(screen.getByRole('status')).toHaveClass('sr-only');
  expect(screen.getByRole('region', { name: 'Suggestions de courses' })).toHaveAttribute('aria-busy', 'true');
});

test('a read refused is a discreet line that never blocks the list; it stays while read again', () => {
  const { props, rerender } = setup({ status: 'error', restock: [], frequent: [] });
  fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
  expect(props.onRetry).toHaveBeenCalled();
  expect(screen.getByText(/Suggestions indisponibles/)).toBeInTheDocument();
  rerender({ status: 'error', restock: [], frequent: [], retrying: true });
  const retry = screen.getByRole('button', { name: 'Nouvelle lecture…' });
  expect(retry).toHaveAttribute('aria-disabled', 'true');
  fireEvent.click(retry);
  expect(props.onRetry).toHaveBeenCalledTimes(1);
});

test('after an add, the focus goes to the next proposal, else to the other block, else out of the suggestions', async () => {
  const { onAdd, rerender } = setup({ restock: [restockItem(), restockItem({ productId: PASTA, name: 'Pâtes', quantity: 2, unit: 'paquet' })], fallbackFocusId: 'after' });
  open(/^Réassort/);
  fireEvent.click(screen.getByRole('button', { name: 'Ajouter 0,75 kg de Riz aux courses' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Ajouter 2 paquet de Pâtes aux courses' })).toHaveFocus());
  fireEvent.click(screen.getByRole('button', { name: 'Ajouter 2 paquet de Pâtes aux courses' }));
  await waitFor(() => expect(screen.getByText('Rachats fréquents (1)').closest('summary')).toHaveFocus());
  expect(screen.queryByText(/^Réassort/)).not.toBeInTheDocument();
  rerender({ restock: [], frequent: [MILK_FREQUENT], candidates: new Set([MILK]), fallbackFocusId: 'after' });
  open(/^Rachats fréquents/);
  const after = document.createElement('h2');
  after.id = 'after'; after.tabIndex = -1; document.body.appendChild(after);
  fireEvent.click(screen.getByRole('button', { name: 'Ajouter 2 l de Lait aux courses' }));
  await waitFor(() => expect(after).toHaveFocus());
  expect(onAdd).toHaveBeenCalledTimes(3);
  after.remove();
});
