import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider, type InfiniteData } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import type { RecipeLibraryPage } from '@smart/shared';
import { apiGet, apiPost } from '@/lib/api';
import { useRecipeFavorites } from '../useRecipeFavorites';
import { useRecipeLifecycleData } from '../useRecipeLifecycle';

const OWNER = '00000000-0000-4000-8000-000000000001';
const RECIPE = '00000000-0000-4000-8000-000000000002';
jest.mock('../useAuthenticatedUser', () => ({ useAuthenticatedUser: () => ({ id: '00000000-0000-4000-8000-000000000001' }) }));
jest.mock('@/lib/api', () => ({ apiGet: jest.fn(), apiPost: jest.fn() }));
jest.mock('sonner', () => ({ toast: jest.fn() }));
jest.mock('@/integrations/supabase/client', () => {
  const owner = '00000000-0000-4000-8000-000000000001';
  const rows = { data: [{ recipe_id: '00000000-0000-4000-8000-000000000002' }], error: null };
  const favorites = { select: () => ({ eq: async () => ({ data: [], error: null }) }), insert: () => ({ select: async () => rows }) };
  return { supabase: { auth: { getSession: async () => ({ data: { session: { user: { id: owner } } } }) }, from: () => favorites } };
});

const page = (cursor: string | null): RecipeLibraryPage => ({ items: [], total: 0, next_cursor: cursor, cuisines: [], calculated_at: '2026-12-07T12:00:00.000Z' });
function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  return { client, wrapper };
}
beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  (apiGet as jest.Mock).mockResolvedValue({ recipes: [] });
});

test('the library and the recipe sheet read their state without the profile constraints; « Pour toi » keeps them', async () => {
  const { wrapper } = setup();
  const light = renderHook(() => useRecipeLifecycleData({ eligibility: false }), { wrapper });
  await waitFor(() => expect(light.result.current.isSuccess).toBe(true));
  expect(apiGet).toHaveBeenLastCalledWith('/v1/recommendations/library-state', { eligibility: false }, expect.objectContaining({ expectedUserId: OWNER }));
  const full = renderHook(() => useRecipeLifecycleData(), { wrapper });
  await waitFor(() => expect(full.result.current.isSuccess).toBe(true));
  // Another key: a light answer is never shown to « Pour toi » as if it had no compatible recipe.
  expect(apiGet).toHaveBeenCalledTimes(2);
  expect(apiGet).toHaveBeenLastCalledWith('/v1/recommendations/library-state', undefined, expect.objectContaining({ expectedUserId: OWNER }));
});

test('a confirmed choice refreshes the state read with and without constraints', async () => {
  const { wrapper } = setup();
  const light = renderHook(() => useRecipeLifecycleData({ eligibility: false }), { wrapper });
  const full = renderHook(() => useRecipeLifecycleData(), { wrapper });
  await waitFor(() => expect(light.result.current.isSuccess && full.result.current.isSuccess).toBe(true));
  Object.defineProperty(crypto, 'randomUUID', { configurable: true, value: () => RECIPE });
  (apiPost as jest.Mock).mockResolvedValue({ ids: [RECIPE] });
  await act(() => light.result.current.save({ id: RECIPE, source: 'recipes' }, 'queue'));
  expect(apiGet).toHaveBeenCalledTimes(4);
});

test('a favorite reloads the library from its first page: later cursors would be stale', async () => {
  const { client, wrapper } = setup();
  const key = ['recipe-library', OWNER, { origin: 'favorites' }];
  client.setQueryData<InfiniteData<RecipeLibraryPage, string | null>>(key, { pages: [page('next'), page(null)], pageParams: [null, 'next'] });
  const favorites = renderHook(() => useRecipeFavorites(), { wrapper });
  await waitFor(() => expect(favorites.result.current.isSuccess).toBe(true));
  await act(() => favorites.result.current.toggle({ id: RECIPE, source: 'recipes' }));
  expect(client.getQueryData<InfiniteData<RecipeLibraryPage, string | null>>(key)?.pageParams).toEqual([null]);
  expect(client.getQueryState(key)?.isInvalidated).toBe(true);
});
