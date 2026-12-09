import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import Inventory from '../Inventory';
import { STEP_DELAY_MS } from '@/hooks/useStockSteps';

const lot = (id: string, name: string, quantity: number, unit: string, expiry: string | null, location: string | null, version = 1) => ({
  id, product_id: `p-${id}`, quantity, unit, expiry_date: expiry, location, stock_version: version,
  created_at: '2026-11-01T00:00:00Z', updated_at: '2026-11-01T00:00:00Z', product: { id: `p-${id}`, name, category: 'epicerie', unit_type: unit },
});
const LOTS = [
  lot('riz', 'Riz', 2, 'paquet', '2026-12-20', 'Placard'),
  lot('beurre', 'Beurre', 1, 'pièce', '2026-12-02', 'Réfrigérateur'),
  lot('lentilles', 'Lentilles', 3, 'pièce', null, null),
  lot('farine', 'Farine', 500, 'g', '2026-12-10', 'Placard'),
];
const stock = {
  inventory: LOTS, loading: false, error: null as Error | null, isSyncing: false,
  refetch: jest.fn().mockResolvedValue(undefined), refetchInventory: jest.fn().mockResolvedValue(undefined),
  updateInventoryItem: jest.fn().mockResolvedValue({ command_id: 'cmd-step' }),
  adjustLots: jest.fn().mockResolvedValue({ command_id: 'cmd-bulk' }), consumeItem: jest.fn(),
  removeInventoryItem: jest.fn().mockResolvedValue({ command_id: 'cmd-remove' }),
};
// Ce test couvre l'ancienne interface : la nouvelle est celle par défaut depuis le 2026-12-09.
jest.mock('@/hooks/useUiVersion', () => ({ useUiV2: () => false }));
jest.mock('@/hooks/useAuthenticatedUser', () => ({ useAuthenticatedUser: () => ({ id: '00000000-0000-4000-8000-000000000001' }) }));
jest.mock('@/hooks/useInventory', () => ({ useInventory: () => stock }));
const mockAddShopping = jest.fn();
jest.mock('@/hooks/useShoppingList', () => ({ useShoppingList: () => ({ addToShoppingList: mockAddShopping, shoppingList: [] }) }));
jest.mock('@/hooks/useProductSetting', () => ({ useProductSetting: () => ({ isLoading: false, isError: false, available: true,
  setting: { is_staple: true, min_quantity: 3, min_unit: 'paquet', settings_version: 0 } }) }));
jest.mock('@/hooks/useRoutinePreferences', () => ({ useRoutinePreferences: () => ({ data: { stock_view: 'list' }, update: jest.fn().mockResolvedValue(undefined) }) }));
jest.mock('@/hooks/useCalendarNow', () => ({ useCalendarNow: () => new Date('2026-11-30T10:00:00+01:00') }));
jest.mock('@/hooks/useProductPhotos', () => ({ useProductPhotos: () => new Map() }));
jest.mock('@/hooks/useStorageLocations', () => ({ useStorageLocations: () => ({ custom: [], available: true, create: jest.fn() }) }));
const mockConservation = { ready: true, settings: new Map<string, { opened_shelf_life_days: number | null; conservation_hidden: boolean }>() };
jest.mock('@/hooks/useConservationSettings', () => ({ useConservationSettings: () => mockConservation }));
jest.mock('@/services/stockCommands', () => ({ undoStockCommand: jest.fn().mockResolvedValue({}), pendingIntent: jest.fn().mockResolvedValue(null) }));
jest.mock('@/services/stockDiscard', () => ({ DiscardDraftSchema: { safeParse: () => ({ success: false }) }, prepareDiscard: jest.fn() }));
// Dialogs not opened here; their modules pull the Supabase client.
jest.mock('@/components/inventory/QuickStockDialog', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/inventory/RoutineDiscardDialog', () => ({ __esModule: true,
  default: ({ onSaved }: { onSaved: (commandId: string | null) => void }) => <button onClick={() => onSaved('cmd-waste')}>Perte confirmée (test)</button> }));
jest.mock('@/components/inventory/ProductSheet', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/inventory/ProduceReviewPanel', () => ({ __esModule: true, default: () => null }));

beforeEach(() => { localStorage.clear(); jest.clearAllMocks(); mockConservation.ready = true; mockConservation.settings = new Map(); });
afterEach(() => { jest.useRealTimers(); });
const renderPage = () => render(<MemoryRouter><Inventory /></MemoryRouter>);
const lotNames = () => screen.getAllByRole('heading', { level: 2 }).map(heading => heading.textContent);

test('lots come to use first by default: nearest date first, then those without date', () => {
  renderPage();
  expect(lotNames()).toEqual(['Beurre', 'Farine', 'Riz', 'Lentilles']);
  expect((screen.getByRole('combobox', { name: 'Trier par' }) as HTMLSelectElement).value).toBe('use_first');
});

test('the sort chosen is kept for the next visit', () => {
  const first = renderPage();
  fireEvent.change(screen.getByRole('combobox', { name: 'Trier par' }), { target: { value: 'name' } });
  expect(lotNames()).toEqual(['Beurre', 'Farine', 'Lentilles', 'Riz']);
  first.unmount();
  renderPage();
  expect(lotNames()).toEqual(['Beurre', 'Farine', 'Lentilles', 'Riz']);
});

test('grouped by location: one heading per location with its count, « À ranger » last', () => {
  renderPage();
  fireEvent.click(screen.getByRole('checkbox', { name: 'Regrouper par emplacement' }));
  expect(screen.getAllByRole('heading', { level: 2 }).map(heading => heading.textContent)).toEqual(['Frigo · 1 lot', 'Placard · 2 lots', 'À ranger · 1 lot']);
  const placard = screen.getByRole('list', { name: 'Ingrédients : Placard' });
  expect(within(placard).getAllByRole('heading', { level: 3 }).map(heading => heading.textContent)).toEqual(['Farine', 'Riz']);
});

test('three quick steps leave as one correction, which the status line can undo', async () => {
  jest.useFakeTimers();
  renderPage();
  const plus = screen.getByRole('button', { name: 'Ajouter 1 pièce à Lentilles' });
  fireEvent.click(plus); fireEvent.click(plus); fireEvent.click(plus);
  expect(document.getElementById('stock-lentilles')?.querySelector('p.font-medium')?.textContent).toMatch(/^6 pièce/);
  expect(screen.getByText('En attente…')).toBeTruthy();
  await act(async () => { jest.advanceTimersByTime(STEP_DELAY_MS); for (let tick = 0; tick < 10; tick += 1) await Promise.resolve(); });
  expect(stock.updateInventoryItem).toHaveBeenCalledTimes(1);
  expect(stock.updateInventoryItem).toHaveBeenCalledWith('lentilles', { quantity: 6 }, { expectedVersion: 1, reportError: false });
  expect(screen.getByText('Correction confirmée. Le stock est à jour.')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Annuler cette correction' })).toBeTruthy();
});

test('selected lots are marked empty in one command, undone in one go', async () => {
  renderPage();
  fireEvent.click(screen.getByRole('button', { name: 'Sélectionner' }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Sélectionner Riz' }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Sélectionner Farine' }));
  expect(within(screen.getByRole('complementary', { name: 'Sélection de lots' })).getByRole('status').textContent).toBe('2 lots sélectionnés');
  fireEvent.click(screen.getByRole('button', { name: 'Marquer épuisés' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Marquer 2 lots épuisés' }));
  await waitFor(() => expect(stock.adjustLots).toHaveBeenCalledWith([{ id: 'farine', expected_version: 1, quantity: 0 }, { id: 'riz', expected_version: 1, quantity: 0 }]));
  expect(await screen.findByText('2 lots marqués épuisés.')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Annuler ces modifications' })).toBeTruthy();
  expect(screen.queryByRole('complementary', { name: 'Sélection de lots' })).toBeNull();
});

test('a lot changed meanwhile refuses the bulk edit: the stock is read again and the dialog says so', async () => {
  stock.adjustLots.mockRejectedValueOnce(Object.assign(new Error('Le stock ou l’achat a changé.'), { code: 'CONFLICT', status: 409 }));
  renderPage();
  fireEvent.keyDown(screen.getByRole('button', { name: 'Autres actions pour Riz' }), { key: 'Enter' });
  fireEvent.click(await screen.findByRole('menuitem', { name: 'Il n’en reste plus' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Marquer 1 lot épuisé' }));
  expect((await screen.findByRole('alert')).textContent).toBe('Un des lots a changé : vérifie la sélection et confirme de nouveau.');
  expect(stock.refetchInventory).toHaveBeenCalled();
});

// Review 2026-11-30: a step waiting overwrote a correction made from the dialog, an edit or an undo.
test('a step waiting is written before the correction dialog opens, and undo waits for it', async () => {
  jest.useFakeTimers();
  renderPage();
  fireEvent.click(screen.getByRole('button', { name: 'Ajouter 1 pièce à Lentilles' }));
  await act(async () => { jest.advanceTimersByTime(STEP_DELAY_MS); for (let tick = 0; tick < 10; tick += 1) await Promise.resolve(); });
  fireEvent.click(screen.getByRole('button', { name: 'Ajouter 1 paquet à Riz' }));
  expect(screen.getByRole('button', { name: 'Annuler cette correction' })).toBeDisabled();
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Corriger Riz' })); for (let tick = 0; tick < 10; tick += 1) await Promise.resolve(); });
  expect(stock.updateInventoryItem).toHaveBeenLastCalledWith('riz', { quantity: 3 }, { expectedVersion: 1, reportError: false });
  expect(screen.getByRole('dialog', { name: 'Corriger Riz' })).toBeTruthy();
  // The correction dialog is modal: the page behind it is hidden from assistive technologies.
  expect(screen.getByRole('button', { name: 'Annuler cette correction', hidden: true })).toBeEnabled();
});

test('at the keyboard, a row reads in order and every control says which lot it acts on', async () => {
  const user = userEvent.setup();
  renderPage();
  const row = document.getElementById('stock-lentilles') as HTMLElement;
  within(row).getByRole('button', { name: 'Voir la fiche de Lentilles' }).focus();
  const reached: string[] = [];
  for (let step = 0; step < 6; step += 1) {
    reached.push(document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent ?? '');
    await user.tab();
  }
  expect(reached).toEqual([
    'Voir la fiche de Lentilles', 'Corriger Lentilles', 'Retirer 1 pièce de Lentilles', 'Ajouter 1 pièce à Lentilles',
    'Cuisiner avec', 'Autres actions pour Lentilles',
  ]);
});

test('« Ajouter aux courses » asks the amount, the deficit proposed, and adds the product of the lot from the stock (V11-05 E7)', async () => {
  mockAddShopping.mockResolvedValue({ command_id: 'cmd-shop', shopping_changes: [{ id: 'n', outcome: 'created', name: 'Riz', quantity: 1, unit: 'paquet' }] });
  render(<MemoryRouter><Inventory /></MemoryRouter>);
  fireEvent.keyDown(screen.getByRole('button', { name: 'Autres actions pour Riz' }), { key: 'Enter' });
  fireEvent.click(await screen.findByRole('menuitem', { name: 'Ajouter aux courses' }));
  const dialog = await screen.findByRole('dialog', { name: 'Ajouter aux courses' });
  expect(within(dialog).getByRole('textbox', { name: 'Quantité à acheter' })).toHaveValue('1');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Ajouter aux courses' }));
  await waitFor(() => expect(mockAddShopping).toHaveBeenCalledWith({ productName: 'Riz', productId: 'p-riz', quantity: 1, unit: 'paquet', category: '' }, 'stock_row'));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
});

test('a loss declared from a lot is undone in one gesture: the stock and the loss together (V11-05 E8)', async () => {
  const { undoStockCommand } = jest.requireMock('@/services/stockCommands') as { undoStockCommand: jest.Mock };
  render(<MemoryRouter><Inventory /></MemoryRouter>);
  fireEvent.keyDown(screen.getByRole('button', { name: 'Autres actions pour Riz' }), { key: 'Enter' });
  fireEvent.click(await screen.findByRole('menuitem', { name: 'Déclarer une perte' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Perte confirmée (test)' }));
  expect(await screen.findByText('Perte enregistrée, stock mis à jour.')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Annuler cette perte' }));
  await waitFor(() => expect(undoStockCommand).toHaveBeenCalledWith('cmd-waste'));
  expect(await screen.findByText('Perte annulée : le stock est rétabli.')).toBeInTheDocument();
});

test('« Faire l’inventaire » opens the review; a review kept on this device is offered to resume instead', () => {
  const first = renderPage();
  expect(screen.getByRole('link', { name: 'Faire l’inventaire' }).getAttribute('href')).toBe('/pantry/inventory/review');
  expect(screen.queryByText('Un inventaire est en cours sur cet appareil.')).toBeNull();
  first.unmount();
  localStorage.setItem('v10-draft:00000000-0000-4000-8000-000000000001:inventory-review', '{}');
  renderPage();
  expect(screen.getByText('Un inventaire est en cours sur cet appareil.')).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Reprendre l’inventaire' }).getAttribute('href')).toBe('/pantry/inventory/review');
  expect(screen.queryByRole('link', { name: 'Faire l’inventaire' })).toBeNull();
});

// V11-05 E4: the conservation marker of a lot without a date, an estimation (D1, D2).
describe('a lot without a date shows its conservation marker', () => {
  const eggs = { ...lot('oeufs', 'Œufs frais', 6, 'pièce', null, 'Frigo'), stored_since: '2026-11-01' };
  const withEggs = (run: () => void) => { const saved = stock.inventory; stock.inventory = [...LOTS, eggs]; try { run(); } finally { stock.inventory = saved; } };
  test('as an estimation, first to use from the start of its range, and in « À utiliser bientôt »', () => withEggs(() => {
    renderPage();
    expect(screen.getByText('Repère : du 22/11 au 06/12 · estimation')).toHaveAttribute('data-estimate', 'true');
    expect(lotNames()).toEqual(['Œufs frais', 'Beurre', 'Farine', 'Riz', 'Lentilles']);
    fireEvent.click(screen.getByRole('button', { name: 'À utiliser bientôt' }));
    expect(lotNames()).toEqual(['Œufs frais', 'Beurre']);
  }));
  // Review 2026-12-01: a lot from before E4 shows its marker « si non ouvert », but it neither orders nor fills the list.
  test('a marker from the day a lot was added, « si non ouvert », is shown but neither orders nor fills « À utiliser bientôt »', () => {
    const saved = stock.inventory;
    stock.inventory = [...LOTS, { ...eggs, stored_since: null, created_at: '2026-11-01T10:00:00Z' } as unknown as typeof LOTS[number]];
    try {
      renderPage();
      expect(screen.getByText('Repère si non ouvert : du 22/11 au 06/12 · estimation')).toBeTruthy();
      expect(lotNames()).toEqual(['Beurre', 'Farine', 'Riz', 'Lentilles', 'Œufs frais']);
      fireEvent.click(screen.getByRole('button', { name: 'À utiliser bientôt' }));
      expect(lotNames()).toEqual(['Beurre']);
    } finally { stock.inventory = saved; }
  });
  test('none for a product whose marker is hidden, nor before the settings are read', () => withEggs(() => {
    mockConservation.settings = new Map([['p-oeufs', { opened_shelf_life_days: null, conservation_hidden: true }]]);
    const first = renderPage();
    expect(screen.queryByText(/Repère/)).toBeNull();
    expect(lotNames().slice(-1)).toEqual(['Œufs frais']);
    first.unmount();
    mockConservation.settings = new Map();
    mockConservation.ready = false;
    renderPage();
    expect(screen.queryByText(/Repère/)).toBeNull();
  }));
});

// V11-05 E4: a lot marked opened from its menu, in one command, said with its undo.
test('« Marquer ouvert… » from a lot: today by default, one command, said with its undo', async () => {
  const user = userEvent.setup();
  renderPage();
  await user.click(screen.getByRole('button', { name: 'Autres actions pour Riz' }));
  await user.click(await screen.findByRole('menuitem', { name: 'Marquer ouvert…' }));
  const dialog = await screen.findByRole('dialog', { name: 'Marquer ouvert' });
  expect((within(dialog).getByLabelText('Ouvert le') as HTMLInputElement).value).toBe('2026-11-30');
  await user.click(within(dialog).getByRole('button', { name: 'Marquer ouvert' }));
  await waitFor(() => expect(stock.adjustLots).toHaveBeenCalledWith([{ id: 'riz', expected_version: 1, opened_at: '2026-11-30' }]));
  expect(await screen.findByText('1 lot marqué ouvert le 30/11.')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Annuler la date d’ouverture' })).toBeTruthy();
});

// Stock fix 2026-12-06: a lot entered by mistake is removed after a confirmation, and put back in one gesture.
test('« Supprimer… » asks first, removes the lot on the version read, and the status line puts it back', async () => {
  const { undoStockCommand } = jest.requireMock('@/services/stockCommands') as { undoStockCommand: jest.Mock };
  const user = userEvent.setup();
  renderPage();
  await user.click(screen.getByRole('button', { name: 'Autres actions pour Riz' }));
  await user.click(await screen.findByRole('menuitem', { name: 'Supprimer…' }));
  const dialog = await screen.findByRole('alertdialog', { name: 'Supprimer Riz du stock ?' });
  expect(within(dialog).getByText('Pour une erreur de saisie : rien n’est compté comme consommé ni jeté.')).toBeTruthy();
  expect(within(dialog).getByText('2 paquet · Placard')).toBeTruthy();
  await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Garder' })).toHaveFocus());
  // « Garder » leaves the stock as it is.
  await user.click(within(dialog).getByRole('button', { name: 'Garder' }));
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  expect(stock.removeInventoryItem).not.toHaveBeenCalled();
  // The focus goes back to the menu of that lot.
  await waitFor(() => expect(screen.getByRole('button', { name: 'Autres actions pour Riz' })).toHaveFocus());
  await user.click(screen.getByRole('button', { name: 'Autres actions pour Riz' }));
  await user.click(await screen.findByRole('menuitem', { name: 'Supprimer…' }));
  await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Supprimer' }));
  await waitFor(() => expect(stock.removeInventoryItem).toHaveBeenCalledWith('riz', 1));
  expect(await screen.findByText('Lot supprimé du stock : Riz.')).toBeTruthy();
  expect(screen.queryByRole('alertdialog')).toBeNull();
  await waitFor(() => expect(document.activeElement).toBe(screen.getByText('Lot supprimé du stock : Riz.').closest('[role="status"]')));
  await user.click(screen.getByRole('button', { name: 'Annuler la suppression' }));
  await waitFor(() => expect(undoStockCommand).toHaveBeenCalledWith('cmd-remove'));
  expect(await screen.findByText('Lot remis dans le stock.')).toBeTruthy();
});

test('a lot changed or gone since the confirmation opened is read again, never removed unseen', async () => {
  const user = userEvent.setup();
  for (const [code, said] of [['CONFLICT', 'Ce lot a changé entre-temps : vérifie-le avant de le supprimer.'], ['ITEM_NOT_FOUND', 'Ce lot n’est plus dans ton stock.']]) {
    stock.removeInventoryItem.mockRejectedValueOnce(Object.assign(new Error('Refusé.'), { code, status: 409 }));
    const page = renderPage();
    await user.click(screen.getByRole('button', { name: 'Autres actions pour Farine' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Supprimer…' }));
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Supprimer' }));
    expect((await screen.findByRole('alert')).textContent).toContain(said);
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(stock.refetchInventory).toHaveBeenCalled();
    // The lot still on screen: the focus goes back to its menu.
    await waitFor(() => expect(screen.getByRole('button', { name: 'Autres actions pour Farine' })).toHaveFocus());
    page.unmount();
  }
  // Any other refusal stays in the confirmation with its reason.
  stock.removeInventoryItem.mockRejectedValueOnce(new Error('Reconnecte-toi pour reprendre cette action.'));
  renderPage();
  await user.click(screen.getByRole('button', { name: 'Autres actions pour Farine' }));
  await user.click(await screen.findByRole('menuitem', { name: 'Supprimer…' }));
  const dialog = await screen.findByRole('alertdialog');
  await user.click(within(dialog).getByRole('button', { name: 'Supprimer' }));
  expect((await within(dialog).findByRole('alert')).textContent).toBe('Reconnecte-toi pour reprendre cette action.');
});
