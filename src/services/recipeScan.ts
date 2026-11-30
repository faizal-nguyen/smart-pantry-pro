/**
 * V11-06 S3 — the photo of a recipe page read by the API for its owner (POST /v1/recipes/scan,
 * multipart field `photo`). The recipe read comes back as a draft, checked before it fills the form;
 * nothing is saved until the user validates the form.
 */
import { RecipeScanResultSchema, type RecipeScanResult } from '@smart/shared';
import { ApiError, apiPostForm } from '@/lib/api';

export async function scanRecipePage(owner: string, photo: Blob, signal?: AbortSignal): Promise<RecipeScanResult> {
  const form = new FormData();
  form.append('photo', photo, 'page.jpg');
  const parsed = RecipeScanResultSchema.safeParse(await apiPostForm<unknown>('/v1/recipes/scan', form, { expectedUserId: owner, signal }));
  if (!parsed.success) {
    throw new ApiError('La recette lue ne peut pas être affichée. Réessaie dans un instant.', { status: 503, code: 'INVALID_RECIPE_SCAN' });
  }
  return parsed.data;
}
