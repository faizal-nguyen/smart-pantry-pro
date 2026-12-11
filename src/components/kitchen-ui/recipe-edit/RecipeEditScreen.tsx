import { useCallback, useContext, useEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import { Link, UNSAFE_DataRouterContext, useBlocker, useParams, type Blocker } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { MotionConfig } from 'motion/react';
import { ChevronDown } from 'lucide-react';
import { useAuthenticatedUser } from '@/hooks/useAuthenticatedUser';
import { readEditableRecipe, RecipeEditError, type EditableRecipe } from '@/services/recipeEdit';
import { ConfirmSheet } from '../ConfirmSheet';
import { LargeTitle } from '../LargeTitle';
import { Pressable } from '../Pressable';
import { FieldError, FormSection, Segmented, ServingsStepper, TextAreaField, TextField } from './RecipeEditParts';
import { inputClass, labelClass } from './recipeEditStyles';
import { IngredientsEditor, StepsEditor } from './RecipeEditLists';
import {
  CUISINE_SUGGESTIONS, DIFFICULTY_OPTIONS, difficultyChoice, fieldId, MAX_CUISINE, MAX_DESCRIPTION, mealOptions,
} from './recipeEditModel';
import { useLeaveEditor, useRecipeEditor } from './useRecipeEditor';

const barButton = 'min-h-11 cursor-pointer rounded-full px-3 text-k16 font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ink/40';

/** La barre du haut : « Annuler » à gauche, « Enregistrer » à droite, toujours à portée. */
function TopBar({ onCancel, cancelRef, onSave, saving }: {
  onCancel: () => void;
  cancelRef?: Ref<HTMLButtonElement>;
  onSave?: () => void;
  saving?: boolean;
}) {
  return (
    <div className="sticky top-0 z-30 bg-page/90 pt-[env(safe-area-inset-top)] backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[640px] items-center justify-between gap-3 px-2">
        {/* Pendant l'envoi, « Annuler » ne fait rien : l'enregistrement part quand même, on ne peut plus l'abandonner. */}
        <button ref={cancelRef} type="button" onClick={() => { if (!saving) onCancel(); }} aria-disabled={saving || undefined}
          className={`${barButton} text-ink-2 hover:text-ink aria-disabled:cursor-default aria-disabled:opacity-50`}>Annuler</button>
        {onSave && (
          <Pressable onClick={onSave} aria-disabled={saving || undefined} aria-busy={saving || undefined}
            className="min-h-11 rounded-full bg-ink px-5 text-k16 font-bold text-page aria-disabled:opacity-60">
            {saving ? 'Enregistrement…' : 'Enregistrer'}
          </Pressable>
        )}
      </div>
    </div>
  );
}

/** `/kitchen/recipes/:id/edit` dans la nouvelle interface : lire la recette telle qu'elle est, puis la modifier. */
export default function RecipeEditScreen() {
  const { id } = useParams<{ id: string }>();
  const user = useAuthenticatedUser();
  const query = useQuery({
    queryKey: ['recipe-edit', user.id, id],
    enabled: !!id,
    retry: false,
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    queryFn: ({ signal }) => readEditableRecipe(user.id, id ?? '', signal),
  });
  const leave = useLeaveEditor(id);
  /**
   * La version sur laquelle le formulaire est bâti. Elle ne change que par « Repartir de la dernière version » :
   * une relecture de fond (reconnexion, changement annoncé ailleurs) ne remplace pas le brouillon en silence.
   */
  const [base, setBase] = useState<EditableRecipe | null>(null);
  useEffect(() => { if (!base && query.data) setBase(query.data); }, [base, query.data]);
  // « Repartir de la dernière version » : le formulaire remonté place le focus sur son titre.
  const [reloaded, setReloaded] = useState(false);
  const reload = () => {
    setReloaded(true);
    void query.refetch().then(result => { if (result.data) setBase(result.data); });
  };

  let body: ReactNode;
  const shown = base ?? query.data;
  if (shown) {
    // Une nouvelle version retenue remonte le formulaire : le brouillon repart d'elle.
    return (
      <RecipeEditForm key={shown.updatedAt} recipe={shown} owner={user.id} onReload={reload} reloading={query.isFetching}
        reloadFailed={query.isRefetchError} focusTitle={reloaded} />
    );
  }
  if (query.isPending && !query.isError) {
    body = (
      <div role="status" className="px-4">
        <span className="sr-only">Chargement de la recette…</span>
        <div aria-hidden="true" className="space-y-4">
          {['h-14', 'h-24', 'h-14', 'h-40'].map((shape, index) => <div key={index} className={`${shape} animate-pulse rounded-2xl bg-canvas`} />)}
        </div>
      </div>
    );
  } else {
    const missing = query.error instanceof RecipeEditError && query.error.kind === 'missing';
    body = (
      <div role="alert" className="mx-4 rounded-[26px] bg-canvas p-5">
        <p className="text-k17 font-semibold text-ink">{missing ? 'Cette recette ne se modifie pas ici.' : 'Impossible de lire la recette pour le moment.'}</p>
        <p className="mt-1 text-k15 text-ink-2">
          {missing ? 'Elle n’existe plus, ou ce n’est pas une de tes recettes.' : 'Vérifie ta connexion, puis réessaie.'}
        </p>
        {missing
          ? <Link to="/kitchen/recipes" className="mt-4 inline-flex min-h-11 items-center rounded-full bg-elevated px-5 text-k15 font-semibold text-ink shadow-card ring-1 ring-line">Mes recettes</Link>
          : <button type="button" onClick={() => { void query.refetch(); }} className="mt-4 min-h-11 cursor-pointer rounded-full bg-elevated px-5 text-k15 font-semibold text-ink shadow-card ring-1 ring-line">Réessayer</button>}
      </div>
    );
  }
  return (
    <div className="min-h-dvh bg-page pb-12 font-kitchen text-ink">
      <TopBar onCancel={leave} />
      <div className="mx-auto max-w-[640px]">
        <LargeTitle title="Modifier la recette" />
        {body}
      </div>
    </div>
  );
}

interface RecipeEditFormProps {
  recipe: EditableRecipe;
  owner: string;
  onReload: () => void;
  reloading: boolean;
  /** La dernière version n'a pas pu être lue : le brouillon reste, et l'on peut réessayer. */
  reloadFailed: boolean;
  focusTitle: boolean;
}

/**
 * Le geste retour ou le bouton du navigateur, avec des changements : la même confirmation qu'« Annuler ».
 * `useBlocker` n'existe que sous un routeur de données (celui de l'application) ; un MemoryRouter (bancs) s'en passe.
 */
function BackGuard({ shouldBlock, onBlocked }: { shouldBlock: () => boolean; onBlocked: (blocker: Blocker) => void }) {
  const blocker = useBlocker(() => shouldBlock());
  useEffect(() => { if (blocker.state === 'blocked') onBlocked(blocker); }, [blocker, onBlocked]);
  return null;
}

function RecipeEditForm({ recipe, owner, onReload, reloading, reloadFailed, focusTitle }: RecipeEditFormProps) {
  const editor = useRecipeEditor(recipe, owner);
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (focusTitle) titleRef.current?.focus(); }, [focusTitle]);
  const { form, errors } = editor;
  const inDataRouter = useContext(UNSAFE_DataRouterContext) !== null;
  const [askLeave, setAskLeave] = useState(false);
  const [blocked, setBlocked] = useState<Blocker | null>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const cancel = () => { if (editor.dirty) setAskLeave(true); else editor.leave(); };
  const focusCancel = useCallback(() => cancelRef.current, []);
  const closeConfirm = (open: boolean) => {
    if (open) return;
    if (blocked?.state === 'blocked') blocked.reset?.();
    setBlocked(null);
    setAskLeave(false);
  };
  const abandon = () => {
    const pending = blocked;
    setAskLeave(false);
    setBlocked(null);
    if (pending?.state === 'blocked') { editor.leaving.current = true; pending.proceed?.(); }
    else editor.leave();
  };
  const meals = mealOptions(form.mealType);
  const timeError = errors[fieldId.prepTime] ?? errors[fieldId.cookTime] ?? errors[fieldId.restTime];

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-dvh bg-page pb-16 font-kitchen text-ink">
        {inDataRouter && <BackGuard shouldBlock={() => editor.dirty && !editor.leaving.current} onBlocked={setBlocked} />}
        <TopBar onCancel={cancel} cancelRef={cancelRef} onSave={() => { void editor.save(); }} saving={editor.saving} />
        <form noValidate onSubmit={event => { event.preventDefault(); void editor.save(); }} className="mx-auto max-w-[640px]">
          <LargeTitle title="Modifier la recette" kicker={recipe.name} titleRef={titleRef} />

          {editor.problem && (
            <div role="alert" className="mx-4 rounded-[22px] bg-rose px-4 py-3 text-k15 font-medium text-rose-ink">
              <p>{editor.problem.message}</p>
              {editor.problem.kind === 'changed' && reloadFailed && !reloading && (
                <p className="mt-1">La dernière version n’a pas pu être lue. Vérifie ta connexion, puis réessaie.</p>
              )}
              {editor.problem.kind === 'changed' && (
                <button type="button" onClick={onReload} disabled={reloading}
                  className="mt-2 min-h-11 cursor-pointer rounded-full bg-elevated px-4 text-k15 font-semibold text-ink outline-none focus-visible:ring-2 focus-visible:ring-ink disabled:opacity-60">
                  Repartir de la dernière version
                </button>
              )}
            </div>
          )}
          {editor.errorCount > 0 && !editor.problem && (
            <p role="alert" className="mx-4 rounded-[22px] bg-rose px-4 py-3 text-k15 font-medium text-rose-ink">
              {editor.errorCount > 1 ? `${editor.errorCount} champs à corriger avant d’enregistrer.` : 'Un champ à corriger avant d’enregistrer.'}
            </p>
          )}

          <FormSection id="edit-recipe" title="La recette">
            <TextField id={fieldId.name} label="Nom" value={form.name} onChange={name => editor.update({ name })}
              error={errors[fieldId.name]} autoComplete="off" maxLength={255} />
            <TextAreaField id={fieldId.description} label="Description" value={form.description}
              onChange={description => editor.update({ description })} error={errors[fieldId.description]} maxLength={MAX_DESCRIPTION} />
          </FormSection>

          <FormSection id="edit-times" title="Temps" hint="En minutes.">
            <div className="grid grid-cols-3 gap-2">
              <TextField id={fieldId.prepTime} label="Préparation" value={form.prepTime} onChange={prepTime => editor.update({ prepTime })}
                error={errors[fieldId.prepTime]} errorFor={fieldId.times} inputMode="numeric" autoComplete="off" />
              <TextField id={fieldId.cookTime} label="Cuisson" value={form.cookTime} onChange={cookTime => editor.update({ cookTime })}
                error={errors[fieldId.cookTime]} errorFor={fieldId.times} inputMode="numeric" autoComplete="off" />
              <TextField id={fieldId.restTime} label="Repos" value={form.restTime} onChange={restTime => editor.update({ restTime })}
                error={errors[fieldId.restTime]} errorFor={fieldId.times} inputMode="numeric" autoComplete="off" />
            </div>
            {/* Un seul message sous la rangée : trois colonnes de 90 px ne tiennent pas un message chacune. */}
            <FieldError id={fieldId.times} message={timeError} />
          </FormSection>

          <FormSection id="edit-servings" title="Portions et difficulté">
            <ServingsStepper value={form.servings} onChange={servings => editor.update({ servings })} />
            <Segmented label="Difficulté" options={DIFFICULTY_OPTIONS} value={difficultyChoice(form.difficulty)}
              onChange={choice => { if (choice !== difficultyChoice(form.difficulty)) editor.update({ difficulty: choice }); }} />
          </FormSection>

          <FormSection id="edit-meal" title="Repas">
            <div>
              <label htmlFor="recipe-meal" className={labelClass}>Type de repas</label>
              <div className="relative mt-1.5">
                <select id="recipe-meal" value={form.mealType} onChange={event => editor.update({ mealType: event.target.value })}
                  className={`${inputClass} h-14 cursor-pointer appearance-none pr-12`}>
                  {meals.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
                </select>
                <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-4 top-1/2 size-5 -translate-y-1/2 text-ink-3" />
              </div>
            </div>
            <TextField id={fieldId.cuisine} label="Cuisine" value={form.cuisineCategory} onChange={cuisineCategory => editor.update({ cuisineCategory })}
              error={errors[fieldId.cuisine]} list="cuisine-suggestions" autoComplete="off" maxLength={MAX_CUISINE} placeholder="Française, italienne…" />
            <datalist id="cuisine-suggestions">{CUISINE_SUGGESTIONS.map(value => <option key={value} value={value} />)}</datalist>
          </FormSection>

          <IngredientsEditor ingredients={form.ingredients} errors={errors} onChange={editor.updateIngredient}
            onAdd={editor.addIngredient} onRemove={editor.removeIngredient} />
          <StepsEditor steps={form.steps} errors={errors} onChange={editor.updateStep} onAdd={editor.addStep} onRemove={editor.removeStep} />

          <p className="mt-8 px-5 text-k13 leading-snug text-ink-3">
            La photo se change depuis la fiche de la recette, avec « … ». Un ingrédient renommé est relié de nouveau à ton stock par son nom.
          </p>
        </form>
        <ConfirmSheet
          open={askLeave || blocked !== null}
          onOpenChange={closeConfirm}
          title="Abandonner les modifications ?"
          text="Ce que tu as changé dans cette recette ne sera pas enregistré."
          confirmLabel="Abandonner"
          cancelLabel="Continuer à modifier"
          danger
          error={null}
          onConfirm={abandon}
          focusOnClose={focusCancel}
        />
      </div>
    </MotionConfig>
  );
}
