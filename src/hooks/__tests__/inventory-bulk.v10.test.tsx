import { act, renderHook, waitFor } from '@testing-library/react';
import { useInventory } from '../useInventory';
import { commandForIntent, executeStockCommand, finishIntent } from '@/services/stockCommands';

let mockPending: unknown = null;
const lot = (id: string, quantity: number, unit: string, version: number, location: string | null) =>
  ({ id, product_id: `p-${id}`, quantity, unit, stock_version: version, expiry_date: null, location, product: { id: `p-${id}`, name: id, unit_type: unit, category: '' } });
const LOTS = [lot('rice', 2, 'paquet', 3, 'Placard'), lot('oil', 0.75, 'l', 1, null), lot('peas', 400, 'g', 5, 'Congélateur')];
let mockRows = LOTS;
jest.mock('@/integrations/supabase/client', () => ({ supabase: {
  auth: { getUser: async () => ({ data: { user: { id: 'A' } } }), getSession: async () => ({ data: { session: { user: { id: 'A' } } } }) },
  from: (table: string) => {
    const query: Record<string, unknown> = { select: () => query, eq: () => query, in: () => query, order: () => query,
      then: (resolve: (value: unknown) => unknown) => Promise.resolve({ data: table === 'inventory' ? mockRows : [], error: null }).then(resolve) };
    return query;
  },
} }));
jest.mock('@/hooks/useAuthenticatedUser', () => ({ useAuthSessionOptional: () => ({ user: { id: 'A' }, isLoading: false }) }));
jest.mock('@/lib/agentEvents', () => ({ dispatchAgentDbChanged: jest.fn(), useAgentDbInvalidation: jest.fn() }));
jest.mock('@/services/voice/voiceOutputService', () => ({ voiceOutputService: {} }));
jest.mock('@/services/stockCommands', () => ({ pendingIntent: async () => mockPending, finishIntent: jest.fn(),
  executeStockCommand: jest.fn(async (command: { command_id: string }) => ({ command_id: command.command_id, status: 'confirmed', affected_tables: ['inventory'] })),
  commandForIntent: jest.fn(async (kind: string, _intent: string, payload: unknown) => ({ command_id: 'new', command_type: kind, payload_version: 1, payload })),
}));
beforeEach(() => { jest.clearAllMocks(); mockPending = null; mockRows = LOTS; });

async function adjust(changes: Parameters<ReturnType<typeof useInventory>['adjustLots']>[0]) {
  const { result } = renderHook(() => useInventory());
  await waitFor(() => expect(result.current.loading).toBe(false));
  let outcome: Promise<unknown> = Promise.resolve();
  await act(async () => { outcome = result.current.adjustLots(changes); await outcome.catch(() => undefined); });
  return outcome;
}

describe('editing several lots at once (V11-05 E5)', () => {
  test('a move leaves in one adjust_inventory, lots in id order: each keeps its quantity and unit, on its version', async () => {
    await expect(adjust([{ id: 'rice', location: 'Cave' }, { id: 'peas', location: 'Cave' }])).resolves.toMatchObject({ command_id: 'new' });
    expect(commandForIntent).toHaveBeenCalledTimes(1);
    expect(commandForIntent).toHaveBeenCalledWith('adjust_inventory', 'inventory-bulk', { items: [
      { id: 'peas', quantity: 400, unit: 'g', expected_version: 5, location: 'Cave' },
      { id: 'rice', quantity: 2, unit: 'paquet', expected_version: 3, location: 'Cave' },
    ] });
    expect(finishIntent).toHaveBeenCalledWith('inventory-bulk');
  });

  test('lots marked empty are set to nothing, their location untouched', async () => {
    await adjust([{ id: 'rice', quantity: 0 }, { id: 'oil', quantity: 0 }]);
    expect(commandForIntent).toHaveBeenCalledWith('adjust_inventory', 'inventory-bulk', { items: [
      { id: 'oil', quantity: 0, unit: 'l', expected_version: 1 },
      { id: 'rice', quantity: 0, unit: 'paquet', expected_version: 3 },
    ] });
  });

  // Review 2026-11-30: the versions are those read when the confirmation opened, not when it is sent.
  test('the versions given are the ones sent', async () => {
    await adjust([{ id: 'rice', quantity: 0, expected_version: 2 }]);
    expect(commandForIntent).toHaveBeenCalledWith('adjust_inventory', 'inventory-bulk', { items: [
      { id: 'rice', quantity: 0, unit: 'paquet', expected_version: 2 },
    ] });
  });

  test('nothing selected, or more than 100 lots, is refused before any write', async () => {
    await expect(adjust([])).rejects.toThrow('Sélectionne au moins un lot.');
    await expect(adjust(Array.from({ length: 101 }, () => ({ id: 'rice', quantity: 0 })))).rejects.toThrow('Réduis la sélection à 100 lots au plus.');
    expect(commandForIntent).not.toHaveBeenCalled();
  });

  test('a lot no longer in the stock is refused before any write', async () => {
    await expect(adjust([{ id: 'gone', quantity: 0 }])).rejects.toThrow('Un des lots n’est plus dans ton stock. Actualise et vérifie la sélection.');
    expect(executeStockCommand).not.toHaveBeenCalled();
  });

  test('a lost response is replayed with its own identity', async () => {
    mockPending = { command_id: 'old', command_type: 'adjust_inventory', payload_version: 1,
      payload: { items: [{ id: 'rice', quantity: 0, unit: 'paquet', expected_version: 3 }] } };
    await expect(adjust([{ id: 'rice', quantity: 0 }])).resolves.toMatchObject({ command_id: 'old' });
    expect(commandForIntent).not.toHaveBeenCalled();
  });

  test('another edit first settles the one waiting and says so, without running in its place', async () => {
    mockPending = { command_id: 'old', command_type: 'adjust_inventory', payload_version: 1,
      payload: { items: [{ id: 'oil', quantity: 0, unit: 'l', expected_version: 1 }] } };
    await expect(adjust([{ id: 'rice', location: 'Cave' }])).rejects.toThrow('Ta modification groupée précédente vient d’être confirmée. Vérifie la sélection et confirme de nouveau.');
    expect(executeStockCommand).toHaveBeenCalledTimes(1);
    expect(executeStockCommand).toHaveBeenCalledWith(expect.objectContaining({ command_id: 'old' }));
    expect(commandForIntent).not.toHaveBeenCalled();
  });

  // Review 2026-11-30: the snapshot from before was put back over the stock just read.
  test('after settling the edit waiting, the stock shown is the one read again, not the one before', async () => {
    mockPending = { command_id: 'old', command_type: 'adjust_inventory', payload_version: 1,
      payload: { items: [{ id: 'oil', quantity: 0, unit: 'l', expected_version: 1 }] } };
    jest.mocked(executeStockCommand).mockImplementationOnce(async command => {
      mockRows = LOTS.map(item => (item.id === 'oil' ? { ...item, quantity: 0, stock_version: 2 } : item));
      return { command_id: (command as { command_id: string }).command_id, status: 'confirmed', affected_tables: ['inventory'] } as never;
    });
    const { result } = renderHook(() => useInventory());
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(async () => { await result.current.adjustLots([{ id: 'rice', location: 'Cave' }]).catch(() => undefined); });
    expect(result.current.inventory.map(item => [item.id, item.quantity, item.location])).toEqual([
      ['rice', 2, 'Placard'], ['oil', 0, null], ['peas', 400, 'Congélateur'],
    ]);
  });

  test('a refusal puts every lot back as it was', async () => {
    jest.mocked(executeStockCommand).mockRejectedValueOnce(Object.assign(new Error('Le stock ou l’achat a changé.'), { code: 'CONFLICT', status: 409 }));
    const { result } = renderHook(() => useInventory());
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(async () => { await result.current.adjustLots([{ id: 'rice', quantity: 0 }, { id: 'peas', quantity: 0 }]).catch(() => undefined); });
    expect(result.current.inventory.map(item => item.quantity)).toEqual([2, 0.75, 400]);
  });
});
