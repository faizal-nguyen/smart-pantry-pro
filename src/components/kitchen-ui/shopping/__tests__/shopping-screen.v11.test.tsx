import type { ReactNode } from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { toast } from 'sonner';
import { undoStockCommand } from '@/services/stockCommands';
import ShoppingScreen from '../ShoppingScreen';

// Refonte 2026-12-09 : « Courses » de la nouvelle interface, sur les commandes de la liste actuelle.
const item = (id: string, name: string, category: string, extra: Record<string, unknown> = {}) => ({
  id, product_id: `p-${id}`, quantity: 1, unit: 'pièce', stock_version: 1, is_purchased: false, priority: null,
  estimated_line_price: null, created_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-01T00:00:00Z',
  product: { id: `p-${id}`, name, category, unit_type: 'pièce' }, ...extra,
});
const result = (id = 'cmd-1', message: Record<string, unknown> = {}) => ({ command_id: id, command_type: 'shopping_remove', status: 'confirmed', shopping_changes: [], ...message });

const shopping = {
  shoppingList: [] as ReturnType<typeof item>[],
  loading: false, error: null as string | null, isTransferring: false, pendingTransfer: false,
  togglePurchased: jest.fn(), removeFromShoppingList: jest.fn(), addToShoppingList: jest.fn(), updateShoppingItem: jest.fn(),
  addAllToInventory: jest.fn(), refetch: jest.fn().mockResolvedValue(undefined), getPurchasedCount: () => 0,
  lastShoppingChange: null as null | { commandId: string; message: string },
};
const LIST = () => [
  item('tomate', 'Tomate', 'legumes', { estimated_line_price: 2.4 }),
  item('lait', 'Lait', 'cremerie', { unit: 'l' }),
  item('riz', 'Riz', 'epicerie', { unit: 'kg' }),
  item('pain', 'Pain', 'boulangerie', { is_purchased: true }),
];

jest.mock('sonner', () => ({ toast: Object.assign(jest.fn(), { error: jest.fn() }) }));
jest.mock('motion-plus/react', () => ({ AnimateNumber: ({ children }: { children: ReactNode }) => <span>{children}</span> }));
jest.mock('@/hooks/useAuthenticatedUser', () => ({ useAuthenticatedUser: () => ({ id: '00000000-0000-4000-8000-000000000001' }) }));
jest.mock('@/hooks/useShoppingList', () => ({ useShoppingList: () => shopping }));
jest.mock('@/hooks/useRoutinePreferences', () => ({ useRoutinePreferences: () => ({ data: { aisle_order: null }, isLoading: false, update: jest.fn() }) }));
jest.mock('@/hooks/useShoppingSuggestions', () => ({
  useShoppingSuggestions: () => ({ status: 'ready', restock: [], frequent: [], candidates: new Set(), now: new Date(), retrying: false, refetch: jest.fn() }),
}));
jest.mock('@/services/stockCommands', () => ({ undoStockCommand: jest.fn().mockResolvedValue({}) }));
jest.mock('@/components/shopping/ShoppingSuggestions', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/shopping/AisleOrderDialog', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/shopping/ShoppingStorageReview', () => ({
  __esModule: true,
  default: ({ open, onConfirm }: { open: boolean; onConfirm: (values: unknown) => Promise<unknown> }) =>
    open ? <div role="dialog" aria-label="Ranger mes achats"><button type="button" onClick={() => { void onConfirm(undefined); }}>Confirmer (test)</button></div> : null,
}));
jest.mock('@/components/shopping/EditShoppingItemDialog', () => ({
  __esModule: true,
  default: ({ item: row, onRemove }: { item: { product?: { name: string } }; onRemove?: () => void }) => (
    <div role="dialog" aria-label={`Modifier ${row.product?.name}`}><button type="button" onClick={onRemove}>Retirer (test)</button></div>
  ),
}));
// Le tiroir vaul a besoin d'un navigateur ; une feuille simple suffit pour le contenu.
jest.mock('../../KitchenSheet', () => ({
  KitchenSheet: ({ open, title, children }: { open: boolean; title: string; children: ReactNode }) =>
    open ? <div role="dialog" aria-label={title}>{children}</div> : null,
}));

const renderScreen = (state?: unknown) => render(
  <MemoryRouter initialEntries={[{ pathname: '/shopping/list', state }]}><ShoppingScreen /></MemoryRouter>,
);
const checkbox = (name: string) => screen.getByRole('checkbox', { name: new RegExp(`^${name},`) });

beforeAll(() => {
  window.scrollTo = jest.fn() as unknown as typeof window.scrollTo;
  if (!('PointerEvent' in window)) (window as unknown as { PointerEvent: typeof MouseEvent }).PointerEvent = class extends MouseEvent {};
});
beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  shopping.shoppingList = LIST();
  shopping.loading = false;
  shopping.error = null;
  shopping.pendingTransfer = false;
  shopping.isTransferring = false;
  shopping.lastShoppingChange = null;
  shopping.togglePurchased.mockResolvedValue(result('cmd-check'));
  shopping.removeFromShoppingList.mockResolvedValue(result('cmd-remove', { shopping_changes: [{ id: 'lait', outcome: 'removed', name: 'Lait' }] }));
  shopping.addToShoppingList.mockResolvedValue(result('cmd-add', { command_type: 'shopping_add', shopping_changes: [{ id: 'n', outcome: 'created', name: 'Beurre', quantity: 1, unit: 'pièce' }] }));
  shopping.addAllToInventory.mockResolvedValue({ command_id: 'cmd-store', inventory_ids: ['i1'] });
});

test('ce qui reste à acheter, par rayon ; le reste est « Dans le panier »', () => {
  renderScreen();
  expect(screen.getByText('3 articles à acheter')).toBeTruthy();
  expect(within(screen.getByRole('region', { name: /Fruits et légumes/ })).getByRole('checkbox', { name: /^Tomate, 1 pièce, 2,40\s€$/ })).toBeTruthy();
  expect(within(screen.getByRole('region', { name: /Crèmerie/ })).getByRole('checkbox', { name: /^Lait, 1 l/ })).toBeTruthy();
  const cart = screen.getByRole('region', { name: /Dans le panier/ });
  expect(within(cart).getByRole('checkbox', { name: /^Pain,/ }).getAttribute('aria-checked')).toBe('true');
  expect(screen.getByRole('progressbar', { name: 'Articles dans le panier' }).getAttribute('aria-valuenow')).toBe('1');
  expect(screen.getByText(/Total partiel\s:\s2,40\s€/)).toBeTruthy();
});

test('un appui coche tout de suite, sans attendre le serveur ; l’article reste un instant à sa place puis descend', async () => {
  let confirm!: () => void;
  shopping.togglePurchased.mockImplementation(() => new Promise(resolve => { confirm = () => resolve(result('cmd-check')); }));
  renderScreen();
  fireEvent.click(checkbox('Tomate'));
  expect(checkbox('Tomate').getAttribute('aria-checked')).toBe('true');
  expect(within(screen.getByRole('region', { name: /Fruits et légumes/ })).getByRole('checkbox', { name: /^Tomate,/ })).toBeTruthy();
  await waitFor(() => expect(shopping.togglePurchased).toHaveBeenCalledWith('tomate', true));
  await waitFor(() => expect(within(screen.getByRole('region', { name: /Dans le panier/ })).getByRole('checkbox', { name: /^Tomate,/ })).toBeTruthy(), { timeout: 2500 });
  await act(async () => { confirm(); });
});

test('cocher puis décocher aussitôt n’écrit rien : seul le dernier état voulu part', async () => {
  renderScreen();
  fireEvent.click(checkbox('Riz'));
  fireEvent.click(checkbox('Riz'));
  expect(checkbox('Riz').getAttribute('aria-checked')).toBe('false');
  await new Promise(resolve => { setTimeout(resolve, 50); });
  expect(shopping.togglePurchased).not.toHaveBeenCalled();
});

test('un cochage refusé le dit et rend l’article tel qu’il était', async () => {
  shopping.togglePurchased.mockRejectedValue(new Error('Cet article a changé entre-temps.'));
  renderScreen();
  fireEvent.click(checkbox('Lait'));
  await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Cet article a changé entre-temps.'));
  // Le calque tombe une fois la liste relue affichée : l'article revient décoché dans son rayon.
  await waitFor(() => expect(within(screen.getByRole('region', { name: /Crèmerie/ })).getByRole('checkbox', { name: /^Lait,/ }).getAttribute('aria-checked')).toBe('false'), { timeout: 2500 });
});

test('retirer depuis la modification : la ligne part tout de suite, et « Annuler » reprend la commande', async () => {
  renderScreen();
  fireEvent.click(screen.getByRole('button', { name: /modifier Lait$/ }));
  fireEvent.click(within(screen.getByRole('dialog', { name: 'Modifier Lait' })).getByRole('button', { name: 'Retirer (test)' }));
  expect(screen.queryByRole('checkbox', { name: /^Lait,/ })).toBeNull();
  await waitFor(() => expect(shopping.removeFromShoppingList).toHaveBeenCalledWith('lait'));
  await waitFor(() => expect(toast).toHaveBeenCalledWith('Lait retiré des courses.', expect.objectContaining({ action: expect.objectContaining({ label: 'Annuler' }) })));
  const calls = (toast as unknown as jest.Mock).mock.calls;
  const options = calls[calls.length - 1][1] as { action: { onClick: () => void } };
  options.action.onClick();
  // La file attend que la liste relue soit affichée ; ici, la liste simulée ne change pas.
  await waitFor(() => expect(undoStockCommand).toHaveBeenCalledWith('cmd-remove'), { timeout: 2500 });
});

test('ajouter : nom, quantité et unité sur une seule feuille, par la commande de la liste', async () => {
  renderScreen();
  fireEvent.click(screen.getByRole('button', { name: 'Ajouter aux courses' }));
  const sheet = screen.getByRole('dialog', { name: 'Ajouter aux courses' });
  fireEvent.change(within(sheet).getByRole('textbox', { name: 'Produit' }), { target: { value: 'Beurre' } });
  fireEvent.click(within(sheet).getByRole('button', { name: 'Ajouter' }));
  await waitFor(() => expect(shopping.addToShoppingList).toHaveBeenCalledWith({ productName: 'Beurre', quantity: 1, unit: 'pièce', category: 'Autres' }, undefined));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Ajouter aux courses' })).toBeNull());
  expect(toast).toHaveBeenCalledWith(expect.stringMatching(/Beurre/), expect.objectContaining({ action: expect.objectContaining({ label: 'Annuler' }) }));
});

test('un ajout refusé garde la saisie et dit pourquoi', async () => {
  shopping.addToShoppingList.mockRejectedValue(new Error('Indique une quantité positive.'));
  renderScreen();
  fireEvent.click(screen.getByRole('button', { name: 'Ajouter aux courses' }));
  const sheet = screen.getByRole('dialog', { name: 'Ajouter aux courses' });
  fireEvent.change(within(sheet).getByRole('textbox', { name: 'Produit' }), { target: { value: 'Beurre' } });
  fireEvent.click(within(sheet).getByRole('button', { name: 'Ajouter' }));
  expect((await within(sheet).findByRole('alert')).textContent).toBe('Indique une quantité positive.');
  expect((within(sheet).getByRole('textbox', { name: 'Produit' }) as HTMLInputElement).value).toBe('Beurre');
});

test('« Ranger » ouvre la vérification de l’interface actuelle, puis range', async () => {
  renderScreen();
  fireEvent.click(screen.getByRole('button', { name: 'Ranger 1 achat dans le stock' }));
  fireEvent.click(within(await screen.findByRole('dialog', { name: 'Ranger mes achats' })).getByRole('button', { name: 'Confirmer (test)' }));
  await waitFor(() => expect(shopping.addAllToInventory).toHaveBeenCalled());
});

test('la vérification attend les cochages encore en route : elle range ce que le bouton annonce', async () => {
  let confirm!: () => void;
  shopping.togglePurchased.mockImplementation(() => new Promise(resolve => { confirm = () => resolve(result('cmd-check')); }));
  renderScreen();
  fireEvent.click(checkbox('Riz'));
  fireEvent.click(screen.getByRole('button', { name: 'Ranger 2 achats dans le stock' }));
  await waitFor(() => expect(shopping.togglePurchased).toHaveBeenCalledWith('riz', true));
  expect(screen.queryByRole('dialog', { name: 'Ranger mes achats' })).toBeNull();
  await act(async () => { confirm(); });
  expect(await screen.findByRole('dialog', { name: 'Ranger mes achats' }, { timeout: 2500 })).toBeTruthy();
});

test('pendant un rangement, la liste attend : ni retrait, ni modification, ni ajout', () => {
  shopping.isTransferring = true;
  renderScreen();
  expect((checkbox('Lait') as HTMLButtonElement).disabled).toBe(true);
  expect((screen.getByRole('button', { name: /modifier Lait$/ }) as HTMLButtonElement).disabled).toBe(true);
  expect((screen.getByRole('button', { name: 'Ajouter aux courses' }) as HTMLButtonElement).disabled).toBe(true);
});

test('rien de coché : pas de bouton « Ranger »', () => {
  shopping.shoppingList = LIST().filter(row => !row.is_purchased);
  renderScreen();
  expect(screen.queryByRole('button', { name: /^Ranger/ })).toBeNull();
});

test('une liste vide le dit, avec l’ajout et les courses du menu à portée', () => {
  shopping.shoppingList = [];
  renderScreen();
  expect(screen.getByText('Ta liste est vide')).toBeTruthy();
  expect(screen.getByRole('button', { name: /Ajouter un produit/ })).toBeTruthy();
  expect(screen.getByRole('link', { name: /Courses du menu/ }).getAttribute('href')).toBe('/shopping/week');
});

test('un ticket appliqué sur sa page arrive avec « Annuler »', () => {
  renderScreen({ shoppingChange: { commandId: 'cmd-receipt', message: 'Ticket appliqué : 3 articles cochés.' } });
  expect(toast).toHaveBeenCalledWith('Ticket appliqué : 3 articles cochés.', expect.objectContaining({ action: expect.objectContaining({ label: 'Annuler' }) }));
});

test('une erreur avec une liste affichée reste visible, avec « Actualiser les courses »', async () => {
  shopping.error = 'Action confirmée, mais la liste n’a pas pu être relue. Actualise les courses.';
  renderScreen();
  expect(screen.getByRole('alert').textContent).toMatch(/n’a pas pu être relue/);
  fireEvent.click(screen.getByRole('button', { name: 'Actualiser les courses' }));
  await waitFor(() => expect(shopping.refetch).toHaveBeenCalled());
  await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
});

test('une action d’une visite précédente, confirmée à la reprise, arrive avec « Annuler »', () => {
  shopping.lastShoppingChange = { commandId: 'cmd-resume', message: 'Lait coché.' };
  renderScreen();
  expect(toast).toHaveBeenCalledWith('Lait coché.', expect.objectContaining({ action: expect.objectContaining({ label: 'Annuler' }) }));
});

test('au clavier, cocher garde la main sur la liste : le focus passe à la ligne voisine', async () => {
  shopping.togglePurchased.mockImplementation(() => new Promise(() => undefined));
  renderScreen();
  const tomate = checkbox('Tomate');
  tomate.focus();
  fireEvent.click(tomate, { detail: 0 });
  await waitFor(() => expect(within(screen.getByRole('region', { name: /Dans le panier/ })).getByRole('checkbox', { name: /^Tomate,/ })).toBeTruthy(), { timeout: 2500 });
  await waitFor(() => expect((document.activeElement as HTMLElement | null)?.getAttribute('aria-label')).toMatch(/^(Lait|Riz),/));
});

test('une liste illisible le dit et propose de réessayer', () => {
  shopping.shoppingList = [];
  shopping.error = 'Impossible de charger les courses. Réessaie.';
  renderScreen();
  expect(screen.getByRole('alert').textContent).toMatch(/Impossible de charger les courses/);
  fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
  expect(shopping.refetch).toHaveBeenCalled();
});
