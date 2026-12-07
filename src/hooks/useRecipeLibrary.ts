import { useCallback, useEffect, useState } from 'react';
import { infiniteQueryOptions, keepPreviousData, useInfiniteQuery, useQueryClient, type InfiniteData, type QueryClient } from '@tanstack/react-query';
import type { RecipeLibraryPage, RecipeLibraryQueryInput } from '@smart/shared';
import { ApiError } from '@/lib/apiError';
import { useAgentDbInvalidation, type AgentAffectedTable } from '@/lib/agentEvents';
import { readRecipeLibrary } from '@/services/recipeLibraryApi';
import { useAuthenticatedUser } from './useAuthenticatedUser';

export type RecipeLibraryFilters = Omit<RecipeLibraryQueryInput, 'cursor'>;
const LIBRARY_TABLES: readonly AgentAffectedTable[] = ['recipes', 'recipe_ingredients', 'user_recipes', 'recipes_catalog'];
/** Refusals that another try cannot change: the rollback switch, a stale cursor, a library too large. */
const FINAL_CODES = new Set(['LIBRARY_DISABLED', 'LIBRARY_CURSOR_STALE', 'LIBRARY_TOO_LARGE']);
/** Pause after a change in the filter sheet before its count is asked (PRP V11-03, section 8). */
export const RECIPE_LIBRARY_COUNT_DELAY_MS = 250;
export const recipeLibraryErrorCode = (error: unknown): string | undefined => (error instanceof ApiError ? error.code : undefined);
const defaultRetries = (value: unknown) => (typeof value === 'number' ? value : value === false ? 0 : 3);

/**
 * Reloads the library from its first page: later cursors would be stale. The first page stays
 * on screen meanwhile (V11-03 E1).
 */
export function refreshRecipeLibrary(client: QueryClient, owner: string) {
  const prefix = ['recipe-library', owner];
  client.setQueriesData<InfiniteData<RecipeLibraryPage, string | null>>({ queryKey: prefix },
    data => data && { pages: data.pages.slice(0, 1), pageParams: data.pageParams.slice(0, 1) });
  return client.invalidateQueries({ queryKey: prefix });
}

/**
 * One read of the library for an account and a set of filters: the list and the sheet's count share it.
 * Radix removes a closing sheet only after the list has moved to its key (once it has slid away, or a
 * render later without animation): a count still on its way is neither cancelled nor asked twice
 * (routine-library.v10.test).
 */
function recipeLibraryQuery(client: QueryClient, owner: string, filters: RecipeLibraryFilters) {
  return infiniteQueryOptions({
    queryKey: ['recipe-library', owner, filters],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) => readRecipeLibrary(owner, pageParam ? { ...filters, cursor: pageParam } : filters, signal),
    getNextPageParam: (page: RecipeLibraryPage) => page.next_cursor,
    staleTime: 30_000,
    retry: (count, error) => !FINAL_CODES.has(recipeLibraryErrorCode(error) ?? '') && count < defaultRetries(client.getDefaultOptions().queries?.retry),
  });
}

/** The library read by the server, page by page, for one account and one set of filters. */
export function useRecipeLibrary(filters: RecipeLibraryFilters) {
  const owner = useAuthenticatedUser().id, client = useQueryClient();
  // A new search keeps the previous list on screen until its answer arrives.
  const query = useInfiniteQuery({ ...recipeLibraryQuery(client, owner, filters), placeholderData: keepPreviousData });
  const refresh = useCallback(() => refreshRecipeLibrary(client, owner), [client, owner]);
  useAgentDbInvalidation(LIBRARY_TABLES, refresh);
  const stale = recipeLibraryErrorCode(query.error) === 'LIBRARY_CURSOR_STALE';
  useEffect(() => { if (stale) void refresh(); }, [stale, refresh]);
  return { ...query, disabled: recipeLibraryErrorCode(query.error) === 'LIBRARY_DISABLED', stale, refresh };
}

/**
 * The total the filter sheet's draft would show, read after a pause and only while the sheet is open.
 * It reads the list's own cache entry: once applied, the first page is already there. No second
 * reload listener: the list's one refreshes every entry of the account.
 */
export function useRecipeLibraryCount(filters: RecipeLibraryFilters, enabled: boolean): number | undefined {
  const owner = useAuthenticatedUser().id, client = useQueryClient();
  const key = JSON.stringify(filters);
  const [settled, setSettled] = useState({ key, filters });
  useEffect(() => {
    if (key === settled.key) return undefined;
    const timer = window.setTimeout(() => setSettled({ key, filters }), RECIPE_LIBRARY_COUNT_DELAY_MS);
    return () => window.clearTimeout(timer);
    // `filters` is read through its key: a new object with the same filters is the same draft.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, settled.key]);
  const waiting = key !== settled.key;
  // An entry already read is enough for a count: opening the sheet must not reload every page of the list.
  const query = useInfiniteQuery({ ...recipeLibraryQuery(client, owner, settled.filters), enabled: enabled && !waiting, refetchOnMount: false });
  return waiting || query.isError ? undefined : query.data?.pages[0]?.total;
}
