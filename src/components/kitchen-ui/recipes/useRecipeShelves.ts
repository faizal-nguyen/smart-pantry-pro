import { recipeReferenceKey, type RecipeEvaluationInput } from '@smart/shared';
import { useCatalogRecipes } from '@/hooks/useCatalogRecipes';
import { useRecipeLifecycle } from '@/hooks/useRecipeLifecycle';
import { useRecipes, type Recipe } from '@/hooks/useRecipes';
import { selectRecipeShelves } from '@/lib/recipeRediscovery';

/** Ce qu'une carte d'étagère montre : une recette enregistrée ou du catalogue (correctif du 2026-12-06). */
type ShelfRecipe = Pick<Recipe, 'id' | 'source' | 'name' | 'image_url' | 'prep_time' | 'cook_time' | 'rest_time'>;

export interface ShelfItem {
  /** Ancre de retour à la liste : l'id de l'élément de la rangée. */
  anchor: string;
  reference: RecipeEvaluationInput['recipe'];
  /** Absente quand la recette gardée ne peut pas être relue : la carte l'ouvre quand même, pour la retirer. */
  recipe?: ShelfRecipe;
  detail: string;
}

const anchorOf = (shelf: string, reference: RecipeEvaluationInput['recipe']) => `${shelf}-${reference.source}-${reference.id}`;

/**
 * Les étagères de Recettes : « À cuisiner bientôt » (les envies gardées, les plus récentes d'abord) et
 * « À redécouvrir ». Mêmes lectures que les onglets « À cuisiner bientôt » et « Pour toi » de l'interface
 * actuelle (RecipeSoon, RecipeInspiration). L'écran attend `loading` avant de rendre la position.
 */
export function useRecipeShelves() {
  const recipes = useRecipes(), life = useRecipeLifecycle();
  const queued = life.data?.recipes.filter(state => state.queued_at).sort((a, b) => b.queued_at!.localeCompare(a.queued_at!)) ?? [];
  const rows = new Map<string, ShelfRecipe>(recipes.recipes.map(recipe => [recipeReferenceKey({ id: recipe.id, source: recipe.source ?? 'recipes' }), recipe]));
  // Une recette du catalogue gardée sans être enregistrée est lue dans le catalogue, avec son titre et sa photo.
  const catalog = useCatalogRecipes(queued.filter(state => state.recipe.source === 'recipes_catalog').map(state => state.recipe.id));
  for (const recipe of catalog.data ?? []) rows.set(recipeReferenceKey({ id: recipe.id, source: 'recipes_catalog' }), recipe);

  const soon: ShelfItem[] = queued.map(state => {
    const recipe = rows.get(recipeReferenceKey(state.recipe));
    return { anchor: anchorOf('recipes-soon', state.recipe), reference: state.recipe, recipe, detail: recipe ? 'Tu as envie de la cuisiner' : 'Touche pour l’ouvrir ou la retirer' };
  });
  const rediscover: ShelfItem[] = life.data ? selectRecipeShelves(recipes.recipes, life.data).rediscover.map(recipe => {
    const reference = { id: recipe.id, source: recipe.source ?? 'recipes' } as const, state = life.stateFor(reference);
    return {
      anchor: anchorOf('recipes-rediscover', reference), reference, recipe,
      detail: state?.last_cooked_at ? 'Une recette à retrouver' : state?.last_viewed_at ? 'Tu l’avais regardée' : 'Pas encore cuisinée',
    };
  }) : [];
  return {
    soon, rediscover,
    loading: life.isLoading || recipes.loading || catalog.isLoading,
    failed: life.isError || !!recipes.error,
    catalogFailed: catalog.isError,
    retry: () => { void life.refetch(); void recipes.fetchRecipes(); },
    retryCatalog: () => { void catalog.refetch(); },
  };
}

export type RecipeShelvesData = ReturnType<typeof useRecipeShelves>;
