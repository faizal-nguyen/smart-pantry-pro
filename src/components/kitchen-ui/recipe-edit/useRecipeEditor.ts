import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { EDIT_MESSAGES, RecipeEditError, saveEditedRecipe, type EditableRecipe, type RecipeEditErrorKind } from '@/services/recipeEdit';
import {
  draftFrom, emptyIngredient, emptyStep, fieldId, formFrom, formSignature, validate,
  type IngredientForm, type RecipeForm, type StepForm,
} from './recipeEditModel';

/** La fiche de la recette, d'où l'on vient d'habitude. */
export function recipePath(id: string): string {
  return `/kitchen/recipes/${id}?source=recipes`;
}

/**
 * Revenir à la fiche : en arrière si l'on en vient (même adresse, mêmes portions, et l'historique ne garde
 * pas deux fois la fiche), sinon par son adresse, en remplaçant l'édition.
 */
export function useLeaveEditor(id: string | undefined): () => void {
  const navigate = useNavigate();
  const location = useLocation();
  const fromRecipe = (location.state as { from?: unknown } | null)?.from === 'recipe';
  return () => {
    if (fromRecipe) navigate(-1);
    else navigate(id ? recipePath(id) : '/kitchen/recipes', { replace: true });
  };
}

export interface SaveProblem {
  kind: RecipeEditErrorKind;
  message: string;
}

/**
 * L'état d'une édition : le formulaire, ce qui a changé, les erreurs à côté de leur champ, l'envoi. Le
 * composant qui l'appelle est remonté pour chaque version lue de la recette (clé : sa version) : repartir
 * de la dernière version efface le brouillon.
 */
export function useRecipeEditor(recipe: EditableRecipe, owner: string) {
  const client = useQueryClient();
  const goBack = useLeaveEditor(recipe.id);
  /** Le départ est décidé (abandon, enregistrement réussi) : la garde de navigation laisse passer. */
  const leaving = useRef(false);
  /** L'écran est encore là : une réponse arrivée après un départ (geste retour) ne fait pas repartir une seconde fois. */
  const mounted = useRef(true);
  useEffect(() => () => { mounted.current = false; }, []);
  const leave = () => { leaving.current = true; goBack(); };
  const [form, setForm] = useState<RecipeForm>(() => formFrom(recipe));
  const initial = useMemo(() => formSignature(formFrom(recipe)), [recipe]);
  const dirty = formSignature(form) !== initial;
  const [showErrors, setShowErrors] = useState(false);
  const errors = useMemo(() => (showErrors ? validate(form) : {}), [form, showErrors]);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<SaveProblem | null>(null);
  /** La ligne ajoutée à l'instant : son premier champ prend le focus une fois rendu. */
  const focusNext = useRef<string | null>(null);
  const [focusTick, setFocusTick] = useState(0);

  useEffect(() => {
    const id = focusNext.current;
    if (!id) return;
    focusNext.current = null;
    document.getElementById(id)?.focus();
  }, [focusTick]);

  // Fermer l'onglet ou recharger avec des changements non enregistrés : le navigateur demande d'abord.
  useEffect(() => {
    if (!dirty || saving) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty, saving]);

  const focusLater = (id: string) => { focusNext.current = id; setFocusTick(tick => tick + 1); };
  const update = (patch: Partial<RecipeForm>) => { setForm(current => ({ ...current, ...patch })); setProblem(null); };
  const updateIngredient = (key: string, patch: Partial<IngredientForm>) =>
    update({ ingredients: form.ingredients.map(item => (item.key === key ? { ...item, ...patch } : item)) });
  const updateStep = (key: string, text: string) =>
    update({ steps: form.steps.map(step => (step.key === key ? { ...step, text } : step)) });

  const addIngredient = () => {
    const item = emptyIngredient();
    update({ ingredients: [...form.ingredients, item] });
    focusLater(fieldId.ingredientName(item.key));
  };
  const addStep = () => {
    const step: StepForm = emptyStep();
    update({ steps: [...form.steps, step] });
    focusLater(fieldId.step(step.key));
  };
  /** Retirer une ligne : le focus va à la suivante, sinon à la précédente, sinon au bouton d'ajout. */
  const removeRow = <T extends { key: string }>(rows: T[], key: string, fieldOf: (row: T) => string, fallback: string) => {
    const index = rows.findIndex(row => row.key === key);
    const rest = rows.filter(row => row.key !== key);
    const neighbour = rest[index] ?? rest[index - 1];
    focusLater(neighbour ? fieldOf(neighbour) : fallback);
    return rest;
  };
  const removeIngredient = (key: string) =>
    update({ ingredients: removeRow(form.ingredients, key, row => fieldId.ingredientName(row.key), fieldId.addIngredient) });
  const removeStep = (key: string) => update({ steps: removeRow(form.steps, key, row => fieldId.step(row.key), 'add-step') });

  const save = async () => {
    if (saving) return;
    // Rien de changé : rien à réécrire (ni nouveaux identifiants d'ingrédients, ni valeurs nutritionnelles effacées).
    if (!dirty) { leave(); return; }
    const found = validate(form);
    const first = Object.keys(found)[0];
    if (first) {
      setShowErrors(true);
      setProblem(null);
      // Après le rendu : le champ reçoit le focus avec son erreur déjà dite (aria-invalid, message).
      focusLater(first);
      return;
    }
    setSaving(true);
    setProblem(null);
    try {
      await saveEditedRecipe(recipe.id, recipe.updatedAt, draftFrom(form));
      toast('Recette enregistrée.');
      // Déjà reparti (geste retour pendant l'envoi) : la fiche se rafraîchit d'elle-même, on ne repart pas une seconde fois.
      if (!mounted.current) return;
      // La fiche n'est pas montée pendant l'édition : sans cela, elle montrerait un instant l'ancienne version,
      // quelle que soit l'adresse qui l'a ouverte (source « recipes » ou « auto »).
      client.removeQueries({ predicate: query => query.queryKey[0] === 'recipe-detail' && query.queryKey[1] === owner && query.queryKey[3] === recipe.id });
      client.removeQueries({ queryKey: ['recipe-edit', owner, recipe.id] });
      void client.invalidateQueries({ queryKey: ['recipe-evaluation', owner] });
      leave();
    } catch (error) {
      if (!mounted.current) return;
      const kind: RecipeEditErrorKind = error instanceof RecipeEditError ? error.kind : 'unavailable';
      setProblem({ kind, message: error instanceof RecipeEditError ? error.message : EDIT_MESSAGES.unavailable });
      setSaving(false);
    }
  };

  const errorCount = Object.keys(errors).length;
  return {
    form, dirty, errors, errorCount, saving, problem, leaving,
    update, updateIngredient, updateStep, addIngredient, addStep, removeIngredient, removeStep, save, leave,
  };
}

export type RecipeEditor = ReturnType<typeof useRecipeEditor>;
