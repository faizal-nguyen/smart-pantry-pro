import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import RoutineDiscardDialog from '../RoutineDiscardDialog';

// « Voir mes pertes », après une perte déclarée depuis le stock : « Mes analyses » saura proposer le retour au stock.
const OWNER = '00000000-0000-4000-8000-000000000001';
const DRAFT = {
  owner: OWNER, event_id: '00000000-0000-4000-8000-000000000002', inventory_id: '00000000-0000-4000-8000-000000000003',
  product_id: '00000000-0000-4000-8000-000000000004', product_name: 'Courgettes', category: 'Légumes', quantity: '2', unit: 'pièce',
  reason: 'spoiled', notes: '', cost: '', occurred_at: '2026-12-11T10:00:00Z', command: null, stock_confirmed: false,
};
jest.mock('@/hooks/useAuthenticatedUser', () => ({ useAuthenticatedUser: () => ({ id: '00000000-0000-4000-8000-000000000001' }) }));
jest.mock('@/lib/ownedStorage', () => ({ useOwnedValue: () => [DRAFT, jest.fn(), null] }));
// Le service passe par le client d'API (import.meta) : seul ce que le dialogue appelle est simulé.
jest.mock('@/services/stockDiscard', () => ({
  DiscardDraftSchema: { safeParse: (data: unknown) => ({ success: true, data }) },
  confirmDiscard: jest.fn().mockResolvedValue({ commandId: 'commande' }),
  editDiscard: jest.fn(),
  abandonDiscardDraft: jest.fn(),
}));

function Arrival() {
  const { pathname, hash, state } = useLocation();
  return <p>Arrivée sur {pathname}{hash}, depuis {(state as { from?: string } | null)?.from ?? 'nulle part'}</p>;
}

test('le lien mène aux pertes en disant qu’on vient du stock', async () => {
  render(
    <MemoryRouter initialEntries={['/pantry/inventory']}><Routes>
      <Route path="/pantry/inventory" element={<RoutineDiscardDialog open onOpenChange={jest.fn()} onSaved={jest.fn()} />} />
      <Route path="/insights" element={<Arrival />} />
    </Routes></MemoryRouter>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Confirmer et jeter' }));
  fireEvent.click(await screen.findByRole('link', { name: 'Voir mes pertes' }));
  expect(screen.getByText('Arrivée sur /insights#pertes, depuis stock')).toBeInTheDocument();
});
