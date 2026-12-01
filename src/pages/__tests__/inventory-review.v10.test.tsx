import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { StockCommand, StockCommandResult } from '@smart/shared';
import { ApiError } from '@/lib/api';
import { executeStockCommand, getStockCommandResult, undoStockCommand } from '@/services/stockCommands';
import InventoryReviewPage from '../pantry/InventoryReviewPage';

const A = '00000000-0000-4000-8000-000000000001';
const KEY = `v10-draft:${A}:inventory-review`;
type Lot = { id: string; product_id: string; quantity: number; unit: string; location: string | null; expiry_date: string | null; stock_version: number;
  created_at: string; product: { name: string; unit_type: string } };
let serial = 0;
const lot = (name: string, quantity: number, unit: string, location: string | null, extra: Partial<Lot> = {}): Lot => {
  serial += 1;
  return { id: `20000000-0000-4000-8000-${String(serial).padStart(12, '0')}`, product_id: `10000000-0000-4000-8000-${String(serial).padStart(12, '0')}`, quantity, unit, location,
    expiry_date: null, stock_version: 1, created_at: '2026-11-01T00:00:00Z', product: { name, unit_type: unit }, ...extra };
};
let mockStock: Lot[] = [];
/** The next reads by id that fail. */
let mockReadFailures = 0;
/** jsdom has no structuredClone. */
const mockClone = <T,>(value: T): T => JSON.parse(JSON.stringify(value));
const snapshots = new Map<string, Lot[]>();
const byName = (name: string) => mockStock.find(row => row.product.name === name)!;

jest.mock('@/hooks/useAuthenticatedUser', () => ({ useAuthenticatedUser: () => ({ id: '00000000-0000-4000-8000-000000000001' }) }));
jest.mock('@/hooks/useCalendarNow', () => ({ useCalendarNow: () => new Date('2026-12-01T10:00:00+01:00') }));
jest.mock('@/hooks/useStorageLocations', () => ({ useStorageLocations: () => ({ custom: [], available: true, create: jest.fn() }) }));
jest.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => {
  const query: Record<string, unknown> = {};
  let ids: string[] | null = null, from = 0, to = Infinity;
  for (const name of ['select', 'eq', 'order']) query[name] = () => query;
  query.in = (_column: string, values: string[]) => { ids = values; return query; };
  query.range = (start: number, end: number) => { from = start; to = end; return query; };
  query.then = (resolve: (value: unknown) => unknown) => {
    if (ids && mockReadFailures > 0) { mockReadFailures -= 1; return Promise.resolve({ data: null, error: { message: 'offline' } }).then(resolve); }
    const rows = mockClone(mockStock).sort((a, b) => a.id.localeCompare(b.id));
    return Promise.resolve({ data: ids ? rows.filter(row => ids!.includes(row.id)) : rows.slice(from, to + 1), error: null }).then(resolve);
  };
  return query;
} } }));
jest.mock('@/services/stockCommands', () => ({ executeStockCommand: jest.fn(), getStockCommandResult: jest.fn(), undoStockCommand: jest.fn() }));
jest.mock('@/lib/api', () => ({ ApiError: class extends Error { status: number; code: string; constructor(message: string, options: { status: number; code: string }) { super(message); this.status = options.status; this.code = options.code; } } }));

/** The database's review_inventory, in short: all or nothing on the versions, one version more per lot. */
function applyReview(command: StockCommand): StockCommandResult {
  if (command.command_type !== 'review_inventory') throw new Error('unexpected command');
  for (const item of command.payload.items) {
    const row = mockStock.find(candidate => candidate.id === item.id);
    if (!row || row.stock_version !== item.expected_version) throw new ApiError('Conflit', { status: 409, code: 'CONFLICT' });
  }
  snapshots.set(command.command_id, mockClone(mockStock));
  for (const item of command.payload.items) {
    const row = mockStock.find(candidate => candidate.id === item.id)!;
    if (item.action === 'consumed') row.quantity = 0;
    if (item.action === 'set_quantity') row.quantity = item.quantity;
    if (item.action === 'waste') row.quantity = item.whole_lot ? 0 : row.quantity - item.quantity!;
    if ((item.action === 'keep' || item.action === 'set_quantity') && item.location) row.location = item.location;
    row.stock_version += 1;
  }
  return { command_id: command.command_id, command_type: 'review_inventory', status: 'confirmed', affected_tables: ['inventory'] };
}

let uuid = 0;
beforeEach(() => {
  localStorage.clear(); jest.clearAllMocks(); snapshots.clear(); serial = 0; mockReadFailures = 0;
  mockStock = [lot('Beurre', 1, 'pièce', 'Frigo'), lot('Lait', 1, 'l', 'Frigo'),
    ...Array.from({ length: 23 }, (_, index) => lot(`Conserve ${String(index + 1).padStart(2, '0')}`, 1, 'pièce', 'Placard')),
    lot('Lentilles', 500, 'g', null), lot('Riz', 1, 'kg', null)];
  Object.defineProperty(crypto, 'randomUUID', { configurable: true, value: () => `40000000-0000-4000-8000-${String(++uuid).padStart(12, '0')}` });
  jest.mocked(executeStockCommand).mockImplementation(async command => applyReview(command));
  jest.mocked(getStockCommandResult).mockImplementation(async id => ({ command_id: id, command_type: 'review_inventory', status: 'confirmed', affected_tables: ['inventory'] }));
  jest.mocked(undoStockCommand).mockImplementation(async id => {
    mockStock = mockClone(snapshots.get(id)!).map(row => ({ ...row, stock_version: row.stock_version + 2 }));
    return { command_id: 'undo', command_type: 'undo_stock', status: 'confirmed', affected_tables: ['inventory'] };
  });
});

const renderPage = () => render(<MemoryRouter initialEntries={['/pantry/inventory/review']}><Routes>
  <Route path="/pantry/inventory/review" element={<InventoryReviewPage />} />
  <Route path="/pantry/inventory" element={<p>Mon stock (test)</p>} />
</Routes></MemoryRouter>);
const lotItem = (name: string) => screen.getByRole('heading', { level: 3, name }).closest('li') as HTMLElement;
async function start(user: ReturnType<typeof userEvent.setup>) {
  renderPage();
  await user.click(screen.getByRole('button', { name: 'Commencer l’inventaire' }));
  await screen.findByRole('heading', { level: 2, name: 'Emplacements' });
}
async function open(user: ReturnType<typeof userEvent.setup>, name: RegExp, title: string) {
  await user.click(screen.getByRole('button', { name }));
  const heading = await screen.findByRole('heading', { level: 2, name: title });
  await waitFor(() => expect(screen.queryByText('Lecture des lots…')).toBeNull());
  return heading;
}

test('the review starts from the stock: its locations in the order of « Mon stock », each with its progress, in segments of 20', async () => {
  const user = userEvent.setup();
  renderPage();
  expect(screen.getByRole('heading', { level: 1, name: 'Inventaire du stock' })).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Commencer l’inventaire' }));
  await screen.findByRole('heading', { level: 2, name: 'Emplacements' });
  expect(screen.getAllByRole('heading', { level: 3 }).map(heading => heading.textContent)).toEqual(['Frigo', 'Placard', 'À ranger']);
  expect(screen.getByText('0 lot revu sur 23')).toBeTruthy();
  expect((screen.getByRole('progressbar', { name: 'Placard : lots revus' }) as HTMLProgressElement).max).toBe(23);
  expect(screen.getByRole('button', { name: /^Placard, Lots 1 à 20 · À revoir$/ })).toBeTruthy();
  expect(screen.getByRole('button', { name: /^Placard, Lots 21 à 23 · À revoir$/ })).toBeTruthy();
  expect(screen.getByRole('button', { name: /^Frigo, 2 lots · À revoir$/ })).toBeTruthy();
  expect(JSON.parse(localStorage.getItem(KEY)!).plan.segments).toHaveLength(4);
});

test('a segment confirmed: each lot its action, one command for the segment, told with its undo; its location is then done', async () => {
  const user = userEvent.setup();
  await start(user);
  const heading = await open(user, /^Frigo, 2 lots/, 'Frigo · 2 lots');
  expect(document.activeElement).toBe(heading);
  expect(screen.getByText('0 lot choisi sur 2')).toBeTruthy();
  await user.click(within(lotItem('Beurre')).getByRole('button', { name: 'J’en ai encore' }));
  await user.click(within(lotItem('Lait')).getByRole('button', { name: 'Perte' }));
  expect((within(lotItem('Lait')).getByRole('checkbox', { name: 'Tout le lot' }) as HTMLInputElement).checked).toBe(true);
  await user.selectOptions(within(lotItem('Lait')).getByRole('combobox', { name: 'Motif' }), 'spoiled');
  expect(screen.getByText('2 lots choisis sur 2')).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Confirmer ces 2 lots' }));
  const status = await screen.findByText('Segment confirmé : 1 gardé, 1 perte. Le stock est à jour.');
  expect(executeStockCommand).toHaveBeenCalledTimes(1);
  expect(jest.mocked(executeStockCommand).mock.calls[0][0]).toMatchObject({ command_type: 'review_inventory', payload: { items: [
    { id: byName('Beurre').id, expected_version: 1, action: 'keep' },
    { id: byName('Lait').id, expected_version: 1, action: 'waste', reason: 'spoiled', whole_lot: true }] } });
  expect(document.activeElement).toBe(status.closest('[role="status"]'));
  expect(screen.getByRole('button', { name: 'Annuler ce segment' })).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Continuer : Placard · lots 1 à 20 sur 23' }));
  await screen.findByRole('heading', { level: 2, name: 'Placard · lots 1 à 20 sur 23' });
  await user.click(screen.getByRole('button', { name: 'Retour aux emplacements' }));
  expect(await screen.findByText('Terminé · 2 lots revus')).toBeTruthy();
  expect(screen.getByRole('button', { name: /^Frigo, 2 lots · Confirmé$/ })).toBeTruthy();
});

test('« Le reste : j’en ai encore », a new quantity, and a lot « À ranger » given its location', async () => {
  const user = userEvent.setup();
  await start(user);
  await open(user, /^À ranger, 2 lots/, 'À ranger · 2 lots');
  const lentilles = lotItem('Lentilles');
  await user.click(within(lentilles).getByRole('button', { name: 'Nouvelle quantité' }));
  const amount = within(lentilles).getByRole('textbox', { name: 'Quantité restante (g)' });
  await user.type(amount, 'abc');
  expect(within(lentilles).getByText('Indique une quantité de 0 ou plus.')).toBeTruthy();
  await user.clear(amount); await user.type(amount, '250');
  await user.selectOptions(within(lentilles).getByRole('combobox', { name: 'Ranger dans (facultatif)' }), 'Placard');
  await user.click(screen.getByRole('button', { name: 'Confirmer ces 2 lots' }));
  expect(await screen.findByText('Choisis une action pour chaque lot de ce segment.')).toBeTruthy();
  expect(executeStockCommand).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'Le reste : j’en ai encore' }));
  expect(within(lotItem('Riz')).getByRole('button', { name: 'J’en ai encore' }).getAttribute('aria-pressed')).toBe('true');
  expect(within(lotItem('Lentilles')).getByRole('button', { name: 'Nouvelle quantité' }).getAttribute('aria-pressed')).toBe('true');
  await user.click(screen.getByRole('button', { name: 'Confirmer ces 2 lots' }));
  expect(await screen.findByText('Segment confirmé : 1 gardé, 1 corrigé. 1 lot rangé. Le stock est à jour.')).toBeTruthy();
  expect(jest.mocked(executeStockCommand).mock.calls[0][0]).toMatchObject({ payload: { items: [
    { id: byName('Lentilles').id, action: 'set_quantity', quantity: 250, unit: 'g', location: 'Placard' },
    { id: byName('Riz').id, action: 'keep' }] } });
});

test('the review resumes after the page is closed: its choices kept, a lost reply settled by its receipt', async () => {
  const user = userEvent.setup();
  await start(user);
  await open(user, /^Frigo, 2 lots/, 'Frigo · 2 lots');
  await user.click(within(lotItem('Beurre')).getByRole('button', { name: 'J’en ai encore' }));
  // Closed, then opened again: the choice is there.
  cleanup();
  renderPage();
  await open(user, /^Frigo, 2 lots · En cours$/, 'Frigo · 2 lots');
  expect(within(lotItem('Beurre')).getByRole('button', { name: 'J’en ai encore' }).getAttribute('aria-pressed')).toBe('true');
  await user.click(within(lotItem('Lait')).getByRole('button', { name: 'Tout consommé' }));
  // The command reaches the database, its reply is lost.
  jest.mocked(executeStockCommand).mockImplementationOnce(async command => { applyReview(command); throw new Error('Réseau coupé'); });
  await user.click(screen.getByRole('button', { name: 'Confirmer ces 2 lots' }));
  expect(await screen.findByText('Réseau coupé')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Vérifier la confirmation' })).toBeTruthy();
  cleanup();
  jest.mocked(getStockCommandResult).mockImplementationOnce(async id => ({ command_id: id, command_type: 'review_inventory', status: 'confirmed', affected_tables: ['inventory'] }));
  renderPage();
  expect(await screen.findByText('Terminé · 2 lots revus')).toBeTruthy();
  expect(getStockCommandResult).toHaveBeenCalledTimes(1);
  expect(executeStockCommand).toHaveBeenCalledTimes(1);
});

test('a lot changed since the start is told when its segment opens; a conflict on confirming keeps the other choices', async () => {
  const user = userEvent.setup();
  await start(user);
  Object.assign(byName('Beurre'), { quantity: 0.5, stock_version: 2 });
  await open(user, /^Frigo, 2 lots/, 'Frigo · 2 lots');
  expect(within(lotItem('Beurre')).getByText('A changé depuis le début de l’inventaire : il en reste 0,5 pièce.')).toBeTruthy();
  // « Le reste » leaves the lot told as changed: it is chosen on its own, which settles the mark.
  await user.click(screen.getByRole('button', { name: 'Le reste : j’en ai encore' }));
  expect(within(lotItem('Lait')).getByRole('button', { name: 'J’en ai encore' }).getAttribute('aria-pressed')).toBe('true');
  expect(within(lotItem('Beurre')).getByRole('button', { name: 'J’en ai encore' }).getAttribute('aria-pressed')).toBe('false');
  expect(screen.queryByRole('button', { name: 'Le reste : j’en ai encore' })).toBeNull();
  await user.click(within(lotItem('Beurre')).getByRole('button', { name: 'J’en ai encore' }));
  expect(within(lotItem('Beurre')).queryByText(/A changé/)).toBeNull();
  Object.assign(byName('Lait'), { stock_version: 3, location: 'Placard' });
  await user.click(screen.getByRole('button', { name: 'Confirmer ces 2 lots' }));
  expect(await screen.findByText('Un lot a changé depuis : vérifie-le, puis confirme de nouveau.')).toBeTruthy();
  // The refusal is where the focus goes: the confirmation bar sits far below the top of the page.
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('alert')));
  await waitFor(() => expect(screen.queryByText('Lecture des lots…')).toBeNull());
  expect(within(lotItem('Lait')).getByText('Déplacé vers Placard depuis le début de l’inventaire.')).toBeTruthy();
  expect(within(lotItem('Lait')).getByRole('button', { name: 'J’en ai encore' }).getAttribute('aria-pressed')).toBe('false');
  expect(within(lotItem('Beurre')).getByRole('button', { name: 'J’en ai encore' }).getAttribute('aria-pressed')).toBe('true');
  await user.click(within(lotItem('Lait')).getByRole('button', { name: 'J’en ai encore' }));
  await user.click(screen.getByRole('button', { name: 'Confirmer ces 2 lots' }));
  await screen.findByText('Segment confirmé : 2 gardés. Le stock est à jour.');
  expect(jest.mocked(executeStockCommand).mock.calls[1][0]).toMatchObject({ payload: { items: [
    { id: byName('Beurre').id, expected_version: 2, action: 'keep' }, { id: byName('Lait').id, expected_version: 3, action: 'keep' }] } });
});

test('« Annuler ce segment » restores the stock and takes its lots back to review', async () => {
  const user = userEvent.setup();
  await start(user);
  await open(user, /^Frigo, 2 lots/, 'Frigo · 2 lots');
  await user.click(screen.getByRole('button', { name: 'Le reste : j’en ai encore' }));
  await user.click(screen.getByRole('button', { name: 'Confirmer ces 2 lots' }));
  await screen.findByText('Segment confirmé : 2 gardés. Le stock est à jour.');
  const commandId = jest.mocked(executeStockCommand).mock.calls[0][0].command_id;
  await user.click(screen.getByRole('button', { name: 'Annuler ce segment' }));
  expect(await screen.findByText('Segment annulé : le stock est rétabli. Ses lots sont à revoir.')).toBeTruthy();
  expect(undoStockCommand).toHaveBeenCalledWith(commandId);
  await waitFor(() => expect(screen.queryByText('Lecture des lots…')).toBeNull());
  expect(within(lotItem('Beurre')).getByRole('button', { name: 'J’en ai encore' }).getAttribute('aria-pressed')).toBe('false');
  // Sent again on the versions read after the undo: no lot is told as changed.
  await user.click(screen.getByRole('button', { name: 'Le reste : j’en ai encore' }));
  await user.click(screen.getByRole('button', { name: 'Confirmer ces 2 lots' }));
  await screen.findByText('Segment confirmé : 2 gardés. Le stock est à jour.');
  expect(screen.queryByText(/a changé/)).toBeNull();
});

test('every location done: « Terminer l’inventaire » ends it with what was reviewed', async () => {
  const user = userEvent.setup();
  await start(user);
  await open(user, /^Frigo, 2 lots/, 'Frigo · 2 lots');
  for (const next of ['Placard · lots 1 à 20 sur 23', 'Placard · lots 21 à 23 sur 23', 'À ranger · 2 lots', null]) {
    await waitFor(() => expect(screen.queryByText('Lecture des lots…')).toBeNull());
    await user.click(screen.getByRole('button', { name: 'Le reste : j’en ai encore' }));
    await user.click(screen.getByRole('button', { name: /^Confirmer ces \d+ lots$/ }));
    await screen.findByText(/^Segment confirmé/);
    if (next) await user.click(screen.getByRole('button', { name: `Continuer : ${next}` }));
  }
  await user.click(screen.getByRole('button', { name: 'Retour aux emplacements' }));
  await user.click(await screen.findByRole('button', { name: 'Terminer l’inventaire' }));
  const done = await screen.findByRole('heading', { level: 2, name: 'Inventaire terminé' });
  expect(document.activeElement).toBe(done);
  expect(screen.getByText('27 lots revus dans 3 emplacements. Le stock est à jour.')).toBeTruthy();
  expect(localStorage.getItem(KEY)).toBeNull();
  expect(screen.getByRole('link', { name: 'Retour à Mon stock' }).getAttribute('href')).toBe('/pantry/inventory');
});

test('abandoning asks first, then writes nothing more; lots added since the start are told', async () => {
  const user = userEvent.setup();
  await start(user);
  mockStock.push(lot('Nouveau', 1, 'pièce', 'Frigo'));
  cleanup();
  renderPage();
  expect(await screen.findByText('1 lot ajouté depuis le début de l’inventaire n’en fait pas partie.')).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Abandonner l’inventaire' }));
  expect(screen.getByText('Arrêter l’inventaire ? Les segments déjà confirmés restent dans le stock ; les autres lots ne sont pas modifiés.')).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Continuer l’inventaire' }));
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Abandonner l’inventaire' })));
  expect(localStorage.getItem(KEY)).not.toBeNull();
  await user.click(screen.getByRole('button', { name: 'Abandonner l’inventaire' }));
  await user.click(screen.getByRole('button', { name: 'Arrêter l’inventaire' }));
  expect(await screen.findByText('Inventaire arrêté. Les segments confirmés restent dans le stock.')).toBeTruthy();
  expect(localStorage.getItem(KEY)).toBeNull();
  expect(screen.getByRole('button', { name: 'Commencer l’inventaire' })).toBeTruthy();
  expect(executeStockCommand).not.toHaveBeenCalled();
});

// Review 2026-12-01.
test('a segment undone since on another device is told when it opens, and back to review', async () => {
  const user = userEvent.setup();
  await start(user);
  await open(user, /^Frigo, 2 lots/, 'Frigo · 2 lots');
  await user.click(screen.getByRole('button', { name: 'Le reste : j’en ai encore' }));
  await user.click(screen.getByRole('button', { name: 'Confirmer ces 2 lots' }));
  await screen.findByText('Segment confirmé : 2 gardés. Le stock est à jour.');
  await user.click(screen.getByRole('button', { name: 'Retour aux emplacements' }));
  jest.mocked(getStockCommandResult).mockImplementationOnce(async id => ({ command_id: id, command_type: 'review_inventory', status: 'confirmed',
    affected_tables: ['inventory'], reversed_by_command_id: '40000000-0000-4000-8000-000000000099' }));
  await open(user, /^Frigo, 2 lots · Confirmé$/, 'Frigo · 2 lots');
  expect(await screen.findByText('Ce segment a été annulé depuis : ses lots sont à revoir.')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Confirmer ces 2 lots' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Annuler ce segment' })).toBeNull();
});

test('a segment sent, then undone elsewhere before the page opens again, is told on resuming', async () => {
  const user = userEvent.setup();
  await start(user);
  await open(user, /^Frigo, 2 lots/, 'Frigo · 2 lots');
  await user.click(screen.getByRole('button', { name: 'Le reste : j’en ai encore' }));
  jest.mocked(executeStockCommand).mockImplementationOnce(async command => { applyReview(command); throw new Error('Réseau coupé'); });
  await user.click(screen.getByRole('button', { name: 'Confirmer ces 2 lots' }));
  await screen.findByText('Réseau coupé');
  cleanup();
  jest.mocked(getStockCommandResult).mockImplementationOnce(async id => ({ command_id: id, command_type: 'review_inventory', status: 'confirmed',
    affected_tables: ['inventory'], reversed_by_command_id: '40000000-0000-4000-8000-000000000099' }));
  renderPage();
  expect(await screen.findByText('Le dernier segment envoyé a été annulé depuis : ses lots sont à revoir.')).toBeTruthy();
  expect(screen.getByRole('button', { name: /^Frigo, 2 lots · À revoir$/ })).toBeTruthy();
});

test('an undo whose lots cannot be read again leaves the segment to review, and reads them again', async () => {
  const user = userEvent.setup();
  await start(user);
  await open(user, /^Frigo, 2 lots/, 'Frigo · 2 lots');
  await user.click(screen.getByRole('button', { name: 'Le reste : j’en ai encore' }));
  await user.click(screen.getByRole('button', { name: 'Confirmer ces 2 lots' }));
  await screen.findByText('Segment confirmé : 2 gardés. Le stock est à jour.');
  mockReadFailures = 1;
  await user.click(screen.getByRole('button', { name: 'Annuler ce segment' }));
  expect(await screen.findByText('Segment annulé, mais ses lots n’ont pas pu être relus : ouvre-le de nouveau.')).toBeTruthy();
  await waitFor(() => expect(screen.queryByText('Lecture des lots…')).toBeNull());
  expect(screen.queryByRole('button', { name: 'Annuler ce segment' })).toBeNull();
  // Read again without the versions the undo left: each lot is told as changed and asks for its own choice.
  expect(within(lotItem('Beurre')).getByText(/^A changé depuis le début de l’inventaire/)).toBeTruthy();
  await user.click(within(lotItem('Beurre')).getByRole('button', { name: 'J’en ai encore' }));
  await user.click(within(lotItem('Lait')).getByRole('button', { name: 'J’en ai encore' }));
  await user.click(screen.getByRole('button', { name: 'Confirmer ces 2 lots' }));
  expect(await screen.findByText('Segment confirmé : 2 gardés. Le stock est à jour.')).toBeTruthy();
});
