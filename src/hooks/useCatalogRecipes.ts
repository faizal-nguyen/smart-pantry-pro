import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { mapCatalogRecipe, type CatalogRecipeRow, type UnifiedRecipe } from '@/lib/recipeSource';
import { useAuthenticatedUser } from './useAuthenticatedUser';

const CATALOG_RECIPES_STALE_MS = 60_000;

/**
 * Recipe fix 2026-12-06: the catalogue recipes put in « À cuisiner bientôt » without being saved.
 * One read for all of them; no read when there are none.
 */
export function useCatalogRecipes(ids: readonly string[]) {
  const owner = useAuthenticatedUser().id;
  const unique = [...new Set(ids)].sort();
  return useQuery<UnifiedRecipe[], Error>({
    queryKey: ['catalog-recipes', owner, unique],
    enabled: unique.length > 0,
    staleTime: CATALOG_RECIPES_STALE_MS,
    // Removing a recipe from the queue keeps the cards already read while the shorter list loads.
    // Another account, or a recipe added, waits for its own read (independent review, 2026-12-06).
    placeholderData: (previous, previousQuery) => {
      const [, previousOwner, previousIds] = previousQuery?.queryKey ?? [];
      return previousOwner === owner && Array.isArray(previousIds) && unique.every(id => previousIds.includes(id)) ? previous : undefined;
    },
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase.from('recipes_catalog').select('*').in('id', unique).abortSignal(signal);
      if (error) throw new Error('Les recettes du catalogue ne peuvent pas être lues.');
      return ((data ?? []) as CatalogRecipeRow[]).map(mapCatalogRecipe);
    },
  });
}
