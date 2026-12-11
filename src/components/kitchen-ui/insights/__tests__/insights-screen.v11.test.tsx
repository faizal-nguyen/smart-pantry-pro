import type { ReactNode } from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { StockInsights } from '@/lib/stockInsights';
import type { WasteEvent } from '@/lib/wasteSummary';
import InsightsScreen from '../InsightsScreen';

// « Mes analyses » dans la nouvelle interface : le stock mesuré et les pertes déclarées.
type Status = 'loading' | 'error' | 'ready';
let mockStock: { status: Status; insights: StockInsights | null; retry: jest.Mock } = { status: 'loading', insights: null, retry: jest.fn() };
let mockWaste: { status: Status; events: WasteEvent[]; retry: jest.Mock; remove: jest.Mock } = { status: 'loading', events: [], retry: jest.fn(), remove: jest.fn() };
jest.mock('@/hooks/useStockInsights', () => ({ useStockInsights: () => mockStock }));
jest.mock('@/hooks/useWasteLog', () => ({ useWasteLog: () => mockWaste }));
jest.mock('@/hooks/useCalendarToday', () => ({
  ...jest.requireActual('@/hooks/useCalendarToday'),
  useCalendarToday: () => '2026-12-11',
}));
jest.mock('../../KitchenSheet', () => {
  const { useEffect, useRef } = jest.requireActual<typeof import('react')>('react');
  return {
    KitchenSheet: ({ open, title, children, onOpenChange, onCloseAutoFocus }:
      { open: boolean; title: string; children: ReactNode; onOpenChange: (open: boolean) => void; onCloseAutoFocus?: (event: Event) => void }) => {
      const was = useRef(open);
      useEffect(() => {
        if (was.current && !open) onCloseAutoFocus?.(new Event('focus', { cancelable: true }));
        was.current = open;
      });
      return open ? <div role="dialog" aria-label={title} onKeyDown={event => { if (event.key === 'Escape') onOpenChange(false); }}>{children}</div> : null;
    },
  };
});

const STOCK: StockInsights = { lotsInStock: 10, expiringSoon: 3, undatedLots: 2, expiredLots: 1, horizon: '2026-12-18' };
const loss = (id: string, day: string, extra: Partial<WasteEvent> = {}): WasteEvent => ({
  id, product_name: `Produit ${id}`, category: 'Légumes', quantity: 1, unit_type: 'pièce', reason: 'spoiled', notes: null,
  estimated_cost_eur: null, occurred_at: `${day}T10:00:00Z`, ...extra,
});
const LOSSES = [
  loss('1', '2026-12-09', { product_name: 'Courgettes', estimated_cost_eur: 1.2 }),
  loss('2', '2026-12-06', { product_name: 'Yaourts', category: 'Produits laitiers', reason: 'expired', notes: 'Oubliés au fond' }),
  loss('3', '2026-10-27', { product_name: 'Tomates', reason: 'expired', estimated_cost_eur: 1.5 }),
];

function Where() {
  const location = useLocation();
  return <p>Arrivée sur {location.pathname}</p>;
}
const show = (entry: string | { pathname: string; hash?: string; state?: unknown } = '/insights') => render(
  <MemoryRouter initialEntries={[entry]}><Routes>
    <Route path="/insights" element={<InsightsScreen />} />
    <Route path="*" element={<Where />} />
  </Routes></MemoryRouter>,
);
const ready = (events: WasteEvent[] = LOSSES) => {
  mockStock = { status: 'ready', insights: STOCK, retry: jest.fn() };
  mockWaste = { status: 'ready', events, retry: jest.fn(), remove: jest.fn().mockResolvedValue(undefined) };
};
const losses = () => within(document.getElementById('pertes')!);

beforeEach(() => {
  mockStock = { status: 'loading', insights: null, retry: jest.fn() };
  mockWaste = { status: 'loading', events: [], retry: jest.fn(), remove: jest.fn() };
  Element.prototype.scrollIntoView = jest.fn();
  window.scrollTo = jest.fn() as unknown as typeof window.scrollTo;
});

test('pendant la lecture, rien ne s’affiche comme un zéro', () => {
  show();
  expect(screen.getByRole('heading', { level: 1, name: 'Mes analyses' })).toBeInTheDocument();
  expect(screen.getByText('Chargement de ton stock…').closest('[role="status"]')).not.toBeNull();
  expect(screen.getByText('Chargement de tes pertes…').closest('[role="status"]')).not.toBeNull();
  expect(screen.queryByText('0')).toBeNull();
});

test('le stock : à utiliser sous 7 jours, en stock, et ce qui n’est pas compté', () => {
  ready();
  show();
  const stock = within(screen.getByRole('region', { name: 'Ton stock' }));
  expect(stock.getByText('3').closest('p')).toHaveTextContent('3lots à utiliser sous 7 jours');
  expect(stock.getByText('d’ici le vendredi 18 décembre')).toBeInTheDocument();
  expect(stock.getByText('10').closest('p')).toHaveTextContent('10lots en stock');
  expect(stock.getByText('2 lots sans date et 1 lot à date dépassée : comptés en stock, pas dans les 7 jours.')).toBeInTheDocument();
  expect(stock.getByRole('link', { name: 'Mon stock' })).toHaveAttribute('href', '/pantry/inventory');
});

test('un stock vide ou illisible le dit, avec le geste qui suit', () => {
  mockStock = { status: 'ready', insights: { ...STOCK, lotsInStock: 0, expiringSoon: 0 }, retry: jest.fn() };
  const view = show();
  expect(screen.getByText('Aucun produit en stock')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Ajouter au stock' })).toHaveAttribute('href', '/pantry/inventory');
  view.unmount();
  mockStock = { status: 'error', insights: null, retry: jest.fn() };
  show();
  const alert = screen.getByRole('alert');
  expect(alert).toHaveTextContent('Impossible de lire ton stock pour le moment.');
  fireEvent.click(within(alert).getByRole('button', { name: 'Réessayer' }));
  expect(mockStock.retry).toHaveBeenCalled();
});

test('les pertes des 30 derniers jours : total, période, coût connu, motifs et catégories ; puis depuis le début', () => {
  ready();
  show();
  const section = losses();
  expect(section.getByRole('button', { name: '30 derniers jours' })).toHaveAttribute('aria-pressed', 'true');
  expect(section.getByText('pertes déclarées').closest('p')).toHaveTextContent('2pertes déclarées');
  expect(section.getByText('30 derniers jours, depuis le 12 novembre')).toBeInTheDocument();
  expect(section.getByText(/connu pour 1 perte sur 2/)).toBeInTheDocument();
  const reasons = within(section.getByRole('region', { name: 'Par motif' }));
  expect(reasons.getAllByRole('listitem').map(item => item.textContent)).toEqual(['Périmé1', 'Abîmé1']);
  expect(within(section.getByRole('region', { name: 'Par catégorie' })).getAllByRole('listitem')).toHaveLength(2);
  fireEvent.click(section.getByRole('button', { name: 'Depuis le début' }));
  expect(section.getByText('pertes déclarées').closest('p')).toHaveTextContent('3pertes déclarées');
  expect(section.getByText('Depuis le 27 octobre')).toBeInTheDocument();
  expect(section.getByText(/connu pour 2 pertes sur 3/)).toBeInTheDocument();
});

test('sans perte récente, l’historique reste et « Voir depuis le début » change la période', () => {
  ready([loss('3', '2026-10-27', { product_name: 'Tomates' })]);
  show();
  expect(screen.getByText('Aucune perte sur les 30 derniers jours')).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 3, name: 'Historique' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Voir depuis le début' }));
  expect(screen.getByRole('button', { name: 'Depuis le début' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('button', { name: 'Depuis le début' })).toHaveFocus();
  expect(losses().getByText('perte déclarée').closest('p')).toHaveTextContent('1perte déclarée');
});

test('aucune perte déclarée : une invitation à déclarer depuis le stock, sans période ni chiffre', () => {
  ready([]);
  show();
  expect(screen.getByText('Aucune perte déclarée pour l’instant')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Déclarer depuis mon stock' })).toHaveAttribute('href', '/pantry/inventory');
  expect(screen.queryByRole('group', { name: 'Période' })).toBeNull();
});

test('des pertes illisibles le disent, et se relisent', () => {
  mockStock = { status: 'ready', insights: STOCK, retry: jest.fn() };
  mockWaste = { status: 'error', events: [], retry: jest.fn(), remove: jest.fn() };
  show();
  const alert = screen.getByRole('alert');
  expect(alert).toHaveTextContent('Impossible de lire tes pertes pour le moment.');
  fireEvent.click(within(alert).getByRole('button', { name: 'Réessayer' }));
  expect(mockWaste.retry).toHaveBeenCalled();
});

test('l’historique : détails, note, et les plus anciennes par vingt', () => {
  ready([...LOSSES, ...Array.from({ length: 22 }, (_, index) => loss(`v${index}`, '2026-09-01'))]);
  show();
  const history = within(screen.getByRole('list', { name: 'Historique' }));
  expect(history.getAllByRole('listitem')).toHaveLength(20);
  expect(history.getByText(/^9 décembre 2026 · Abîmé · Légumes · 1 pièce · 1,20\s€$/)).toBeInTheDocument();
  expect(history.getByText('Oubliés au fond')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Afficher les plus anciennes' }));
  expect(history.getAllByRole('listitem')).toHaveLength(25);
  // Le bouton a disparu à la dernière page : le focus passe à la première déclaration ajoutée.
  expect(history.getAllByRole('listitem')[20]).toHaveFocus();
  expect(screen.queryByRole('button', { name: 'Afficher les plus anciennes' })).toBeNull();
});

test('supprimer une déclaration : la feuille dit que le stock n’est pas recrédité, puis le focus va à l’historique', async () => {
  ready();
  show();
  fireEvent.click(screen.getByRole('button', { name: 'Supprimer la déclaration : Courgettes, 9 décembre 2026' }));
  const sheet = screen.getByRole('dialog', { name: 'Supprimer cette déclaration ?' });
  expect(sheet).toHaveTextContent('« Courgettes », 9 décembre 2026. Elle disparaît du journal des pertes et de ces chiffres. Le stock n’est pas recrédité.');
  await act(async () => { fireEvent.click(within(sheet).getByRole('button', { name: 'Supprimer' })); });
  expect(mockWaste.remove).toHaveBeenCalledWith('1');
  expect(screen.queryByRole('dialog')).toBeNull();
  await waitFor(() => expect(screen.getByRole('heading', { level: 3, name: 'Historique' })).toHaveFocus());
  expect(screen.getByText('Déclaration supprimée.')).toHaveAttribute('role', 'status');
});

test('une suppression refusée reste dans la feuille ; « Annuler » rend le focus à la corbeille', async () => {
  ready();
  mockWaste.remove.mockRejectedValueOnce(new Error('refus'));
  show();
  const trash = screen.getByRole('button', { name: 'Supprimer la déclaration : Yaourts, 6 décembre 2026' });
  fireEvent.click(trash);
  const sheet = screen.getByRole('dialog', { name: 'Supprimer cette déclaration ?' });
  await act(async () => { fireEvent.click(within(sheet).getByRole('button', { name: 'Supprimer' })); });
  expect(within(sheet).getByRole('alert')).toHaveTextContent('La déclaration n’a pas pu être supprimée. Réessaie.');
  fireEvent.click(within(sheet).getByRole('button', { name: 'Annuler' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  await waitFor(() => expect(trash).toHaveFocus());
});

test('supprimer la dernière déclaration rend le focus au titre de la section', async () => {
  ready([LOSSES[0]]);
  show();
  fireEvent.click(screen.getByRole('button', { name: /^Supprimer la déclaration : Courgettes/ }));
  mockWaste.remove.mockImplementationOnce(async () => { mockWaste = { ...mockWaste, events: [] }; });
  await act(async () => { fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Supprimer' })); });
  await waitFor(() => expect(screen.getByRole('heading', { level: 2, name: 'Pertes déclarées' })).toHaveFocus());
});

test('le retour mène au Profil, ou au stock après une perte déclarée ; #pertes défile une fois tout lu', () => {
  ready();
  const view = show({ pathname: '/insights', hash: '#pertes' });
  expect(screen.getByRole('link', { name: 'Profil' })).toHaveAttribute('href', '/settings');
  expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({ block: 'start' });
  view.unmount();
  show({ pathname: '/insights', state: { from: 'stock' } });
  fireEvent.click(screen.getByRole('link', { name: 'Stock' }));
  expect(screen.getByText('Arrivée sur /pantry/inventory')).toBeInTheDocument();
});

test('l’écran s’ouvre en haut, sauf quand on vient voir ses pertes', () => {
  ready();
  const view = show();
  expect(window.scrollTo).toHaveBeenCalledWith(0, 0);
  view.unmount();
  jest.mocked(window.scrollTo).mockClear();
  show({ pathname: '/insights', hash: '#pertes' });
  expect(window.scrollTo).not.toHaveBeenCalled();
});

test('#pertes attend que les deux sections aient répondu, puis défile jusqu’aux pertes', () => {
  mockStock = { status: 'loading', insights: null, retry: jest.fn() };
  mockWaste = { status: 'ready', events: LOSSES, retry: jest.fn(), remove: jest.fn() };
  const entry = { pathname: '/insights', hash: '#pertes' };
  const view = show(entry);
  const scroll = jest.mocked(Element.prototype.scrollIntoView);
  expect(scroll).not.toHaveBeenCalled();
  mockStock = { status: 'ready', insights: STOCK, retry: jest.fn() };
  view.rerender(<MemoryRouter initialEntries={[entry]}><Routes><Route path="/insights" element={<InsightsScreen />} /></Routes></MemoryRouter>);
  expect(scroll).toHaveBeenCalledTimes(1);
  expect((scroll.mock.contexts[0] as HTMLElement).id).toBe('pertes');
});

test('pendant la suppression, la feuille reste ouverte et un second appui n’envoie rien', async () => {
  ready();
  let finish: () => void = () => undefined;
  mockWaste.remove.mockImplementationOnce(() => new Promise<void>(resolve => { finish = resolve; }));
  show();
  fireEvent.click(screen.getByRole('button', { name: /^Supprimer la déclaration : Courgettes/ }));
  const sheet = screen.getByRole('dialog', { name: 'Supprimer cette déclaration ?' });
  fireEvent.click(within(sheet).getByRole('button', { name: 'Supprimer' }));
  const busy = within(sheet).getByRole('button', { name: 'Suppression…' });
  fireEvent.click(busy);
  fireEvent.keyDown(sheet, { key: 'Escape' });
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  expect(mockWaste.remove).toHaveBeenCalledTimes(1);
  await act(async () => { finish(); });
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('si la relecture échoue après la suppression, le focus va au titre de la section', async () => {
  ready();
  show();
  fireEvent.click(screen.getByRole('button', { name: /^Supprimer la déclaration : Courgettes/ }));
  mockWaste.remove.mockImplementationOnce(async () => { mockWaste = { ...mockWaste, status: 'error', events: [] }; });
  await act(async () => { fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Supprimer' })); });
  expect(screen.getByRole('alert')).toHaveTextContent('Impossible de lire tes pertes pour le moment.');
  await waitFor(() => expect(screen.getByRole('heading', { level: 2, name: 'Pertes déclarées' })).toHaveFocus());
});

test('des déclarations toutes sans date utilisable : rien à voir depuis le début, on le dit', () => {
  ready([loss('x', 'pas une date', { occurred_at: 'pas une date' })]);
  show();
  expect(screen.getByText('Aucune perte sur les 30 derniers jours')).toBeInTheDocument();
  expect(screen.getByText('1 déclaration sans date utilisable, non comptée. Elle reste dans l’historique.')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Voir depuis le début' })).toBeNull();
});
