import { RecipeLibraryPageSchema, RecipeLibraryQuerySchema, type RecipeLibraryPage, type RecipeLibraryQueryInput } from '@smart/shared';
import { apiPost } from '@/lib/api';

/** V11-03 E1: one page of the library, read, filtered and ordered by the server under the account's RLS. */
export async function readRecipeLibrary(owner: string, query: RecipeLibraryQueryInput, signal?: AbortSignal): Promise<RecipeLibraryPage> {
  const result = await apiPost<unknown>('/v1/recommendations/library', RecipeLibraryQuerySchema.parse(query), { expectedUserId: owner, signal });
  return RecipeLibraryPageSchema.parse(result);
}
