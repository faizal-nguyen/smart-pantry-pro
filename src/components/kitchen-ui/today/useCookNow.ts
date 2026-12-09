import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { usePlannedMeal } from '@/hooks/usePlannedMeal';
import { startCookingSession, type PlannedMeal } from '@/services/cookingSessions';
import type { RecipeSource } from '@/lib/recipeSource';
import { validServings as valid } from './todayLook';

export interface CookTarget {
  /** La recette telle qu'elle a été relue : son identifiant et sa source réels. */
  recipe: { id: string; source: RecipeSource };
  /** L'identifiant que le menu prévoit : le repas n'est lié que s'il prévoit encore cette recette. */
  plannedRecipeId: string;
  steps: string[];
  /** Les portions de la recette, sans lesquelles ses quantités ne se recalculent pas. */
  baseServings: number | null | undefined;
  servings: number | null | undefined;
  /** Le repas du menu que la cuisine comptera comme cuisiné ; null hors menu. */
  mealId: string | null;
}

export interface CookNow {
  canCook: boolean;
  /** Le repas du menu est en cours de lecture : « Cuisiner » attend. */
  waiting: boolean;
  /** Pas de cuisine possible d'ici : la recette est absente ou sans portions de base. */
  blocked: boolean;
  /** Le repas du menu n'a pas pu être relu : la cuisine attend de savoir s'il faut le marquer cuisiné. */
  mealError: boolean;
  rereadMeal: () => void;
  /** Le repas du menu ne sera pas marqué cuisiné : déjà cuisiné, ou plus au menu avec cette recette. */
  unlinkedNote: string | null;
  starting: boolean;
  start: () => Promise<void>;
}


/**
 * « Cuisiner » depuis l'accueil, avec les mêmes garde-fous que la page de la recette (V11-01 E1) : un
 * repas du menu n'est lié que relu, non cuisiné et prévoyant encore cette recette ; sans portions de
 * base, la cuisine attend la page de la recette.
 */
export function useCookNow(owner: string, target: CookTarget | null): CookNow {
  const navigate = useNavigate();
  const mealId = target?.mealId ?? null;
  const planned = usePlannedMeal(owner, mealId);
  const [starting, setStarting] = useState(false);
  const meal = planned.data;
  const linkable = !!meal && !meal.cooked && meal.recipe_id === target?.plannedRecipeId;
  const mealLink: PlannedMeal | null | undefined = !mealId ? undefined : linkable ? { id: meal!.id, version: meal!.version } : null;
  const unread = !!mealId && (planned.isLoading || planned.isFetching || planned.isError);
  const blocked = !target || !valid(target.baseServings) || !valid(target.servings);
  // Les mêmes notes que la page de la recette (V11-01 E1) : la cuisine ne changera pas le menu.
  const unlinkedNote = !mealId || unread || mealLink ? null
    : meal?.cooked && meal.recipe_id === target?.plannedRecipeId
      ? 'Ce repas du menu est déjà marqué cuisiné. Cuisiner à nouveau retirera le stock sans changer le menu.'
      : 'Ce repas n’est plus au menu avec cette recette : la cuisine ne changera pas le menu.';
  const canCook = !blocked && !unread;

  const start = async () => {
    if (!target || !canCook || starting) return;
    setStarting(true);
    try {
      const session = await startCookingSession(owner, target.recipe, target.steps, target.servings ?? undefined, mealLink);
      navigate(`/kitchen/cooking/${session.id}`);
    } catch (failure) {
      toast.error('La cuisine n’a pas pu commencer', { description: failure instanceof Error ? failure.message : 'Réessaie depuis la recette.' });
    } finally {
      setStarting(false);
    }
  };
  return { canCook, waiting: unread, blocked, starting, start, mealError: !!mealId && planned.isError, rereadMeal: () => { void planned.refetch(); }, unlinkedNote };
}
