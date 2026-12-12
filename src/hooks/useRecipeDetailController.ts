import { useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { canAddToShoppingList, nutritionFromRecipeSnapshot, recipeDurationMinutes, RecipeReferenceSchema, type RecipeEvaluationInput } from '@smart/shared';
import type { RecipeSourceLike } from '@/components/recipes/RecipeSourceCard';
import { recipeLibraryReturnUrl } from '@/hooks/useRecipeListReturn';
import { useRecipeExposure } from '@/hooks/useRecipeLifecycle';
import { useRecipeDetails } from '@/hooks/useRecipeDetails';
import { useRecipeEvaluation } from '@/hooks/useRecipeEvaluation';
import { useRecipes } from '@/hooks/useRecipes';
import { useRecipeFavorites } from '@/hooks/useRecipeFavorites';
import { useAuthenticatedUser } from '@/hooks/useAuthenticatedUser';
import { plannedMealId, usePlannedMeal } from '@/hooks/usePlannedMeal';
import { uploadRecipePhoto } from '@/lib/photoUpload';
import { startCookingSession } from '@/services/cookingSessions';
import { saveRecipePhoto } from '@/services/recipeDetails';
import { fireRecipeAssistantAction } from '@/lib/recipeActions';
import { recipeDetailPath } from '@/lib/recipeLinks';
import { dispatchAgentDbChanged } from '@/lib/agentEvents';
import { ApiError } from '@/lib/api';

/**
 * Refonte 2026-12-10 — la logique de la fiche recette, sortie de l'ancien écran (retiré le 2026-12-12) pour le nouveau :
 * lecture, portions, lien avec le menu, évaluation, favoris, partage, suppression, photo, cuisine et
 * manquants. Sortie telle quelle de `pages/RecipeDetail.tsx` ; seule différence, `addMissing` et
 * `uploadPhoto` disent s'ils ont réussi. Le composant qui l'appelle est remonté à chaque changement de
 * compte ou de recette (clé posée par la page) : tous les brouillons repartent de zéro.
 */
export function useRecipeDetailController(id: string | undefined) {
  const navigate = useNavigate();
  const location = useLocation();
  const backToRecipes = () => { if (recipeLibraryReturnUrl(location.state)) navigate(-1); else navigate('/kitchen/recipes'); };
  const [params] = useSearchParams();
  const user = useAuthenticatedUser();
  const parsed = RecipeReferenceSchema.safeParse({ id, source: params.get('source') ?? 'auto' });
  const details = useRecipeDetails(user.id, parsed.success ? parsed.data : undefined);
  const recipe = details.data?.recipe;
  const ingredients = details.data?.ingredients ?? [];
  const instructions = details.data?.instructions ?? [];
  const reference: RecipeEvaluationInput['recipe'] | undefined = recipe ? { id: recipe.id, source: recipe.source } : undefined;
  // V11-01 E1: opened from a planned meal, the cooking marks it as cooked, if it is still this
  // recipe's and not cooked yet. Until the meal is read, cooking waits: started unlinked, the
  // meal could later be counted a second time from its card.
  const mealId = plannedMealId(params.get('meal'));
  const plannedMeal = usePlannedMeal(user.id, mealId);
  const meal = plannedMeal.data;
  const linkable = !!meal && !meal.cooked && meal.recipe_id === id;
  // A meal read and no longer linkable is `null`: a session still linked to it drops the link.
  const mealLink = !mealId ? undefined : linkable ? { id: meal!.id, version: meal!.version } : null;
  // A cached meal being read again is not trusted: it may have been cooked or changed since.
  const mealUnread = !!mealId && (plannedMeal.isLoading || plannedMeal.isFetching || plannedMeal.isError);
  const [chosenServings, setChosenServings] = useState<number | undefined>(() => {
    const value = Number(params.get('servings'));
    return Number.isFinite(value) && value > 0 && value <= 100 ? value : undefined;
  });
  const servings = chosenServings ?? recipe?.servings ?? undefined;
  const revision = JSON.stringify([recipe?.updated_at, recipe?.inlineIngredients, ingredients, recipe?.servings]);
  const evaluation = useRecipeEvaluation(reference, servings, revision, recipe?.canonicalId);
  const freshEvaluation = !evaluation.isFetching && !details.isFetching && !evaluation.error && !details.error ? evaluation.data : undefined;
  const { deleteRecipe, fetchRecipes } = useRecipes();
  const favorites = useRecipeFavorites();
  const [favoriting, setFavoriting] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [cooking, setCooking] = useState(false);
  const [addingToCart, setAddingToCart] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [overrideImageUrl, setOverrideImageUrl] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  useRecipeExposure(user.id, reference ?? { id: id ?? '', source: 'recipes' }, 'viewed', !!reference);

  const showActionError = (error: unknown) => {
    const message = error instanceof Error ? error.message : 'Action non confirmée. Réessaie.';
    setActionError(message);
    toast.error('Action non confirmée', { description: message });
  };
  const ownsRecipe = !!recipe && recipe.source !== 'recipes_catalog' && recipe.user_id === user.id;
  // The existing editor only writes legacy recipes. Do not send a library ID to it.
  const canEdit = ownsRecipe && recipe?.source === 'recipes';
  const hasBaseServings = recipe?.servings != null && Number.isFinite(recipe.servings) && recipe.servings > 0;
  const canUseStock = hasBaseServings && evaluation.validServings;
  const canCook = canUseStock && !mealUnread;
  const purchaseCount = freshEvaluation?.availability.missing.filter(canAddToShoppingList).length ?? 0;
  const canAddMissing = canUseStock && purchaseCount > 0;
  const handlePhotoUpload = async (file: File): Promise<boolean> => {
    if (!reference || !ownsRecipe || uploadingPhoto) return false;
    setUploadingPhoto(true);
    try {
      // V11-06 S2: re-encoded on the device, into recipe-images (it went to product-images).
      const url = await uploadRecipePhoto(file);
      await saveRecipePhoto(user.id, reference, url);
      setOverrideImageUrl(url);
      dispatchAgentDbChanged([reference.source === 'user_recipes' ? 'user_recipes' : 'recipes']);
      await fetchRecipes();
      toast('Photo mise à jour', { description: 'La nouvelle image est enregistrée.' });
      return true;
    } catch (error) { showActionError(error); return false; }
    finally { setUploadingPhoto(false); }
  };
  const handleCook = async () => {
    if (!reference || !canCook || cooking) return;
    setCooking(true); setActionError(null);
    try {
      const session = await startCookingSession(user.id, reference, instructions, servings, mealLink);
      navigate('/kitchen/cooking/' + session.id);
    } catch (error) { showActionError(error); }
    finally { setCooking(false); }
  };
  const handleAddMissing = async (): Promise<boolean> => {
    if (!recipe || !reference || !canUseStock || addingToCart) return false;
    setAddingToCart(true); setActionError(null);
    try {
      const title = await fireRecipeAssistantAction({ ...reference, name: recipe.name, servings }, 'add_missing');
      toast(title);
      return true;
    } catch (error) { showActionError(error); return false; }
    finally { setAddingToCart(false); }
  };
  const handleShare = async () => {
    if (!recipe || !reference || sharing) return;
    setSharing(true); setActionError(null);
    const url = new URL(recipeDetailPath(reference, servings), window.location.origin).href;
    try {
      if (typeof navigator.share === 'function') await navigator.share({ title: recipe.name, url });
      else { await navigator.clipboard.writeText(url); toast('Lien de recette copié'); }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) showActionError(error);
    } finally { setSharing(false); }
  };
  const handleDelete = async () => {
    if (!recipe || !ownsRecipe || deleting) return;
    setDeleting(true);
    try {
      await deleteRecipe(recipe.id, recipe.source);
      setShowDeleteDialog(false);
      toast('Recette supprimée');
      navigate('/kitchen/recipes');
    } catch (error) { showActionError(error); }
    finally { setDeleting(false); }
  };
  const isFavorite = !!recipe && favorites.isFavorite(recipe.id);
  const favoriteDisabled = favoriting || favorites.isLoading || favorites.isError;
  const toggleFavorite = () => {
    if (favoriting || !reference) return;
    setFavoriting(true);
    void favorites.toggle(reference).catch(showActionError).finally(() => setFavoriting(false));
  };

  const inaccessible = details.error instanceof ApiError && [401, 403, 404].includes(details.error.status);
  const unavailable = !parsed.success || (!!details.error && (!recipe || inaccessible));
  const savedNutrition = recipe && !details.error && !details.isFetching ? nutritionFromRecipeSnapshot(recipe.nutrition_info, ingredients, recipe.servings) : null;
  const referencePhoto = recipe ? (recipe as RecipeSourceLike).source_metadata?.photo : undefined;
  const photoCaption = !recipe ? undefined
    : !overrideImageUrl && referencePhoto && recipe.image_url === referencePhoto.image_url ? `Photo de référence · ${referencePhoto.publisher}`
      : !overrideImageUrl && recipe.source === 'user_recipes' && recipe.image_origin === 'catalog' ? 'Photo du catalogue' : undefined;
  const minutes = recipe ? recipeDurationMinutes(recipe) : null;
  const quantityScale = recipe?.servings && servings ? servings / recipe.servings : null;
  const goToRecipes = () => navigate('/kitchen/recipes');
  // `from: 'recipe'` : l'éditeur revient ici en arrière (même adresse, mêmes portions) au lieu d'empiler la fiche.
  const onEdit = () => { if (recipe) navigate('/kitchen/recipes/' + recipe.id + '/edit?source=' + recipe.source, { state: { from: 'recipe' } }); };

  return {
    routeId: id, parsed, details, recipe, ingredients, instructions, reference,
    mealId, plannedMeal, meal, mealLink, mealUnread,
    servings, setChosenServings, evaluation, freshEvaluation,
    favorites, isFavorite, favoriteDisabled, toggleFavorite,
    sharing, cooking, addingToCart, deleting, showDeleteDialog, setShowDeleteDialog,
    overrideImageUrl, actionError, uploadingPhoto, ownsRecipe, canEdit, hasBaseServings, canUseStock, canCook, canAddMissing, purchaseCount,
    handlePhotoUpload, handleCook, handleAddMissing, handleShare, handleDelete, backToRecipes, goToRecipes, onEdit,
    unavailable, savedNutrition, photoCaption, minutes, quantityScale,
  };
}

export type RecipeDetailController = ReturnType<typeof useRecipeDetailController>;
