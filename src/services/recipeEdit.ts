import { z } from 'zod';
import { normalizeRecipeInstructions } from '@smart/shared';
import { supabase } from '@/integrations/supabase/client';
import { invalidateUnifiedRecipeCache } from '@/lib/recipeSource';
import { dispatchAgentDbChanged } from '@/lib/agentEvents';

/**
 * Refonte, édition d'une recette : la lecture fraîche de ce qu'on modifie (sans le cache de la fiche, pour
 * connaître sa version exacte) et son enregistrement d'un seul tenant (update_recipe_with_ingredients,
 * migration 20261211120000) : la recette et ses ingrédients ensemble, ou rien.
 */

const timeSchema = z.number().int().min(0).max(10080).catch(0);

const RecipeRowSchema = z.object({
  id: z.string(),
  user_id: z.string(),
  name: z.string(),
  description: z.string().nullable().catch(null),
  instructions: z.unknown(),
  cuisine_category: z.string().nullable().catch(null),
  meal_type: z.string().nullable().catch(null),
  prep_time: timeSchema,
  cook_time: timeSchema,
  rest_time: timeSchema,
  servings: z.number().int().min(1).max(100).catch(4),
  difficulty: z.number().int().min(1).max(5).catch(3),
  updated_at: z.string(),
});

const IngredientRowSchema = z.object({
  id: z.string(),
  ingredient_name: z.string(),
  quantity: z.coerce.number().positive().nullable().catch(null),
  unit: z.string().nullable().catch(null),
  is_essential: z.boolean().nullable().transform(value => value !== false).catch(true),
  notes: z.string().nullable().catch(null),
});

export interface EditableIngredient {
  /** L'identifiant de la ligne lue ; absent pour un ingrédient ajouté. Il garde le lien au stock tant que le nom reste. */
  id?: string;
  name: string;
  quantity: number | null;
  unit: string | null;
  essential: boolean;
  notes: string | null;
}

export interface EditableRecipe {
  id: string;
  /** La version lue : l'enregistrement est refusé si la recette a changé depuis. */
  updatedAt: string;
  name: string;
  description: string;
  cuisineCategory: string;
  mealType: string;
  prepTime: number;
  cookTime: number;
  restTime: number;
  servings: number;
  difficulty: number;
  steps: string[];
  ingredients: EditableIngredient[];
}

export type RecipeEditErrorKind = 'missing' | 'changed' | 'invalid' | 'unavailable';

export class RecipeEditError extends Error {
  constructor(readonly kind: RecipeEditErrorKind, message: string) {
    super(message);
    this.name = 'RecipeEditError';
  }
}

export const EDIT_MESSAGES: Record<RecipeEditErrorKind, string> = {
  missing: 'Cette recette n’existe plus, ou elle n’est pas à toi.',
  changed: 'Cette recette a changé depuis que tu l’as ouverte. Rien n’a été enregistré cette fois.',
  invalid: 'Une valeur n’a pas été acceptée. Vérifie les champs, puis réessaie.',
  // Une coupure peut survenir après l'écriture : on ne promet pas que rien n'a changé.
  unavailable: 'L’enregistrement n’a pas pu être confirmé. Vérifie ta connexion, puis réessaie.',
};

/** La recette telle qu'elle est maintenant, avec ses ingrédients dans l'ordre enregistré ; seulement la tienne. */
export async function readEditableRecipe(owner: string, id: string, signal?: AbortSignal): Promise<EditableRecipe> {
  let recipeQuery = supabase.from('recipes').select('*').eq('id', id).eq('user_id', owner);
  let ingredientQuery = supabase.from('recipe_ingredients').select('*').eq('recipe_id', id)
    .order('order_index', { ascending: true, nullsFirst: false }).order('created_at');
  if (signal) { recipeQuery = recipeQuery.abortSignal(signal); ingredientQuery = ingredientQuery.abortSignal(signal); }
  const [recipeResult, ingredientResult] = await Promise.all([recipeQuery.maybeSingle(), ingredientQuery]);
  if (recipeResult.error || ingredientResult.error) throw new RecipeEditError('unavailable', 'La recette ne peut pas être lue. Réessaie.');
  if (!recipeResult.data) throw new RecipeEditError('missing', EDIT_MESSAGES.missing);
  const row = RecipeRowSchema.safeParse(recipeResult.data);
  if (!row.success) throw new RecipeEditError('unavailable', 'La recette ne peut pas être lue. Réessaie.');
  // Une ligne illisible n'est pas laissée de côté : l'enregistrement réécrit tous les ingrédients, elle serait perdue.
  const ingredients = z.array(IngredientRowSchema).safeParse(ingredientResult.data ?? []);
  if (!ingredients.success) throw new RecipeEditError('unavailable', 'La recette ne peut pas être lue. Réessaie.');
  const recipe = row.data;
  return {
    id: recipe.id,
    updatedAt: recipe.updated_at,
    name: recipe.name,
    description: recipe.description ?? '',
    cuisineCategory: recipe.cuisine_category ?? '',
    mealType: recipe.meal_type ?? '',
    prepTime: recipe.prep_time,
    cookTime: recipe.cook_time,
    restTime: recipe.rest_time,
    servings: recipe.servings,
    difficulty: recipe.difficulty,
    steps: normalizeRecipeInstructions(recipe.instructions),
    ingredients: ingredients.data.map(item => ({
      id: item.id, name: item.ingredient_name, quantity: item.quantity, unit: item.unit, essential: item.is_essential, notes: item.notes,
    })),
  };
}

export type RecipeEditDraft = Omit<EditableRecipe, 'id' | 'updatedAt'>;

/** Le code d'erreur levé par la fonction (RECIPE_CHANGED…), lu dans le message de PostgreSQL. */
function errorKind(message: string | undefined): RecipeEditErrorKind {
  if (!message) return 'unavailable';
  if (message.includes('RECIPE_CHANGED')) return 'changed';
  if (message.includes('RECIPE_NOT_FOUND')) return 'missing';
  if (/INVALID_(RECIPE|INGREDIENT|QUANTITY)/.test(message)) return 'invalid';
  return 'unavailable';
}

/** Enregistre tout d'un coup ; rend la nouvelle version. Une erreur laisse la recette telle qu'elle était. */
export async function saveEditedRecipe(id: string, expectedUpdatedAt: string, draft: RecipeEditDraft): Promise<string> {
  const { data, error } = await supabase.rpc('update_recipe_with_ingredients', {
    p_recipe_id: id,
    p_expected_updated_at: expectedUpdatedAt,
    p_recipe: {
      name: draft.name.trim(),
      description: draft.description.trim() || null,
      instructions: draft.steps.map(step => step.trim()).filter(Boolean).join('\n'),
      cuisine_category: draft.cuisineCategory.trim() || null,
      meal_type: draft.mealType || null,
      prep_time: draft.prepTime,
      cook_time: draft.cookTime,
      rest_time: draft.restTime,
      servings: draft.servings,
      difficulty: draft.difficulty,
    },
    p_ingredients: draft.ingredients.map(item => ({
      ...(item.id ? { id: item.id } : {}),
      ingredient_name: item.name.trim(),
      quantity: item.quantity,
      unit: item.unit?.trim() || null,
      is_essential: item.essential,
      notes: item.notes?.trim() || null,
    })),
  });
  if (error) {
    const kind = errorKind(error.message);
    throw new RecipeEditError(kind, EDIT_MESSAGES[kind]);
  }
  const updatedAt = (data as { updated_at?: unknown } | null)?.updated_at;
  invalidateUnifiedRecipeCache(id);
  dispatchAgentDbChanged(['recipes', 'recipe_ingredients']);
  return typeof updatedAt === 'string' ? updatedAt : expectedUpdatedAt;
}
