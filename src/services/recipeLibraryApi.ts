import { z } from 'zod';
import { RECIPE_LIBRARY_PAGE_SIZE, RecipeLibraryItemSchema, RecipeLibraryPageSchema, RecipeLibraryQuerySchema, type RecipeLibraryPage, type RecipeLibraryQueryInput } from '@smart/shared';
import { apiPost } from '@/lib/api';

/**
 * V11-03 E2: the server keeps its strict schema; the app reads the same fields but drops the ones it
 * does not know on the page, its cards, its cuisines and its hidden counts, so that a field of a later
 * step (E3 badges, sorts) does not break a screen left open. Nested objects such as a card's reference
 * stay strict: a change there is a change of contract, not an addition.
 */
const hiddenUnknown = RecipeLibraryPageSchema.shape.hidden_unknown.unwrap();
const LenientRecipeLibraryPageSchema = RecipeLibraryPageSchema.extend({
  items: z.array(RecipeLibraryItemSchema.strip()).max(RECIPE_LIBRARY_PAGE_SIZE),
  cuisines: z.array(RecipeLibraryPageSchema.shape.cuisines.element.strip()),
  hidden_unknown: hiddenUnknown.extend({ by_facet: hiddenUnknown.shape.by_facet.strip() }).strip().optional(),
}).strip();

/** V11-03 E1: one page of the library, read, filtered and ordered by the server under the account's RLS. */
export async function readRecipeLibrary(owner: string, query: RecipeLibraryQueryInput, signal?: AbortSignal): Promise<RecipeLibraryPage> {
  const result = await apiPost<unknown>('/v1/recommendations/library', RecipeLibraryQuerySchema.parse(query), { expectedUserId: owner, signal });
  return LenientRecipeLibraryPageSchema.parse(result);
}
