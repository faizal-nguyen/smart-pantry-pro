import { useQuery, useQueryClient } from '@tanstack/react-query';
import { SettingConflictError, readProductSetting, saveProductSetting, type ProductSetting, type SettingDraft } from '@/services/pantryProductSettings';
import { useAuthenticatedUser } from './useAuthenticatedUser';
import { shoppingSuggestionsKey } from './useShoppingSuggestions';
import { conservationSettingsKey } from './useConservationSettings';

/** V11-05 E3 — the account's setting for one product, saved on the version read; a conflict reads it again. */
export function useProductSetting(productId: string) {
  const user = useAuthenticatedUser(), client = useQueryClient();
  const key = ['pantry-product-setting', user.id, productId];
  const query = useQuery({ queryKey: key, queryFn: () => readProductSetting(user.id, productId) });
  const save = async (draft: SettingDraft): Promise<ProductSetting | null> => {
    if (!query.data || query.isError) throw new Error('Relis le réglage avant de le modifier.');
    try {
      const saved = await saveProductSetting(user.id, productId, draft, query.data.setting);
      client.setQueryData(key, { available: true, setting: saved });
      // V11-05 E7: the restock of « Mes courses » follows the settings.
      void client.invalidateQueries({ queryKey: shoppingSuggestionsKey(user.id) });
      // V11-05 E4: and the conservation markers of « Mon stock ».
      void client.invalidateQueries({ queryKey: conservationSettingsKey(user.id) });
      return saved;
    } catch (failure) {
      if (failure instanceof SettingConflictError) await client.invalidateQueries({ queryKey: key });
      throw failure;
    }
  };
  return {
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
    available: query.data?.available ?? true,
    setting: query.data?.setting ?? null,
    save,
  };
}
