import { useQuery } from '@tanstack/react-query';
import { fetchUnifiedRecipe } from '@/lib/recipeSource';
import type { CookingSession } from '@/services/cookingSessions';

/**
 * La photo de la recette cuisinée : la session ne la garde pas. Lue une fois (cache de la fiche), jamais
 * relue pendant la cuisine ; sans réseau ou sans photo, l'assiette de secours garde la place.
 */
export function useCookingPhoto(owner: string, recipe: CookingSession['recipe']): string | null {
  const query = useQuery({
    queryKey: ['cooking-photo', owner, recipe.source, recipe.id],
    queryFn: () => fetchUnifiedRecipe(recipe.id, recipe.source, owner),
    staleTime: Infinity, retry: false, refetchOnWindowFocus: false,
  });
  return query.data?.image_url ?? null;
}
