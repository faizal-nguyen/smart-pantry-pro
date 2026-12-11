/**
 * Refonte, édition d'une recette : l'état du formulaire et ses vérifications. Pur. Les bornes sont celles
 * de la fonction qui enregistre (update_recipe_with_ingredients) : ce que le formulaire accepte, la base
 * l'accepte aussi, et une erreur se dit à côté de son champ plutôt qu'après l'envoi.
 */
import type { EditableRecipe, RecipeEditDraft } from '@/services/recipeEdit';

export const MAX_MINUTES = 10080;
export const MAX_SERVINGS = 100;
export const MAX_INGREDIENTS = 100;
export const MAX_STEPS_LENGTH = 100000;
/** Les tailles des colonnes (ou de la fonction) : une valeur déjà en base peut les dépasser, `maxLength` ne la raccourcit pas. */
export const MAX_DESCRIPTION = 10000;
export const MAX_CUISINE = 100;
export const MAX_UNIT = 50;
export const MAX_NOTES = 2000;

/** Un ingrédient tel qu'on le tape : la quantité reste du texte (« 1,5 ») jusqu'à l'enregistrement. */
export interface IngredientForm {
  /** Clé de la ligne à l'écran, stable pendant l'édition ; l'identifiant enregistré est à part. */
  key: string;
  id?: string;
  name: string;
  quantity: string;
  unit: string;
  essential: boolean;
  notes: string;
}

export interface StepForm {
  key: string;
  text: string;
}

export interface RecipeForm {
  name: string;
  description: string;
  cuisineCategory: string;
  mealType: string;
  prepTime: string;
  cookTime: string;
  restTime: string;
  servings: number;
  difficulty: number;
  ingredients: IngredientForm[];
  steps: StepForm[];
}

let nextKey = 0;
/** Une clé de ligne neuve (les lignes ajoutées n'ont pas d'identifiant). */
export function rowKey(): string {
  nextKey += 1;
  return `ligne-${nextKey}`;
}

export function emptyIngredient(): IngredientForm {
  return { key: rowKey(), name: '', quantity: '', unit: '', essential: true, notes: '' };
}

export function emptyStep(): StepForm {
  return { key: rowKey(), text: '' };
}

/** « 1,5 » pour 1.5 : la quantité affichée comme on l'écrit. */
function quantityText(value: number | null): string {
  return value == null ? '' : String(value).replace('.', ',');
}

export function formFrom(recipe: EditableRecipe): RecipeForm {
  return {
    name: recipe.name,
    description: recipe.description,
    cuisineCategory: recipe.cuisineCategory,
    mealType: recipe.mealType,
    prepTime: String(recipe.prepTime),
    cookTime: String(recipe.cookTime),
    restTime: String(recipe.restTime),
    servings: recipe.servings,
    difficulty: recipe.difficulty,
    ingredients: recipe.ingredients.length > 0
      ? recipe.ingredients.map(item => ({
          key: rowKey(), id: item.id, name: item.name, quantity: quantityText(item.quantity), unit: item.unit ?? '',
          essential: item.essential, notes: item.notes ?? '',
        }))
      : [emptyIngredient()],
    steps: recipe.steps.length > 0 ? recipe.steps.map(text => ({ key: rowKey(), text })) : [emptyStep()],
  };
}

/** Ce qui compte pour savoir si quelque chose a changé : les clés d'écran n'en font pas partie. */
export function formSignature(form: RecipeForm): string {
  return JSON.stringify({
    ...form,
    ingredients: form.ingredients.map(({ key: _key, ...item }) => item),
    steps: form.steps.map(step => step.text),
  });
}

/** Le type de repas : les codes de la fiche, et la valeur actuelle si elle n'en est pas un (une ancienne saisie). */
export const MEAL_OPTIONS: readonly { value: string; label: string }[] = [
  { value: '', label: 'Non précisé' },
  { value: 'breakfast', label: 'Petit-déjeuner' },
  { value: 'lunch', label: 'Déjeuner' },
  { value: 'dinner', label: 'Dîner' },
  { value: 'starter', label: 'Entrée' },
  { value: 'dessert', label: 'Dessert' },
  { value: 'snack', label: 'Collation' },
];

export function mealOptions(current: string): readonly { value: string; label: string }[] {
  return current && !MEAL_OPTIONS.some(option => option.value === current)
    ? [...MEAL_OPTIONS, { value: current, label: current }]
    : MEAL_OPTIONS;
}

export const CUISINE_SUGGESTIONS = ['Française', 'Italienne', 'Méditerranéenne', 'Asiatique', 'Japonaise', 'Indienne', 'Mexicaine', 'Libanaise', 'Végétarienne'];
export const UNIT_SUGGESTIONS = ['g', 'kg', 'ml', 'cl', 'L', 'pièce', 'c. à soupe', 'c. à café', 'pincée', 'gousse', 'botte', 'tranche', 'boîte', 'sachet'];

/** La difficulté comme la fiche la dit (Facile ≤ 2, Moyen 3, Difficile ≥ 4) ; une valeur 1 ou 5 reste telle quelle. */
export const DIFFICULTY_OPTIONS: readonly { value: number; label: string }[] = [
  { value: 2, label: 'Facile' },
  { value: 3, label: 'Moyen' },
  { value: 4, label: 'Difficile' },
];

export function difficultyChoice(value: number): number {
  if (value <= 2) return 2;
  if (value === 3) return 3;
  return 4;
}

/** « 1,5 » → 1.5 ; vide → null ; autre chose → NaN. */
export function parseQuantity(text: string): number | null {
  const value = text.trim().replace(',', '.');
  if (!value) return null;
  return /^\d+(\.\d+)?$/.test(value) ? Number(value) : Number.NaN;
}

/** Des minutes entières, de 0 à une semaine ; vide vaut 0. */
export function parseMinutes(text: string): number {
  const value = text.trim();
  if (!value) return 0;
  return /^\d+$/.test(value) ? Number(value) : Number.NaN;
}

/** L'identifiant du champ fautif → son message. Chaque identifiant est celui d'un élément à l'écran, qui prend le focus. */
export type FormErrors = Record<string, string>;

export const fieldId = {
  name: 'recipe-name',
  description: 'recipe-description',
  /** Le message commun aux trois temps, sous leur rangée (trop étroite à 320 px pour un message chacun). */
  times: 'recipe-times',
  cuisine: 'recipe-cuisine',
  prepTime: 'recipe-prep',
  cookTime: 'recipe-cook',
  restTime: 'recipe-rest',
  addIngredient: 'add-ingredient',
  ingredientName: (key: string) => `ingredient-name-${key}`,
  ingredientQuantity: (key: string) => `ingredient-quantity-${key}`,
  ingredientUnit: (key: string) => `ingredient-unit-${key}`,
  ingredientNotes: (key: string) => `ingredient-notes-${key}`,
  step: (key: string) => `step-${key}`,
} as const;

/** Les erreurs dans l'ordre de l'écran ; vide quand tout peut partir. */
export function validate(form: RecipeForm): FormErrors {
  const errors: FormErrors = {};
  const name = form.name.trim();
  if (!name) errors[fieldId.name] = 'Donne un nom à la recette.';
  else if (name.length > 255) errors[fieldId.name] = 'Le nom est trop long (255 caractères au plus).';
  if (form.description.trim().length > MAX_DESCRIPTION) errors[fieldId.description] = 'La description est trop longue (10 000 caractères au plus).';
  for (const [id, text] of [[fieldId.prepTime, form.prepTime], [fieldId.cookTime, form.cookTime], [fieldId.restTime, form.restTime]] as const) {
    const minutes = parseMinutes(text);
    if (Number.isNaN(minutes) || minutes > MAX_MINUTES) errors[id] = 'En minutes, de 0 à 10 080 (une semaine).';
  }
  if (form.cuisineCategory.trim().length > MAX_CUISINE) errors[fieldId.cuisine] = 'Trop long (100 caractères au plus).';
  const filled = form.ingredients.filter(item => item.name.trim() || item.quantity.trim() || item.unit.trim() || item.notes.trim());
  // Le formulaire garde toujours au moins une ligne : sans ingrédient, l'erreur va au nom de la première.
  if (filled.length === 0 && form.ingredients[0]) errors[fieldId.ingredientName(form.ingredients[0].key)] = 'Ajoute au moins un ingrédient.';
  if (filled.length > MAX_INGREDIENTS) errors[fieldId.addIngredient] = `${MAX_INGREDIENTS} ingrédients au plus : retires-en avant d’enregistrer.`;
  for (const item of filled) {
    if (!item.name.trim()) errors[fieldId.ingredientName(item.key)] = 'Le nom de l’ingrédient manque.';
    else if (item.name.trim().length > 255) errors[fieldId.ingredientName(item.key)] = 'Ce nom est trop long.';
    const quantity = parseQuantity(item.quantity);
    if (quantity !== null && (Number.isNaN(quantity) || quantity <= 0 || quantity >= 1e8)) {
      errors[fieldId.ingredientQuantity(item.key)] = 'Un nombre plus grand que 0, par exemple 1,5 ; ou rien.';
    }
    if (item.unit.trim().length > MAX_UNIT) errors[fieldId.ingredientUnit(item.key)] = 'Unité trop longue (50 caractères au plus).';
    if (item.notes.trim().length > MAX_NOTES) errors[fieldId.ingredientNotes(item.key)] = 'Précision trop longue (2 000 caractères au plus).';
  }
  const stepsLength = form.steps.reduce((total, step) => total + step.text.trim().length + 1, 0);
  if (stepsLength > MAX_STEPS_LENGTH && form.steps[0]) errors[fieldId.step(form.steps[0].key)] = 'Les étapes sont trop longues : raccourcis-les.';
  return errors;
}

/** Ce qui part à l'enregistrement : les lignes vides sont laissées de côté. À n'appeler que sans erreur. */
export function draftFrom(form: RecipeForm): RecipeEditDraft {
  return {
    name: form.name.trim(),
    description: form.description.trim(),
    cuisineCategory: form.cuisineCategory.trim(),
    mealType: form.mealType,
    prepTime: parseMinutes(form.prepTime),
    cookTime: parseMinutes(form.cookTime),
    restTime: parseMinutes(form.restTime),
    servings: form.servings,
    difficulty: form.difficulty,
    // Une étape est une ligne (la fiche découpe les étapes aux retours à la ligne) : un retour tapé dedans devient une espace.
    steps: form.steps.map(step => step.text.replace(/\s*\n+\s*/g, ' ').trim()).filter(Boolean),
    ingredients: form.ingredients
      .filter(item => item.name.trim())
      .map(item => ({
        ...(item.id ? { id: item.id } : {}),
        name: item.name.trim(),
        quantity: parseQuantity(item.quantity),
        unit: item.unit.trim() || null,
        essential: item.essential,
        notes: item.notes.trim() || null,
      })),
  };
}
