// Retrait de l'ancienne interface (2026-12-12) : la lecture paginée de la bibliothèque n'était vérifiée qu'à
// travers l'ancienne bibliothèque (routine-library.v10) ; l'écran Recettes de la nouvelle simule le crochet.
import type { ReactNode } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { RecipeLibraryPage } from '@smart/shared';
import { ApiError } from '@/lib/apiError';
import { dispatchAgentDbChanged } from '@/lib/agentEvents';
import { readRecipeLibrary } from '@/services/recipeLibraryApi';
import { RECIPE_LIBRARY_COUNT_DELAY_MS, useRecipeLibrary, useRecipeLibraryCount, type RecipeLibraryFilters } from '../useRecipeLibrary';

const OWNER = '00000000-0000-4000-8000-000000000001';
jest.mock('../useAuthenticatedUser', () => ({ useAuthenticatedUser: () => ({ id: '00000000-0000-4000-8000-000000000001' }) }));
jest.mock('@/services/recipeLibraryApi', () => ({ readRecipeLibrary: jest.fn() }));
const read = jest.mocked(readRecipeLibrary);

const page = (total: number, next_cursor: string | null = null) => ({ items: [], total, next_cursor, cuisines: [], calculated_at: '2026-12-09T10:00:00Z' }) as unknown as RecipeLibraryPage;
const refused = (code: string) => new ApiError('refus', { status: 409, code });
const cursors = () => read.mock.calls.map(call => (call[1] as { cursor?: string }).cursor ?? null);

let client: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: 2, retryDelay: 0 } } });
  read.mockReset();
});
afterEach(() => { client.clear(); jest.useRealTimers(); });

test('la première page est lue pour le compte et les filtres, la suivante avec son curseur', async () => {
  read.mockResolvedValueOnce(page(40, 'c2')).mockResolvedValueOnce(page(40));
  const { result } = renderHook(() => useRecipeLibrary({ q: 'soupe' }), { wrapper });
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  expect(read).toHaveBeenCalledWith(OWNER, { q: 'soupe' }, expect.anything());
  await act(async () => { await result.current.fetchNextPage(); });
  expect(read).toHaveBeenLastCalledWith(OWNER, { q: 'soupe', cursor: 'c2' }, expect.anything());
  await waitFor(() => expect(result.current.data?.pages).toHaveLength(2));
});

test('la bibliothèque coupée côté serveur se dit, sans nouvel essai', async () => {
  read.mockRejectedValue(refused('LIBRARY_DISABLED'));
  const { result } = renderHook(() => useRecipeLibrary({}), { wrapper });
  await waitFor(() => expect(result.current.disabled).toBe(true));
  expect(read).toHaveBeenCalledTimes(1);
});

test('une autre erreur est réessayée selon le réglage du client', async () => {
  read.mockRejectedValue(new ApiError('réseau', { status: 0 }));
  const { result } = renderHook(() => useRecipeLibrary({}), { wrapper });
  await waitFor(() => expect(result.current.isError).toBe(true));
  expect(read).toHaveBeenCalledTimes(3);
  expect(result.current.disabled).toBe(false);
});

test('un curseur périmé relit depuis la première page au lieu de montrer une erreur', async () => {
  read.mockResolvedValueOnce(page(40, 'c2')).mockRejectedValueOnce(refused('LIBRARY_CURSOR_STALE')).mockResolvedValue(page(41, 'c2b'));
  const { result } = renderHook(() => useRecipeLibrary({}), { wrapper });
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  await act(async () => { await result.current.fetchNextPage(); });
  await waitFor(() => expect(result.current.data?.pages[0]?.total).toBe(41));
  expect(cursors()).toEqual([null, 'c2', null]);
  expect(result.current.data?.pages).toHaveLength(1);
});

test('un changement fait ailleurs relit la bibliothèque depuis sa première page, gardée à l’écran', async () => {
  read.mockResolvedValueOnce(page(40, 'c2')).mockResolvedValueOnce(page(40));
  const { result } = renderHook(() => useRecipeLibrary({}), { wrapper });
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  await act(async () => { await result.current.fetchNextPage(); });
  let answer!: (value: RecipeLibraryPage) => void;
  read.mockReturnValueOnce(new Promise(resolve => { answer = resolve; }));
  act(() => dispatchAgentDbChanged(['user_recipes']));
  await waitFor(() => expect(read).toHaveBeenCalledTimes(3));
  expect(result.current.data?.pages).toHaveLength(1);
  expect(result.current.data?.pages[0]?.total).toBe(40);
  await act(async () => answer(page(42)));
  await waitFor(() => expect(result.current.data?.pages[0]?.total).toBe(42));
  expect(cursors()).toEqual([null, 'c2', null]);
});

test('le compte de la feuille attend la pause, puis lit une seule fois', async () => {
  jest.useFakeTimers();
  read.mockResolvedValue(page(12));
  const { result, rerender } = renderHook(({ filters, open }) => useRecipeLibraryCount(filters, open), {
    wrapper, initialProps: { filters: {}, open: false } as { filters: RecipeLibraryFilters; open: boolean },
  });
  expect(result.current).toBeUndefined();
  expect(read).not.toHaveBeenCalled();
  rerender({ filters: { meal: 'main' }, open: true });
  rerender({ filters: { meal: 'main', diet: 'vegan' }, open: true });
  expect(read).not.toHaveBeenCalled();
  await act(async () => { jest.advanceTimersByTime(RECIPE_LIBRARY_COUNT_DELAY_MS); });
  await act(async () => { await Promise.resolve(); });
  expect(read).toHaveBeenCalledTimes(1);
  expect(read).toHaveBeenCalledWith(OWNER, { meal: 'main', diet: 'vegan' }, expect.anything());
  await waitFor(() => expect(result.current).toBe(12));
});

test('ouvrir la feuille sur une liste déjà lue ne la relit pas', async () => {
  read.mockResolvedValue(page(7));
  const list = renderHook(() => useRecipeLibrary({}), { wrapper });
  await waitFor(() => expect(list.result.current.isSuccess).toBe(true));
  const count = renderHook(() => useRecipeLibraryCount({}, true), { wrapper });
  await waitFor(() => expect(count.result.current).toBe(7));
  expect(read).toHaveBeenCalledTimes(1);
});

test('appliquer les filtres pendant que leur compte est en route ne les lit pas une seconde fois', async () => {
  let answer!: (value: RecipeLibraryPage) => void;
  read.mockReturnValueOnce(new Promise(resolve => { answer = resolve; }));
  const count = renderHook(() => useRecipeLibraryCount({ meal: 'main' }, true), { wrapper });
  await waitFor(() => expect(read).toHaveBeenCalledTimes(1));
  // La feuille se ferme : la liste passe à ces filtres alors que le compte n'a pas encore répondu.
  const list = renderHook(() => useRecipeLibrary({ meal: 'main' }), { wrapper });
  count.unmount();
  await act(async () => answer(page(9)));
  await waitFor(() => expect(list.result.current.data?.pages[0]?.total).toBe(9));
  expect(read).toHaveBeenCalledTimes(1);
});
