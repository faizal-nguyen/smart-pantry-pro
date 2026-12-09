import type { ReactNode } from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { toast } from 'sonner';
import { undoStockCommand } from '@/services/stockCommands';
import StockScreen from '../StockScreen';

// Refonte 2026-12-08 : « Mon stock » de la nouvelle interface, sur les commandes de stock existantes.
const lot = (id: string, name: string, quantity: number, unit: string, expiry: string | null, location: string | null, version = 1) => ({
  id, product_id: `p-${id}`, quantity, unit, expiry_date: expiry, location, stock_version: version,
  created_at: '2026-11-01T00:00:00Z', updated_at: '2026-11-01T00:00:00Z', product: { id: `p-${id}`, name, category: 'epicerie', unit_type: unit },
});
const LOTS = [
  lot('riz', 'Riz', 2, 'paquet', '2026-12-20', 'Placard'),
  lot('beurre', 'Beurre', 1, 'pièce', '2026-12-02', 'Réfrigérateur', 4),
  lot('lentilles', 'Lentilles', 3, 'pièce', null, null),
  lot('farine', 'Farine', 500, 'g', '2026-12-10', 'Placard'),
  lot('sel', 'Sel', 0, 'g', null, 'Placard'),
  { ...lot('salade', 'Salade', 1, 'pièce', null, 'Réfrigérateur', 2), updated_at: '2026-11-25T09:00:00Z' },
];
const stock = {
  inventory: LOTS, loading: false, error: null as Error | null, isSyncing: false,
  refetch: jest.fn().mockResolvedValue(undefined), refetchInventory: jest.fn().mockResolvedValue(undefined),
  updateInventoryItem: jest.fn().mockResolvedValue({ command_id: 'cmd-1' }),
  adjustLots: jest.fn().mockResolvedValue({ command_id: 'cmd-bulk' }), consumeItem: jest.fn(),
  removeInventoryItem: jest.fn().mockResolvedValue({ command_id: 'cmd-remove' }),
};
jest.mock('sonner', () => ({ toast: Object.assign(jest.fn(), { error: jest.fn() }) }));
jest.mock('@/hooks/useAuthenticatedUser', () => ({ useAuthenticatedUser: () => ({ id: '00000000-0000-4000-8000-000000000001' }) }));
jest.mock('@/hooks/useInventory', () => ({ useInventory: () => stock }));
jest.mock('@/hooks/useShoppingList', () => ({ useShoppingList: () => ({ addToShoppingList: jest.fn(), shoppingList: [] }) }));
jest.mock('@/hooks/useCalendarNow', () => ({ useCalendarNow: () => new Date('2026-11-30T10:00:00+01:00') }));
jest.mock('@/hooks/useProductPhotos', () => ({ useProductPhotos: () => new Map() }));
jest.mock('@/hooks/useStorageLocations', () => ({ useStorageLocations: () => ({ custom: [], available: true, create: jest.fn() }) }));
jest.mock('@/hooks/useConservationSettings', () => ({ useConservationSettings: () => ({ ready: true, settings: new Map() }) }));
jest.mock('@/services/stockCommands', () => ({ undoStockCommand: jest.fn().mockResolvedValue({}), pendingIntent: jest.fn().mockResolvedValue(null) }));
jest.mock('@/services/stockDiscard', () => ({ DiscardDraftSchema: { safeParse: () => ({ success: false }) }, prepareDiscard: jest.fn() }));
// Les confirmations existantes ne s'ouvrent pas ici ; leurs modules tirent le client Supabase.
jest.mock('@/components/inventory/QuickStockDialog', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/inventory/RoutineDiscardDialog', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/inventory/QuickStockCorrection', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/inventory/AddToShoppingDialog', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/inventory/BulkStockDialog', () => ({ __esModule: true,
  default: ({ action, lots, onConfirm }: { action: string; lots: Array<{ stock_version: number }>; onConfirm: (lots: unknown[], change: object) => Promise<void> }) => (
    <div>
      <p>Confirmation {action} · version {lots[0].stock_version}{lots.length > 1 ? ` · ${lots.length} lots` : ''}</p>
      <button type="button" onClick={() => { void onConfirm(lots, { location: 'Réfrigérateur' }).catch(() => undefined); }}>Confirmer (test)</button>
    </div>
  ) }));
jest.mock('@/components/inventory/RemoveLotDialog', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/inventory/AddProductDialog', () => ({ __esModule: true, default: () => null }));
// Le tiroir vaul a besoin d'un navigateur ; une feuille simple suffit pour le contenu.
jest.mock('../../KitchenSheet', () => ({
  KitchenSheet: ({ open, title, children }: { open: boolean; title: string; children: ReactNode }) =>
    open ? <div role="dialog" aria-label={title}>{children}</div> : null,
}));

const renderScreen = () => render(<MemoryRouter><StockScreen /></MemoryRouter>);
const rowNames = (container: HTMLElement) => within(container).getAllByRole('button', { name: /, / }).map(button => button.getAttribute('aria-label')!.split(',')[0]);

// Motion mesure la page pendant ses animations de mise en page ; jsdom ne sait pas défiler.
beforeAll(() => {
  window.scrollTo = jest.fn() as unknown as typeof window.scrollTo;
  // jsdom n'a pas PointerEvent : sans lui, la position du doigt (clientX) est perdue à l'appui.
  if (!('PointerEvent' in window)) (window as unknown as { PointerEvent: typeof MouseEvent }).PointerEvent = class extends MouseEvent {};
});
beforeEach(() => {
  localStorage.clear();
  jest.clearAllMocks();
  stock.inventory = LOTS;
  stock.loading = false;
  stock.updateInventoryItem.mockResolvedValue({ command_id: 'cmd-1' });
  stock.adjustLots.mockResolvedValue({ command_id: 'cmd-bulk' });
});

test('ce qui se périme d’abord remonte dans « À utiliser vite », le reste suit par emplacement', () => {
  renderScreen();
  const urgent = screen.getByRole('region', { name: 'À utiliser vite' });
  expect(rowNames(urgent)).toEqual(['Beurre']);
  expect(within(urgent).getByText('Dans 2 j')).toBeTruthy();
  const placard = screen.getByRole('region', { name: /^Placard/ });
  expect(rowNames(placard)).toEqual(['Farine', 'Riz']);
  expect(rowNames(screen.getByRole('region', { name: /^À ranger/ }))).toEqual(['Lentilles']);
  // VoiceOver lit la phrase écrite, pas les rouleaux de chiffres animés.
  expect(screen.getByText('5 produits à la maison')).toBeTruthy();
});

test('les épuisés restent repliés jusqu’à ce qu’on les demande', () => {
  renderScreen();
  expect(screen.queryByRole('button', { name: /^Sel,/ })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /Épuisés/ }));
  expect(screen.getByRole('button', { name: /^Sel,/ })).toBeTruthy();
});

test('la recherche ne garde que les produits qui correspondent', async () => {
  renderScreen();
  fireEvent.change(screen.getByRole('searchbox', { name: 'Rechercher un produit' }), { target: { value: 'riz' } });
  // La section sort en fondu : elle reste un instant, inerte, avant de quitter la page.
  await waitFor(() => expect(screen.queryByRole('region', { name: 'À utiliser vite' })).toBeNull());
  // Une ligne qui sort reste inerte le temps de son animation : seules les lignes actives comptent.
  const live = () => screen.getAllByRole('button', { name: /, / }).filter(button => !button.closest('[inert]'));
  expect(live().map(button => button.getAttribute('aria-label')!.split(',')[0])).toEqual(['Riz']);
});

test('« C’est fini » vide le lot sur sa version et propose d’annuler', async () => {
  renderScreen();
  fireEvent.click(screen.getByRole('button', { name: /^Beurre,/ }));
  const sheet = screen.getByRole('dialog', { name: 'Beurre' });
  fireEvent.click(within(sheet).getByRole('button', { name: 'C’est fini' }));
  await waitFor(() => expect(stock.updateInventoryItem).toHaveBeenCalledWith('beurre', { quantity: 0 }, { expectedVersion: 4, reportError: false }));
  await waitFor(() => expect(toast).toHaveBeenCalledWith('Beurre : il n’en reste plus.', expect.objectContaining({ action: expect.objectContaining({ label: 'Annuler' }) })));
  // L'annonce part au geste ; « Annuler » s'y ajoute quand le serveur a confirmé.
  expect(toast).toHaveBeenCalledWith('Beurre : il n’en reste plus.');
  const call = (toast as unknown as jest.Mock).mock.calls.find(args => (args[1] as { action?: unknown } | undefined)?.action);
  const { action } = call![1] as { action: { onClick: () => void } };
  action.onClick();
  await waitFor(() => expect(undoStockCommand).toHaveBeenCalledWith('cmd-1'));
});

test('un raccourci de date l’écrit sur le lot', async () => {
  renderScreen();
  fireEvent.click(screen.getByRole('button', { name: /^Lentilles,/ }));
  const sheet = screen.getByRole('dialog', { name: 'Lentilles' });
  fireEvent.click(within(sheet).getByRole('button', { name: /Date/ }));
  fireEvent.click(within(sheet).getByRole('button', { name: 'Demain' }));
  await waitFor(() => expect(stock.updateInventoryItem).toHaveBeenCalledWith('lentilles', { expiry_date: '2026-12-01' }, { expectedVersion: 1, reportError: false }));
});

test('déplacer un lot passe par la confirmation existante', async () => {
  renderScreen();
  fireEvent.click(screen.getByRole('button', { name: /^Riz,/ }));
  fireEvent.click(within(screen.getByRole('dialog', { name: 'Riz' })).getByRole('button', { name: /Rangé dans/ }));
  expect(await screen.findByText('Confirmation move · version 1')).toBeTruthy();
  expect(screen.queryByRole('dialog', { name: 'Riz' })).toBeNull();
});

test('« Il en reste » confirme un produit frais en un geste : il quitte « Encore là ? » sans attendre le serveur', async () => {
  renderScreen();
  const stale = screen.getByRole('region', { name: 'Encore là ?' });
  expect(within(stale).getByText('Revu il y a 5 j')).toBeTruthy();
  fireEvent.click(within(stale).getByRole('button', { name: 'Il en reste : Salade' }));
  expect(screen.queryByRole('button', { name: 'Il en reste : Salade' })).toBeNull();
  await waitFor(() => expect(stock.updateInventoryItem).toHaveBeenCalledWith('salade', {}, { expectedVersion: 2, reportError: false }));
});

test('« Encore là ? » ouvre la fiche du produit à vérifier', () => {
  renderScreen();
  const stale = screen.getByRole('region', { name: 'Encore là ?' });
  fireEvent.click(within(stale).getByRole('button', { name: /^Vérifier Salade/ }));
  expect(screen.getByRole('dialog', { name: 'Salade' })).toBeTruthy();
});

test('les gestes en attente partent avant « C’est fini »', async () => {
  renderScreen();
  fireEvent.click(screen.getByRole('button', { name: /^Lentilles,/ }));
  const sheet = screen.getByRole('dialog', { name: 'Lentilles' });
  fireEvent.click(within(sheet).getByRole('button', { name: 'Une de moins' }));
  fireEvent.click(within(sheet).getByRole('button', { name: 'C’est fini' }));
  await waitFor(() => expect(stock.updateInventoryItem).toHaveBeenCalledTimes(2));
  expect(stock.updateInventoryItem.mock.calls.map(call => call[1])).toEqual([{ quantity: 2 }, { quantity: 0 }]);
});

test('« Fini » révélé par le glissement vide le lot ; un double appui n’écrit qu’une fois', async () => {
  renderScreen();
  const row = document.getElementById('stock-riz')!;
  const finish = within(row).getByText('Fini').closest('button')!;
  fireEvent.click(finish);
  fireEvent.click(finish);
  await waitFor(() => expect(stock.updateInventoryItem).toHaveBeenCalledWith('riz', { quantity: 0 }, { expectedVersion: 1, reportError: false }));
  await waitFor(() => expect(toast).toHaveBeenCalled());
  expect(stock.updateInventoryItem).toHaveBeenCalledTimes(1);
});

test('« Fini » retire le produit tout de suite, sans attendre la réponse du serveur', async () => {
  let answer: (value: { command_id: string }) => void = () => undefined;
  stock.updateInventoryItem.mockImplementationOnce(() => new Promise(resolve => { answer = resolve; }));
  renderScreen();
  fireEvent.click(within(document.getElementById('stock-riz')!).getByText('Fini').closest('button')!);
  await waitFor(() => expect(stock.updateInventoryItem).toHaveBeenCalledTimes(1));
  // Le serveur n'a pas encore répondu : le riz a déjà quitté le placard et l'annonce est faite.
  const live = () => screen.getAllByRole('button', { name: /, / }).filter(button => !button.closest('[inert]'));
  await waitFor(() => expect(live().map(button => button.getAttribute('aria-label')!.split(',')[0])).not.toContain('Riz'));
  expect(toast).toHaveBeenCalledWith('Riz : il n’en reste plus.');
  answer({ command_id: 'cmd-1' });
  await waitFor(() => expect(toast).toHaveBeenCalledWith('Riz : il n’en reste plus.', expect.objectContaining({ action: expect.objectContaining({ label: 'Annuler' }) })));
});

test('une deuxième action n’attend pas la première : elle part dans la file, l’écran reste utilisable', async () => {
  let answer: (value: { command_id: string }) => void = () => undefined;
  stock.updateInventoryItem.mockImplementationOnce(() => new Promise(resolve => { answer = resolve; }));
  renderScreen();
  fireEvent.click(within(document.getElementById('stock-riz')!).getByText('Fini').closest('button')!);
  await waitFor(() => expect(stock.updateInventoryItem).toHaveBeenCalledTimes(1));
  const beurre = within(document.getElementById('stock-beurre')!).getByText('Fini').closest('button')! as HTMLButtonElement;
  expect(beurre.disabled).toBe(false);
  fireEvent.click(beurre);
  // Une écriture à la fois : la seconde part quand la première a répondu.
  expect(stock.updateInventoryItem).toHaveBeenCalledTimes(1);
  answer({ command_id: 'cmd-1' });
  await waitFor(() => expect(stock.updateInventoryItem).toHaveBeenCalledTimes(2));
  expect(stock.updateInventoryItem).toHaveBeenLastCalledWith('beurre', { quantity: 0 }, { expectedVersion: 4, reportError: false });
});

test('un glissement rapide n’ouvre pas la fiche : le clic arrivé avant le glissement est ignoré', () => {
  renderScreen();
  const riz = screen.getByRole('button', { name: /^Riz,/ });
  // Le doigt part à 40 px et se relève à 300 px : c'était un glissement, pas un appui.
  fireEvent.pointerDown(riz, { clientX: 40, clientY: 20 });
  fireEvent.click(riz, { clientX: 300, clientY: 22, detail: 1 });
  expect(screen.queryByRole('dialog', { name: 'Riz' })).toBeNull();
  // Un vrai appui ouvre la fiche ; le clavier aussi (detail 0).
  fireEvent.pointerDown(riz, { clientX: 40, clientY: 20 });
  fireEvent.click(riz, { clientX: 42, clientY: 21, detail: 1 });
  expect(screen.getByRole('dialog', { name: 'Riz' })).toBeTruthy();
});

test('un refus de version sur « Fini » relit le stock et le dit', async () => {
  stock.updateInventoryItem.mockRejectedValueOnce(Object.assign(new Error('conflict'), { code: 'CONFLICT' }));
  renderScreen();
  fireEvent.click(within(document.getElementById('stock-riz')!).getByText('Fini').closest('button')!);
  await waitFor(() => expect(stock.refetchInventory).toHaveBeenCalled());
  expect(toast.error).toHaveBeenCalledWith('Ce lot a changé entre-temps : vérifie-le puis recommence.');
});

test('un refus de version au déplacement relit le stock et ferme la confirmation', async () => {
  stock.adjustLots.mockRejectedValueOnce(Object.assign(new Error('conflict'), { code: 'CONFLICT' }));
  renderScreen();
  fireEvent.click(screen.getByRole('button', { name: /^Riz,/ }));
  fireEvent.click(within(screen.getByRole('dialog', { name: 'Riz' })).getByRole('button', { name: /Rangé dans/ }));
  fireEvent.click(await screen.findByRole('button', { name: 'Confirmer (test)' }));
  await waitFor(() => expect(stock.refetchInventory).toHaveBeenCalled());
  await waitFor(() => expect(screen.queryByText(/Confirmation move/)).toBeNull());
  expect(stock.adjustLots).toHaveBeenCalledWith([{ id: 'riz', expected_version: 1, location: 'Réfrigérateur' }]);
});

test('la fiche d’un lot qui disparaît se ferme et ne se rouvre pas s’il revient', async () => {
  const view = renderScreen();
  fireEvent.click(screen.getByRole('button', { name: /^Riz,/ }));
  expect(screen.getByRole('dialog', { name: 'Riz' })).toBeTruthy();
  stock.inventory = LOTS.filter(item => item.id !== 'riz');
  view.rerender(<MemoryRouter><StockScreen /></MemoryRouter>);
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Riz' })).toBeNull());
  stock.inventory = LOTS;
  view.rerender(<MemoryRouter><StockScreen /></MemoryRouter>);
  expect(screen.queryByRole('dialog', { name: 'Riz' })).toBeNull();
});

test('un lot épuisé ne se glisse pas : seule sa fiche reste', () => {
  renderScreen();
  fireEvent.click(screen.getByRole('button', { name: /Épuisés/ }));
  expect(within(document.getElementById('stock-sel')!).queryByText('Fini')).toBeNull();
});

test('la sélection multiple range plusieurs produits d’un coup, puis se termine', async () => {
  renderScreen();
  fireEvent.click(screen.getByRole('button', { name: 'Sélectionner' }));
  const bar = screen.getByRole('toolbar');
  expect(within(bar).getByRole('button', { name: /Déplacer/ })).toHaveProperty('disabled', true);
  fireEvent.click(screen.getByRole('button', { name: /^Riz,/ }));
  fireEvent.click(screen.getByRole('button', { name: /^Farine,/ }));
  expect(screen.getByRole('button', { name: /^Riz,/ }).getAttribute('aria-pressed')).toBe('true');
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(within(screen.getByRole('toolbar')).getByText('2 sélectionnés')).toBeTruthy();
  fireEvent.click(within(screen.getByRole('toolbar')).getByRole('button', { name: /Déplacer/ }));
  expect(await screen.findByText('Confirmation move · version 1 · 2 lots')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Confirmer (test)' }));
  await waitFor(() => expect(stock.adjustLots).toHaveBeenCalledWith([
    { id: 'riz', expected_version: 1, location: 'Réfrigérateur' },
    { id: 'farine', expected_version: 1, location: 'Réfrigérateur' },
  ]));
  expect(toast).toHaveBeenCalledWith('2 produits rangés dans Réfrigérateur.', expect.objectContaining({ action: expect.objectContaining({ label: 'Annuler' }) }));
  await waitFor(() => expect(screen.queryByRole('toolbar')).toBeNull());
  expect(screen.getByRole('button', { name: 'Sélectionner' })).toBeTruthy();
});

test('« Tout » coche les produits affichés, et seulement eux', () => {
  renderScreen();
  // « la » : Salade, et Riz et Farine par leur emplacement « Placard » ; ni Beurre ni Lentilles.
  fireEvent.change(screen.getByRole('searchbox', { name: 'Rechercher un produit' }), { target: { value: 'la' } });
  fireEvent.click(screen.getByRole('button', { name: 'Sélectionner' }));
  fireEvent.click(screen.getByRole('button', { name: 'Tout' }));
  expect(within(screen.getByRole('toolbar')).getByText('3 sélectionnés')).toBeTruthy();
});

test('un stock vide propose de scanner un ticket', () => {
  stock.inventory = [];
  renderScreen();
  expect(screen.getByText('Ton stock est vide')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Scanner un ticket' })).toBeTruthy();
});
