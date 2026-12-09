import type { ReactNode } from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation, useNavigationType } from 'react-router-dom';
import type { ReceiptLine, ReceiptScan } from '@smart/shared';
import { fetchReceipt, fetchReceiptHistory, pendingReceipt, reconcileReceipt, resendReceipt, scanReceipt } from '@/services/receipts';
import ReceiptScanScreen from '../ReceiptScanScreen';

// Refonte 2026-12-09 : « Scanner le ticket » de la nouvelle interface, sur le parcours de l'écran actuel.
const OWNER = '00000000-0000-4000-8000-000000000001';
const SCAN = '70000000-0000-4000-8000-000000000001';
jest.mock('@/hooks/useAuthenticatedUser', () => ({ useAuthenticatedUser: () => ({ id: OWNER }) }));
jest.mock('@/lib/api', () => ({ ApiError: class extends Error {
  status: number; code?: string;
  constructor(message: string, options: { status: number; code?: string }) { super(message); this.status = options.status; this.code = options.code; }
} }));
jest.mock('@/lib/photoResize', () => ({ RECEIPT_PHOTO_SIDE: 2048, resizePhoto: jest.fn(async () => new Blob(['jpeg'], { type: 'image/jpeg' })) }));
jest.mock('@/services/receipts', () => ({
  scanReceipt: jest.fn(), fetchReceipt: jest.fn(), fetchReceiptHistory: jest.fn(), reconcileReceipt: jest.fn(), resendReceipt: jest.fn(), pendingReceipt: jest.fn(),
}));
jest.mock('motion-plus/react', () => ({ AnimateNumber: ({ children }: { children: ReactNode }) => <span>{children}</span> }));
// Le tiroir vaul a besoin d'un navigateur ; une feuille simple suffit pour le contenu.
jest.mock('../../KitchenSheet', () => ({
  KitchenSheet: ({ open, title, description, children }: { open: boolean; title: string; description?: string; children: ReactNode }) =>
    open ? <div role="dialog" aria-label={title} aria-description={description}>{children}</div> : null,
}));
const mockRefetch = jest.fn(async () => undefined);
const mockRows = [
  { id: 'milk', product_id: 'p1', quantity: 2, unit: 'pièce', stock_version: 3, is_purchased: false, priority: 1, created_at: '2026-11-20T10:00:00Z', updated_at: '',
    product: { id: 'p1', name: 'Lait', category: 'Épicerie', unit_type: 'pièce' } },
  { id: 'rice', product_id: 'p2', quantity: 1, unit: 'kg', stock_version: 1, is_purchased: false, priority: 1, created_at: '2026-11-21T10:00:00Z', updated_at: '',
    product: { id: 'p2', name: 'Riz', category: 'Épicerie', unit_type: 'kg' } },
];
jest.mock('@/hooks/useShoppingList', () => ({ useShoppingList: () => ({ shoppingList: mockRows, loading: false, error: null, refetch: mockRefetch }) }));
const { ApiError } = jest.requireMock('@/lib/api') as { ApiError: new (message: string, options: { status: number; code?: string }) => Error };

const read = (raw_text: string, name: string, extra: Partial<ReceiptLine> = {}): ReceiptLine => ({
  raw_text, name, quantity: null, unit: null, package: null, unit_price: null, total_price: 1.05, food: true, confidence: 'high', ...extra,
});
const scan = (extra: Partial<ReceiptScan> = {}): ReceiptScan => ({ id: SCAN, state: 'read', store: 'Marché', purchased_on: '2026-11-20', total: 3.15,
  currency: 'EUR', created_at: '2026-11-25T10:00:00Z', applied_at: null, possible_duplicate: null,
  lines: [read('LAIT 1/2 ECR', 'Lait demi-écrémé'), read('CHOCO NOIR', 'Chocolat noir', { total_price: 1.99 }), read('SAC', 'Sac', { food: false, total_price: 0.1 })], ...extra });
const result = { command_id: 'c1', command_type: 'reconcile_receipt', status: 'confirmed', affected_tables: ['shopping_list'],
  shopping_changes: [{ id: 'milk', outcome: 'checked' }, { id: 'n', outcome: 'created', note: 'receipt_added' }] };

function Location() {
  const location = useLocation();
  const type = useNavigationType();
  return <output data-testid="location">{type} {location.pathname}{location.search}|{JSON.stringify(location.state)}</output>;
}
const open = (entry = '/shopping/ticket') => render(<MemoryRouter initialEntries={[entry]}>
  <Routes><Route path="/shopping/ticket" element={<><ReceiptScanScreen /><Location /></>} /><Route path="/shopping/list" element={<Location />} /></Routes>
</MemoryRouter>);
const photo = (container: HTMLElement) => fireEvent.change(container.querySelector('input[aria-label="Image du ticket"]')!, {
  target: { files: [new File(['x'], 'ticket.heic', { type: 'image/heic' })] } });
const apply = (count: number) => screen.getByRole('button', { name: `Rapprocher ${count} ${count > 1 ? 'achats' : 'achat'} de ma liste` });

beforeEach(() => {
  jest.clearAllMocks(); sessionStorage.clear();
  jest.mocked(fetchReceiptHistory).mockResolvedValue([]);
  jest.mocked(pendingReceipt).mockResolvedValue(null);
});

test('le départ propose la photo et les tickets récents ; un ticket lu mais pas rapproché se reprend', async () => {
  jest.mocked(fetchReceiptHistory).mockResolvedValueOnce([
    { id: SCAN, state: 'read', store: 'Marché', purchased_on: '2026-11-20', total: 3.15, currency: 'EUR', line_count: 3, created_at: '2026-11-25T10:00:00Z', applied_at: null },
    { id: '70000000-0000-4000-8000-000000000002', state: 'applied', store: null, purchased_on: null, total: null, currency: null, line_count: 1,
      created_at: '2026-11-18T10:00:00Z', applied_at: '2026-11-18T11:00:00Z' },
  ]);
  open();
  expect(screen.getByRole('heading', { name: 'Scanner le ticket' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Prendre une photo' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Choisir une image' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /Courses/ })).toHaveAttribute('href', '/shopping/list');
  const history = await screen.findByRole('region', { name: 'Tickets récents' });
  expect(within(history).getByRole('link', { name: 'Reprendre le ticket 20 novembre · Marché' })).toHaveAttribute('href', `/shopping/ticket?scan=${SCAN}`);
  expect(within(history).getByText(/rapproché le 18 novembre/)).toBeInTheDocument();
});

test('une photo est lue, puis le ticket apparaît par groupes avec un seul bouton pour rapprocher', async () => {
  jest.mocked(scanReceipt).mockResolvedValueOnce(scan());
  const { container } = open();
  photo(container);
  expect(await screen.findByRole('heading', { name: '3 articles lus' })).toBeInTheDocument();
  expect(scanReceipt).toHaveBeenCalledWith(OWNER, expect.any(Blob), expect.any(AbortSignal));
  expect(screen.getByTestId('location')).toHaveTextContent(`/shopping/ticket?scan=${SCAN}`);
  expect(screen.getByRole('heading', { name: /^Cochés sur ta liste 1$/ })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: /^Ajoutés comme achetés 1$/ })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: /^Écartés 1$/ })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: /^Restent à acheter 1$/ })).toBeInTheDocument();
  // La ligne cochée prend la quantité de la liste : elle le dit, en mots.
  expect(screen.getByRole('button', { name: /^Lait demi-écrémé, .*à vérifier : quantité de ta liste/ })).toBeInTheDocument();
  expect(apply(2)).toBeEnabled();
});

test('une ligne s’ouvre dans une feuille ; l’écarter la déplace et met le bouton à jour', async () => {
  jest.mocked(fetchReceipt).mockResolvedValueOnce(scan());
  open(`/shopping/ticket?scan=${SCAN}`);
  fireEvent.click(await screen.findByRole('button', { name: /^Chocolat noir,/ }));
  const sheet = screen.getByRole('dialog', { name: 'Chocolat noir' });
  expect(sheet).toHaveAttribute('aria-description', 'Sur le ticket : CHOCO NOIR');
  fireEvent.change(within(sheet).getByRole('combobox', { name: 'Rapprocher Chocolat noir de' }), { target: { value: 'skip' } });
  expect(within(sheet).queryByRole('textbox', { name: 'Quantité de Chocolat noir' })).toBeNull();
  fireEvent.click(within(sheet).getByRole('button', { name: 'OK' }));
  expect(screen.getByRole('heading', { name: /^Écartés 2$/ })).toBeInTheDocument();
  expect(apply(1)).toBeEnabled();
});

test('rapprocher envoie un seul reconcile_receipt, puis Courses s’ouvre avec l’annonce à annuler', async () => {
  jest.mocked(fetchReceipt).mockResolvedValueOnce(scan());
  jest.mocked(reconcileReceipt).mockResolvedValueOnce(result as never);
  open(`/shopping/ticket?scan=${SCAN}`);
  await screen.findByRole('heading', { name: '3 articles lus' });
  fireEvent.click(apply(2));
  await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('REPLACE /shopping/list'));
  expect(reconcileReceipt).toHaveBeenCalledTimes(1);
  expect(screen.getByTestId('location')).toHaveTextContent('"shoppingChange":{"commandId":"c1"');
});

test('un ticket peut-être déjà rapproché attend ta confirmation avant l’envoi', async () => {
  jest.mocked(fetchReceipt).mockResolvedValueOnce(scan({ possible_duplicate: { id: 'other', applied_at: '2026-11-19T10:00:00Z' } }));
  jest.mocked(reconcileReceipt).mockResolvedValueOnce(result as never);
  open(`/shopping/ticket?scan=${SCAN}`);
  await screen.findByRole('heading', { name: '3 articles lus' });
  fireEvent.click(apply(2));
  expect(await screen.findByText('Confirme d’abord que c’est un autre ticket.')).toBeInTheDocument();
  expect(reconcileReceipt).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('checkbox', { name: 'C’est un autre ticket' }));
  fireEvent.click(apply(2));
  await waitFor(() => expect(reconcileReceipt).toHaveBeenCalledTimes(1));
});

test('un envoi sans réponse propose « Renvoyer », qui renvoie la même commande', async () => {
  jest.mocked(fetchReceipt).mockResolvedValueOnce(scan());
  jest.mocked(reconcileReceipt).mockRejectedValueOnce(new ApiError('La connexion a été coupée.', { status: 503, code: 'UPSTREAM_UNAVAILABLE' }));
  open(`/shopping/ticket?scan=${SCAN}`);
  await screen.findByRole('heading', { name: '3 articles lus' });
  fireEvent.click(apply(2));
  expect((await screen.findByRole('alert')).textContent).toMatch(/renvoie-le/);
  expect(screen.queryByRole('button', { name: /^Rapprocher/ })).toBeNull();
  jest.mocked(resendReceipt).mockResolvedValueOnce(result as never);
  fireEvent.click(screen.getByRole('button', { name: 'Renvoyer' }));
  await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('REPLACE /shopping/list'));
  expect(resendReceipt).toHaveBeenCalledWith(SCAN);
  expect(reconcileReceipt).toHaveBeenCalledTimes(1);
});

test('un ticket déjà rapproché le dit, avec le chemin vers les courses', async () => {
  jest.mocked(fetchReceipt).mockResolvedValueOnce(scan({ state: 'applied', applied_at: '2026-11-20T18:00:00Z' }));
  open(`/shopping/ticket?scan=${SCAN}`);
  expect(await screen.findByText('Ce ticket a été rapproché de ta liste le 20 novembre.')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Voir mes courses' })).toHaveAttribute('href', '/shopping/list');
});

test('une photo illisible garde les mots du serveur et propose de cocher à la main', async () => {
  jest.mocked(scanReceipt).mockRejectedValueOnce(new ApiError('Ce ticket n’a pas pu être lu : reprends la photo.', { status: 422, code: 'RECEIPT_UNREADABLE' }));
  const { container } = open();
  photo(container);
  const alert = await screen.findByRole('alert');
  expect(alert.textContent).toMatch(/reprends la photo/);
  expect(within(alert).getByRole('link', { name: 'Cocher mes achats à la main' })).toHaveAttribute('href', '/shopping/list');
});
