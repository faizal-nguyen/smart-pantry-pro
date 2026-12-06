import { act, renderHook, waitFor } from '@testing-library/react';
import { useInventory } from '../useInventory';
import { commandForIntent, executeStockCommand, finishIntent } from '@/services/stockCommands';

// Stock fix 2026-12-06: a lot removed in one journaled command, and renamed with its correction.
let mockPending: unknown = null;
const lot = (id: string, name: string, quantity: number, unit: string, version: number) =>
  ({ id, product_id: `p-${id}`, quantity, unit, stock_version: version, expiry_date: null, location: 'Placard', product: { id: `p-${id}`, name, unit_type: unit, category: '' } });
const LOTS = [lot('rice', 'Riz', 2, 'paquet', 3), lot('oil', 'Huile d’olive', 0.75, 'l', 1)];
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

async function loaded() {
  const hook = renderHook(() => useInventory());
  await waitFor(() => expect(hook.result.current.loading).toBe(false));
  return hook;
}
async function run(hook: Awaited<ReturnType<typeof loaded>>, action: (inventory: ReturnType<typeof useInventory>) => Promise<unknown>) {
  let outcome: Promise<unknown> = Promise.resolve();
  await act(async () => { outcome = action(hook.result.current); await outcome.catch(() => undefined); });
  return outcome;
}

describe('removing a lot entered by mistake', () => {
  test('one remove_inventory on the version given, under its own intention, settled once confirmed', async () => {
    const hook = await loaded();
    await expect(run(hook, inventory => inventory.removeInventoryItem('rice', 2))).resolves.toMatchObject({ command_id: 'new' });
    expect(commandForIntent).toHaveBeenCalledWith('remove_inventory', 'inventory-remove:rice', { items: [{ id: 'rice', expected_version: 2 }] });
    expect(executeStockCommand).toHaveBeenCalledWith(expect.objectContaining({ command_type: 'remove_inventory' }));
    expect(finishIntent).toHaveBeenCalledWith('inventory-remove:rice');
  });

  test('a lost response is replayed with its own identity', async () => {
    mockPending = { command_id: 'old', command_type: 'remove_inventory', payload_version: 1, payload: { items: [{ id: 'rice', expected_version: 3 }] } };
    const hook = await loaded();
    await expect(run(hook, inventory => inventory.removeInventoryItem('rice'))).resolves.toMatchObject({ command_id: 'old' });
    expect(commandForIntent).not.toHaveBeenCalled();
  });

  test('a refusal puts the lot back on screen; a lot no longer in the stock is refused before any write', async () => {
    jest.mocked(executeStockCommand).mockRejectedValueOnce(Object.assign(new Error('Le stock a changé.'), { code: 'CONFLICT' }));
    const hook = await loaded();
    await expect(run(hook, inventory => inventory.removeInventoryItem('rice'))).rejects.toThrow('Le stock a changé.');
    expect(hook.result.current.inventory.map(row => row.id)).toEqual(['rice', 'oil']);
    await expect(run(hook, inventory => inventory.removeInventoryItem('gone'))).rejects.toThrow('Ce lot n’est plus dans ton stock. Actualise le stock.');
    expect(executeStockCommand).toHaveBeenCalledTimes(1);
  });

  test('a lost connection puts the lot back and keeps the request for the retry', async () => {
    jest.mocked(executeStockCommand).mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const hook = await loaded();
    await expect(run(hook, inventory => inventory.removeInventoryItem('rice', 3))).rejects.toThrow('Failed to fetch');
    expect(hook.result.current.inventory.map(row => row.id)).toEqual(['rice', 'oil']);
    // Settled only once confirmed: the retry replays this same request.
    expect(finishIntent).not.toHaveBeenCalled();
  });
});

describe('renaming a lot with its correction', () => {
  const payload = () => jest.mocked(commandForIntent).mock.calls[0][2] as { items: Array<Record<string, unknown>> };

  test('another name is sent trimmed; the same one, whatever its case or accents, is not', async () => {
    const hook = await loaded();
    await run(hook, inventory => inventory.updateInventoryItem('rice', { quantity: 2, product_name: '  Riz basmati ' }));
    expect(payload().items[0]).toMatchObject({ id: 'rice', quantity: 2, product_name: 'Riz basmati' });
    jest.clearAllMocks();
    await run(hook, inventory => inventory.updateInventoryItem('oil', { quantity: 0.5, product_name: 'HUILE D’OLIVE ' }));
    expect(payload().items[0]).not.toHaveProperty('product_name');
  });

  test('a rename whose response was lost is replayed even though the lot already shows its new name', async () => {
    mockRows = [lot('rice', 'Riz basmati', 2, 'paquet', 4)];
    mockPending = { command_id: 'old', command_type: 'adjust_inventory', payload_version: 1,
      payload: { items: [{ id: 'rice', quantity: 2, unit: 'paquet', expected_version: 3, product_name: 'Riz basmati' }] } };
    const hook = await loaded();
    await expect(run(hook, inventory => inventory.updateInventoryItem('rice', { quantity: 2, unit: 'paquet', product_name: 'Riz basmati' })))
      .resolves.toMatchObject({ command_id: 'old' });
    expect(commandForIntent).not.toHaveBeenCalled();
  });

  test('a correction waiting under another name is settled first, never replaced', async () => {
    mockPending = { command_id: 'old', command_type: 'adjust_inventory', payload_version: 1,
      payload: { items: [{ id: 'rice', quantity: 2, unit: 'paquet', expected_version: 3, product_name: 'Riz basmati' }] } };
    const hook = await loaded();
    await expect(run(hook, inventory => inventory.updateInventoryItem('rice', { quantity: 2, unit: 'paquet', product_name: 'Riz rond' })))
      .rejects.toThrow('Réessayez la correction précédente avant de modifier sa saisie.');
    // Without a name sent before, a new name now is another correction too.
    mockPending = { command_id: 'old', command_type: 'adjust_inventory', payload_version: 1,
      payload: { items: [{ id: 'rice', quantity: 2, unit: 'paquet', expected_version: 3 }] } };
    await expect(run(hook, inventory => inventory.updateInventoryItem('rice', { quantity: 2, unit: 'paquet', product_name: 'Riz rond' })))
      .rejects.toThrow('Réessayez la correction précédente avant de modifier sa saisie.');
    expect(executeStockCommand).not.toHaveBeenCalled();
  });
});
