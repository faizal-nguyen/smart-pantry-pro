import { useCallback, useEffect } from 'react';
import { keepPreviousData, useInfiniteQuery, useQueryClient, type InfiniteData, type QueryClient } from '@tanstack/react-query';
import type { RecipeLibraryPage, RecipeLibraryQueryInput } from '@smart/shared';
import { ApiError } from '@/lib/apiError';
import { useAgentDbInvalidation, type AgentAffectedTable } from '@/lib/agentEvents';
import { readRecipeLibrary } from '@/services/recipeLibraryApi';
import { useAuthenticatedUser } from './useAuthenticatedUser';

export type RecipeLibraryFilters = Omit<RecipeLibraryQueryInput, 'cursor'>;
const LIBRARY_TABLES: readonly AgentAffectedTable[] = ['recipes', 'recipe_ingredients', 'user_recipes', 'recipes_catalog'];
/** Refusals that another try cannot change: the rollback switch, a stale cursor, a library too large. */
const FINAL_CODES = new Set(['LIBRARY_DISABLED', 'LIBRARY_CURSOR_STALE', 'LIBRARY_TOO_LARGE']);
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

/** The library read by the server, page by page, for one account and one set of filters. */
export function useRecipeLibrary(filters: RecipeLibraryFilters) {
  const owner = useAuthenticatedUser().id, client = useQueryClient();
  const query = useInfiniteQuery({
    queryKey: ['recipe-library', owner, filters],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) => readRecipeLibrary(owner, pageParam ? { ...filters, cursor: pageParam } : filters, signal),
    getNextPageParam: page => page.next_cursor,
    // A new search keeps the previous list on screen until its answer arrives.
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    retry: (count, error) => !FINAL_CODES.has(recipeLibraryErrorCode(error) ?? '') && count < defaultRetries(client.getDefaultOptions().queries?.retry),
  });
  const refresh = useCallback(() => refreshRecipeLibrary(client, owner), [client, owner]);
  useAgentDbInvalidation(LIBRARY_TABLES, refresh);
  const stale = recipeLibraryErrorCode(query.error) === 'LIBRARY_CURSOR_STALE';
  useEffect(() => { if (stale) void refresh(); }, [stale, refresh]);
  return { ...query, disabled: recipeLibraryErrorCode(query.error) === 'LIBRARY_DISABLED', stale, refresh };
}
