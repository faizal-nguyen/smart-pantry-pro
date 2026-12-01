import { useState, type ReactNode } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { dispatchAgentDbChanged } from '@/lib/agentEvents';
import { readSuggestionData, type SuggestionData } from '@/services/shoppingSuggestions';
import { readProductSetting, saveProductSetting } from '@/services/pantryProductSettings';
import { useShoppingSuggestions, type ShoppingSuggestionsInput } from '../useShoppingSuggestions';
import { useProductSetting } from '../useProductSetting';
import type { ShoppingItem } from '../useShoppingList';

const OWNER = '00000000-0000-4000-8000-000000000001';
const RICE = '10000000-0000-4000-8000-000000000001';
const MILK = '10000000-0000-4000-8000-000000000002';
const SALT = '10000000-0000-4000-8000-000000000003';
jest.mock('@/hooks/useAuthenticatedUser', () => ({ useAuthenticatedUser: () => ({ id: '00000000-0000-4000-8000-000000000001' }) }));
jest.mock('@/services/shoppingSuggestions', () => ({ readSuggestionData: jest.fn() }));
jest.mock('@/services/pantryProductSettings', () => ({ readProductSetting: jest.fn(), saveProductSetting: jest.fn(), SettingConflictError: class extends Error {} }));

const DATA: SuggestionData = {
  available: true,
  settings: [
    { product_id: RICE, product_name: 'Riz', unit_type: 'kg', is_staple: true, min_quantity: 1, min_unit: 'kg' },
    { product_id: SALT, product_name: 'Sel', unit_type: 'kg', is_staple: true, min_quantity: 1, min_unit: 'kg' },
  ],
  lots: [{ product_id: RICE, quantity: 0.25, unit: 'kg', unit_type: 'kg', expiry_date: null, date_kind: 'unknown', quantity_quality: 'measured', created_at: null }],
  storings: [
    { command_id: 'c1', shopping_id: 'l1', product_id: MILK, created_at: '2026-10-20T10:00:00Z', quantity: 1, unit: 'l', delta: 1, delta_unit: 'l' },
    { command_id: 'c2', shopping_id: 'l2', product_id: MILK, created_at: '2026-11-10T10:00:00Z', quantity: 2, unit: 'l', delta: 2, delta_unit: 'l' },
  ],
  undone: [],
  products: [{ id: MILK, name: 'Lait', unit_type: 'l' }],
};
const listed = (product: string, purchased = false) => ({ id: `row-${product}`, product_id: product, quantity: 1, unit: 'kg', is_purchased: purchased,
  priority: 1, created_at: '', updated_at: '', product: { id: product, name: product, category: null, unit_type: 'kg' } }) as ShoppingItem;
const input = (extra: Partial<ShoppingSuggestionsInput> = {}): ShoppingSuggestionsInput =>
  ({ shoppingList: [listed(SALT)], loading: false, error: null, pendingTransfer: false, isTransferring: false, ...extra });

function Wrapper({ children }: { children: ReactNode }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false } } }));
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
beforeEach(() => { jest.clearAllMocks(); jest.mocked(readSuggestionData).mockResolvedValue(DATA); });

test('restock and frequent purchases come from the data read and the list as it is: a product listed is not proposed', async () => {
  const { result } = renderHook(() => useShoppingSuggestions(input()), { wrapper: Wrapper });
  await waitFor(() => expect(result.current.status).toBe('ready'));
  expect(readSuggestionData).toHaveBeenCalledWith(OWNER, expect.any(Date));
  expect(result.current.restock).toEqual([expect.objectContaining({ productId: RICE, name: 'Riz', kind: 'deficit', quantity: 0.75, unit: 'kg', lastStoredAt: null })]);
  expect(result.current.frequent).toEqual([expect.objectContaining({ productId: MILK, name: 'Lait', count: 2, quantity: 2, unit: 'l', lastStoredAt: '2026-11-10T10:00:00Z' })]);
  expect([...result.current.candidates].sort()).toEqual([MILK, RICE].sort());
});

test('nothing is proposed while the list is read, refused, or waits for its purchases to be put away', async () => {
  for (const state of [{ loading: true }, { error: 'Impossible de charger les courses.' }, { pendingTransfer: true }, { isTransferring: true }]) {
    const { result, unmount } = renderHook(() => useShoppingSuggestions(input(state)), { wrapper: Wrapper });
    await waitFor(() => expect(readSuggestionData).toHaveBeenCalled());
    expect(result.current.status).toBe('waiting');
    expect(result.current.restock).toEqual([]);
    expect(result.current.frequent).toEqual([]);
    unmount();
  }
});

test('the stock changed (a storing, an undo, a correction elsewhere): read again; a list change is not waited for', async () => {
  const { result } = renderHook(() => useShoppingSuggestions(input()), { wrapper: Wrapper });
  await waitFor(() => expect(result.current.status).toBe('ready'));
  act(() => dispatchAgentDbChanged(['shopping_list']));
  expect(readSuggestionData).toHaveBeenCalledTimes(1);
  act(() => dispatchAgentDbChanged(['inventory']));
  await waitFor(() => expect(readSuggestionData).toHaveBeenCalledTimes(2));
});

test('a read refused: error, and read again on demand', async () => {
  jest.mocked(readSuggestionData).mockRejectedValueOnce(new Error('Les suggestions ne peuvent pas être lues pour le moment.'));
  const { result } = renderHook(() => useShoppingSuggestions(input()), { wrapper: Wrapper });
  await waitFor(() => expect(result.current.status).toBe('error'));
  await act(async () => { await result.current.refetch(); });
  await waitFor(() => expect(result.current.status).toBe('ready'));
});

test('a product setting saved reads the suggestions again', async () => {
  jest.mocked(readProductSetting).mockResolvedValue({ available: true, setting: null });
  jest.mocked(saveProductSetting).mockResolvedValue({ is_staple: true, min_quantity: null, min_unit: null, settings_version: 0 });
  const { result } = renderHook(() => ({ setting: useProductSetting(RICE), suggestions: useShoppingSuggestions(input()) }), { wrapper: Wrapper });
  await waitFor(() => expect(result.current.suggestions.status).toBe('ready'));
  await waitFor(() => expect(result.current.setting.isLoading).toBe(false));
  await act(async () => { await result.current.setting.save({ isStaple: true, minimum: null }); });
  await waitFor(() => expect(readSuggestionData).toHaveBeenCalledTimes(2));
});
