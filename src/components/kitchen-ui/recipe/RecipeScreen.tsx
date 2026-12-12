import { useState, type ReactNode } from 'react';
import { AnimateNumber } from 'motion-plus/react';
import { ChefHat, ChevronDown, ChevronLeft, Clock, Heart, Minus, MoreHorizontal, Plus } from 'lucide-react';
import RecipeLibraryActions from '@/components/recipes/RecipeLibraryActions';
import RecipePendingChoice from '@/components/recipes/RecipePendingChoice';
import RecipeSourcePreview from '@/components/recipes/RecipeSourcePreview';
import NutritionEstimateView from '@/components/recipes/NutritionEstimateView';
import type { RecipeSourceLike } from '@/components/recipes/RecipeSourceCard';
import { useRecipeDetailController, type RecipeDetailController } from '@/hooks/useRecipeDetailController';
import { cn } from '@/lib/utils';
import { DishPhoto } from '../DishPhoto';
import { Pressable } from '../Pressable';
import { RecipeStockCard } from './RecipeStockCard';
import { RecipeIngredients, RecipeSteps } from './RecipeIngredients';
import { RecipeEquipmentSlot } from './RecipeEquipmentSlot';
import { DeleteRecipeSheet, RecipeMoreSheet } from './RecipeMoreSheet';
import { difficultyLabel, MEAL_LABELS } from './recipeLook';

const MAX_SERVINGS = 100;
const MORE_BUTTON_ID = 'recipe-more-button';
const glass = 'k-glass-dark grid size-11 place-items-center rounded-full text-white';

/**
 * Refonte phase 2 — la fiche recette dans la nouvelle interface (prototype validé) : la photo, une
 * feuille blanche avec le titre, les portions, ce que couvre ton stock, les ingrédients et les étapes,
 * puis une seule action principale, « Cuisiner », dans une barre de verre. Les actions rares (partager,
 * modifier, photo, supprimer) passent derrière « … ». Toutes les règles viennent du même contrôleur que
 * l'ancien écran : portions, lien avec le menu, vérification, cuisine et manquants.
 */
export default function RecipeScreen({ id }: { id?: string }) {
  const controller = useRecipeDetailController(id);
  const { recipe, unavailable, details, parsed } = controller;
  if (unavailable) {
    return (
      <Shell>
        <div className="space-y-4 px-5 pt-6">
          <h1 className="text-k28 !font-extrabold !tracking-[-0.03em] text-ink">Recette indisponible</h1>
          <p role="alert" className="text-k16 text-ink-2">{details.error?.message ?? 'La référence de cette recette est invalide.'}</p>
          <div className="flex flex-wrap gap-2">
            {parsed.success && (
              <Pressable onClick={() => void details.refetch()} className="h-12 rounded-full bg-canvas px-5 text-k16 font-semibold text-ink">Réessayer la recette</Pressable>
            )}
            <Pressable onClick={controller.goToRecipes} className="h-12 rounded-full bg-ink px-5 text-k16 font-semibold text-page">Retour aux recettes</Pressable>
          </div>
        </div>
      </Shell>
    );
  }
  if (!recipe) {
    return (
      <Shell>
        <div role="status">
          <span className="sr-only">Chargement de la recette…</span>
          <div className="h-[min(56vh,430px)] animate-pulse bg-canvas motion-reduce:animate-none" />
          <div className="relative -mt-9 space-y-3 rounded-t-[36px] bg-page px-5 pt-7">
            <div className="h-8 w-3/4 rounded-full bg-canvas" />
            <div className="h-5 w-1/2 rounded-full bg-canvas" />
          </div>
        </div>
      </Shell>
    );
  }
  return <RecipeContent controller={controller} />;
}

function Shell({ children }: { children: ReactNode }) {
  return <div className="mx-auto w-full max-w-[720px] font-kitchen text-ink">{children}</div>;
}

function RecipeContent({ controller }: { controller: RecipeDetailController }) {
  const c = controller;
  const recipe = c.recipe!;
  const [moreOpen, setMoreOpen] = useState(false);
  // Les portions pour lesquelles les manquants sont partis aux courses : la carte le confirme tant qu'elles
  // ne changent pas, même si la vérification se relit entre-temps.
  const [addedFor, setAddedFor] = useState<number | null>(null);
  const addMissing = () => {
    const at = c.servings ?? null;
    void c.handleAddMissing().then(ok => { if (ok) setAddedFor(at); });
  };
  const nutritionError = !c.savedNutrition && !!(c.details.error ?? c.evaluation.error);
  const equipment = (recipe as { required_equipment?: unknown }).required_equipment;
  const chips = [
    c.minutes == null ? 'Durée à vérifier' : `${c.minutes} min`,
    recipe.difficulty != null ? difficultyLabel(recipe.difficulty) : null,
    recipe.cuisine_category || null,
  ].filter((chip): chip is string => !!chip);

  return (
    <div className="mx-auto w-full max-w-[720px] font-kitchen text-ink" style={{ paddingBottom: 'calc(var(--content-bottom-pad, 0px) + 96px)' }}>
      <div className="relative h-[min(56vh,430px)] overflow-hidden md:mt-4 md:rounded-[36px]">
        <DishPhoto imageUrl={c.overrideImageUrl ?? recipe.image_url} priority fallbackSize={96} />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/35 to-transparent" aria-hidden="true" />
        <div className="absolute inset-x-4 top-4 flex items-center justify-between">
          <Pressable onClick={c.backToRecipes} aria-label="Retour aux recettes" className={glass}>
            <ChevronLeft className="size-6" strokeWidth={2.6} aria-hidden="true" />
          </Pressable>
          <div className="flex gap-2">
            <Pressable onClick={c.toggleFavorite} disabled={c.favoriteDisabled} aria-pressed={c.isFavorite}
              aria-label={c.isFavorite ? 'Retirer des favoris' : 'Mettre en favori'} className={cn(glass, 'disabled:opacity-60')}>
              <Heart className={cn('size-5', c.isFavorite && 'fill-current text-[#ff4d67]')} strokeWidth={2.4} aria-hidden="true" />
            </Pressable>
            <Pressable id={MORE_BUTTON_ID} onClick={() => setMoreOpen(true)} aria-label="Plus d’actions" aria-haspopup="dialog" className={glass}>
              <MoreHorizontal className="size-6" strokeWidth={2.6} aria-hidden="true" />
            </Pressable>
          </div>
        </div>
        {c.photoCaption && <p className="absolute bottom-12 right-4 rounded-full bg-black/40 px-2.5 py-1 text-k12 text-white">{c.photoCaption}</p>}
        {c.uploadingPhoto && <p role="status" className="k-glass-dark absolute bottom-12 left-4 rounded-full px-3 py-1.5 text-k13 font-semibold text-white">Envoi de la photo…</p>}
      </div>

      <article className="relative -mt-9 rounded-t-[36px] bg-page px-5 pt-7 md:mt-0 md:rounded-none md:px-1">
        <h1 className="text-k30 !font-extrabold leading-[1.08] !tracking-[-0.035em] text-ink">{recipe.name}</h1>
        {recipe.description && <p className="mt-2 line-clamp-3 text-k16 leading-relaxed text-ink-2">{recipe.description}</p>}
        <ul className="mt-4 flex flex-wrap gap-2" aria-label="En bref">
          {chips.map((chip, index) => (
            <li key={chip} className="flex h-9 items-center gap-1.5 rounded-full bg-canvas px-3.5 text-k14 font-semibold text-ink">
              {index === 0 && <Clock className="size-4 text-ink-3" aria-hidden="true" />}{chip}
            </li>
          ))}
        </ul>

        <ServingsStepper servings={c.servings} disabled={c.cooking} onChange={c.setChosenServings} />
        {!c.hasBaseServings && (
          <p role="note" className="mt-3 rounded-[20px] bg-amber/60 px-4 py-3 text-k14 text-amber-ink">
            Les portions de base ne sont pas renseignées. Les quantités et les commandes de stock restent à vérifier avant de lancer la cuisine.
          </p>
        )}

        <div className="mt-5 space-y-3 empty:hidden">
          <RecipePendingChoice />
          {c.reference && <RecipeLibraryActions recipe={c.reference} name={recipe.name} detail />}
        </div>
        <Notes controller={c} />

        <RecipeStockCard
          evaluation={c.evaluation.data} loading={c.evaluation.isLoading} refreshing={c.evaluation.isFetching || c.details.isFetching}
          error={c.details.error ?? c.evaluation.error ?? null} onRetry={c.details.error ? c.details.refetch : c.evaluation.refetch}
          validServings={c.evaluation.validServings} servings={c.servings}
          canAdd={c.canAddMissing && !!c.freshEvaluation} addCount={c.purchaseCount} adding={c.addingToCart}
          added={addedFor != null && addedFor === c.servings} onAdd={addMissing}
        />
        <RecipeEquipmentSlot equipment={Array.isArray(equipment) ? equipment.filter((item): item is string => typeof item === 'string') : null} />
        <RecipeIngredients ingredients={c.ingredients} scale={c.quantityScale} servings={c.servings} missing={c.freshEvaluation?.availability.missing} />
        <RecipeSteps instructions={c.instructions} />

        {/* Une erreur ouvre la section : son alerte doit se voir et s'entendre. */}
        <Disclosure key={nutritionError ? 'erreur' : 'ok'} defaultOpen={nutritionError} title="Valeurs nutritionnelles"><Nutrition controller={c} /></Disclosure>
        <Disclosure title="À propos de cette recette">
          {recipe.description && <p className="mb-3 text-k15 leading-relaxed text-ink-2">{recipe.description}</p>}
          <dl className="grid grid-cols-2 gap-3 text-k15 sm:grid-cols-4">
            {([['Préparation', recipe.prep_time], ['Cuisson', recipe.cook_time], ['Repos', recipe.rest_time]] as const).map(([label, value]) => (
              <div key={label}><dt className="text-ink-3">{label}</dt><dd className="font-semibold">{value == null ? 'Non renseigné' : `${value} min`}</dd></div>
            ))}
            <div><dt className="text-ink-3">Type de repas</dt><dd className="font-semibold">{MEAL_LABELS[recipe.meal_type ?? ''] ?? (recipe.meal_type || 'Non renseigné')}</dd></div>
          </dl>
          {!!recipe.tags?.length && (
            <ul className="mt-3 flex flex-wrap gap-2">{recipe.tags.map(tag => <li key={tag} className="rounded-full bg-canvas px-3 py-1 text-k13 font-semibold text-ink-2">{tag}</li>)}</ul>
          )}
        </Disclosure>
        <div className="mt-4"><RecipeSourcePreview recipe={recipe as RecipeSourceLike} /></div>
      </article>

      <CookBar controller={c} />
      <RecipeMoreSheet open={moreOpen} onOpenChange={setMoreOpen} name={recipe.name} sharing={c.sharing} onShare={() => void c.handleShare()}
        canEdit={c.canEdit} onEdit={c.onEdit} owns={c.ownsRecipe} uploadingPhoto={c.uploadingPhoto} onPhoto={file => void c.handlePhotoUpload(file)}
        onDelete={() => c.setShowDeleteDialog(true)} returnFocusId={MORE_BUTTON_ID} />
      <DeleteRecipeSheet open={c.showDeleteDialog} onOpenChange={c.setShowDeleteDialog} name={recipe.name} deleting={c.deleting}
        onConfirm={() => void c.handleDelete()} returnFocusId={MORE_BUTTON_ID} />
    </div>
  );
}

/** Le nombre de personnes, de 1 à 100, comme le champ de l'ancien écran ; les quantités suivent. */
function ServingsStepper({ servings, disabled, onChange }: { servings: number | undefined; disabled: boolean; onChange: (value: number) => void }) {
  const value = servings ?? 0;
  return (
    <div className="mt-5 flex items-center justify-between rounded-[22px] bg-canvas p-2 pl-4">
      <span id="recipe-servings-label" className="text-k16 font-semibold text-ink">Portions<span className="max-[359px]:sr-only"> à préparer</span></span>
      <div className="flex items-center gap-1" role="group" aria-labelledby="recipe-servings-label">
        <Pressable onClick={() => onChange(value - 1)} disabled={disabled || value <= 1} aria-label="Une portion de moins" scale={0.9}
          className="grid size-11 place-items-center rounded-full bg-elevated text-ink shadow-card disabled:opacity-40">
          <Minus className="size-5" strokeWidth={2.6} aria-hidden="true" />
        </Pressable>
        <span className="flex min-w-[4.5rem] items-baseline justify-center gap-1 text-k18 font-extrabold tabular-nums text-ink" aria-live="polite">
          {servings ? <><AnimateNumber>{servings}</AnimateNumber><span className="text-k14 font-semibold text-ink-3">pers.</span></> : <span className="text-k15 font-semibold text-ink-3">—</span>}
        </span>
        <Pressable onClick={() => onChange(value + 1)} disabled={disabled || value >= MAX_SERVINGS} aria-label="Une portion de plus" scale={0.9}
          className="grid size-11 place-items-center rounded-full bg-elevated text-ink shadow-card disabled:opacity-40">
          <Plus className="size-5" strokeWidth={2.6} aria-hidden="true" />
        </Pressable>
      </div>
    </div>
  );
}

/** Les messages de l'ancien écran, gardés mot pour mot : erreurs, action refusée, lien avec le menu. */
function Notes({ controller: c }: { controller: RecipeDetailController }) {
  const box = 'mt-4 space-y-2 rounded-[20px] px-4 py-3 text-k15';
  const retry = 'h-11 rounded-full bg-elevated px-4 text-k15 font-semibold text-ink shadow-card';
  return (
    <>
      {c.details.error && (
        <div role="alert" className={cn(box, 'bg-amber/60 text-amber-ink')}>
          <p>La recette déjà chargée reste consultable. Son actualisation a échoué : {c.details.error.message}</p>
          <Pressable onClick={() => void c.details.refetch()} className={retry}>Relire la recette</Pressable>
        </div>
      )}
      {c.actionError && <p role="alert" className={cn(box, 'bg-rose font-semibold text-rose-ink')}>{c.actionError}</p>}
      {c.mealId && c.plannedMeal.isError && (
        <div role="alert" className={cn(box, 'bg-amber/60 text-amber-ink')}>
          <p>Le repas du menu n’a pas pu être relu : la cuisine attend de savoir s’il faut le marquer cuisiné.</p>
          <Pressable onClick={() => void c.plannedMeal.refetch()} className={retry}>Relire le repas</Pressable>
        </div>
      )}
      {c.mealId && !c.mealUnread && (
        <p role="note" className={cn(box, 'bg-sky text-sky-ink')}>
          {c.mealLink
            ? 'Repas du menu : il sera marqué cuisiné quand tu confirmeras la fin de la cuisine.'
            : c.meal?.cooked && c.meal.recipe_id === c.routeId
              ? 'Ce repas du menu est déjà marqué cuisiné. Cuisiner à nouveau retirera le stock sans changer le menu.'
              : 'Ce repas n’est plus au menu avec cette recette : la cuisine ne changera pas le menu.'}
        </p>
      )}
    </>
  );
}

function Nutrition({ controller: c }: { controller: RecipeDetailController }) {
  const nutrition = c.savedNutrition ?? c.evaluation.data?.nutrition;
  const loading = !c.savedNutrition && (c.evaluation.isLoading || c.evaluation.isFetching || c.details.isFetching);
  const error = c.savedNutrition ? null : c.details.error ?? c.evaluation.error ?? null;
  if (!c.savedNutrition && !c.evaluation.validServings) return <p className="text-k15 text-ink-2">Choisis entre 1 et 100 portions pour afficher l’estimation.</p>;
  if (error) {
    return (
      <div role="alert" className="space-y-2 text-k15">
        <p>L’estimation nutritionnelle n’a pas pu être relue.</p>
        <Pressable onClick={() => void (c.details.error ? c.details.refetch() : c.evaluation.refetch())} className="h-11 rounded-full bg-canvas px-4 text-k15 font-semibold">
          Réessayer la nutrition
        </Pressable>
      </div>
    );
  }
  if (loading || !nutrition) return <p role="status" className="text-k15 text-ink-3">Chargement des valeurs nutritionnelles…</p>;
  return <div className="text-k15"><NutritionEstimateView nutrition={nutrition} /></div>;
}

function Disclosure({ title, defaultOpen = false, children }: { title: string; defaultOpen?: boolean; children: ReactNode }) {
  return (
    <details open={defaultOpen || undefined} className="group mt-6 border-t border-line pt-1">
      <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between text-k17 font-bold text-ink [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown className="size-5 text-ink-3 transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
      </summary>
      <div className="pb-3">{children}</div>
    </details>
  );
}

/** La seule action principale : « Cuisiner », au-dessus de la barre d'onglets. */
function CookBar({ controller: c }: { controller: RecipeDetailController }) {
  const hint = c.mealUnread ? 'Lecture du repas du menu…' : !c.canCook ? (c.hasBaseServings ? 'Choisis entre 1 et 100 portions' : 'Portions de base à renseigner') : null;
  return (
    <div className="fixed inset-x-4 z-40 mx-auto max-w-[560px]" style={{ bottom: 'calc(var(--mobile-nav-total-height, 0px) + max(14px, env(safe-area-inset-bottom)))' }}>
      <div className="k-glass flex items-center gap-3 rounded-[28px] p-2 pl-4 shadow-float">
        {/* Le nombre de personnes est déjà annoncé par le stepper : seule la raison d'attendre est lue ici. */}
        {hint
          ? <p role="status" className="min-w-0 flex-1 truncate text-k14 font-semibold text-ink-2">{hint}</p>
          : <p className="min-w-0 flex-1 truncate text-k14 font-semibold text-ink-2">{c.servings ? `Pour ${c.servings} pers.` : ''}</p>}
        <Pressable onClick={() => void c.handleCook()} disabled={c.cooking || !c.canCook}
          className="flex h-12 shrink-0 items-center gap-2 rounded-full bg-ink px-6 text-k16 font-bold text-page disabled:opacity-50">
          <ChefHat className="size-5" aria-hidden="true" />{c.cooking ? 'Ouverture…' : 'Cuisiner'}
        </Pressable>
      </div>
    </div>
  );
}
