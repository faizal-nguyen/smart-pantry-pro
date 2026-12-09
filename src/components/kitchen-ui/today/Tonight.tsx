import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { useRecipeDetails } from '@/hooks/useRecipeDetails';
import { useRecipeEvaluation } from '@/hooks/useRecipeEvaluation';
import type { MenuMealType } from '@/hooks/useWeeklyMenu';
import { fireRecipeAssistantAction, recipeActionToastTitle } from '@/lib/recipeActions';
import { recipeDetailPath } from '@/lib/recipeLinks';
import type { RecipeSource } from '@/lib/recipeSource';
import type { TonightMeal } from '@/lib/tonightMeal';
import type { RecommendedRecipeView } from '@/services/recommendationsApi';
import { Emoji } from '../Emoji';
import { Pressable } from '../Pressable';
import { MissingCard } from './MissingCard';
import { TonightHero } from './TonightHero';
import { heroActionClass, MEAL_MOMENT, minutesLabel, nameKey, servingsLabel, stockCoverage, validServings, type StockCoverage } from './todayLook';
import { useCookNow, type CookNow } from './useCookNow';

interface Shared {
  /** Le bouton du réglage du repas, posé sur la photo. */
  badge: ReactNode;
  owner: string;
  mealType: MenuMealType;
  /** Les noms (clés) des articles à acheter de la liste de courses. */
  listKeys: ReadonlySet<string>;
  onShoppingChanged: () => void;
  onOtherIdeas: () => void;
}

const MEAL_PLANNING = '/kitchen/meal-planning';
/** Les seuls titres où tout ce qui manque est sur la liste (`fireRecipeAssistantAction`). */
const ALL_ON_LIST = new Set([recipeActionToastTitle('add_missing'), 'Déjà sur ta liste de courses']);

/** Ajoute aux courses ce qui manque à une recette, par la même commande que sa page (« add_missing »). */
function addMissing(recipe: { id: string; source: RecipeSource; name: string; servings?: number | null }, onShoppingChanged: () => void) {
  return async (): Promise<boolean> => {
    try {
      const title = await fireRecipeAssistantAction(recipe, 'add_missing');
      toast(title);
      onShoppingChanged();
      // « Rien à ajouter… » ou « … · à ajouter à la main : X » : la carte ne se dit pas prête.
      return ALL_ON_LIST.has(title);
    } catch (failure) {
      toast.error('Ajout non confirmé', { description: failure instanceof Error ? failure.message : 'Réessaie.' });
      return false;
    }
  };
}

/** « Cuisiner » quand la cuisine peut commencer d'ici, sinon le lien vers la recette. */
function CookAction({ cook, href }: { cook: CookNow; href: string | null }) {
  if (cook.blocked) return href ? <Link to={href} className={heroActionClass}>Voir la recette</Link> : null;
  if (cook.mealError) return <Pressable onClick={cook.rereadMeal} className={heroActionClass}>Relire le repas</Pressable>;
  return (
    <Pressable onClick={() => void cook.start()} disabled={!cook.canCook || cook.starting} aria-busy={cook.starting} className={heroActionClass}>
      <Emoji name="fire" size={22} />
      {cook.starting ? 'Ouverture…' : 'Cuisiner'}
    </Pressable>
  );
}

function Missing({ coverage, mealType, listKeys, onAdd }: { coverage: StockCoverage | null; mealType: MenuMealType; listKeys: ReadonlySet<string>; onAdd: () => Promise<boolean> }) {
  if (!coverage?.toBuy.length) return null;
  const onList = coverage.toBuy.every(item => listKeys.has(nameKey(item.ingredient_name)));
  return <MissingCard toBuy={coverage.toBuy} moment={MEAL_MOMENT[mealType]} onList={onList} onAdd={onAdd} />;
}

/** Le repas prévu dans les menus pour ce moment : relu par le même lecteur que la page de la recette. */
export function PlannedTonight({ planned, badge, owner, mealType, listKeys, onShoppingChanged, onOtherIdeas }: Shared & { planned: TonightMeal }) {
  const { entry, reference, mealId, origin } = planned;
  const details = useRecipeDetails(owner, reference ?? undefined);
  const notFound = details.isError && (details.error as { code?: string } | null)?.code === 'RECIPE_NOT_FOUND';
  const recipe = reference && !notFound ? details.data?.recipe : undefined;
  const href = reference ? recipeDetailPath(reference, entry.servings, mealId) : null;
  const checking = !!reference && !recipe && !details.isError;
  const offline = checking && details.fetchStatus === 'paused';
  const cooked = !!entry.cooked_command_id, leftover = !!entry.leftover_of;
  const evaluated = recipe && !leftover && !cooked ? { id: recipe.id, source: recipe.source } : undefined;
  const revision = JSON.stringify([recipe?.updated_at, recipe?.inlineIngredients, details.data?.ingredients, recipe?.servings]);
  const evaluation = useRecipeEvaluation(evaluated, entry.servings, revision, recipe?.canonicalId);
  const coverage = evaluation.error ? null : stockCoverage(evaluation.data?.availability);
  const cook = useCookNow(owner, evaluated && reference ? {
    recipe: evaluated, plannedRecipeId: reference.id, steps: details.data?.instructions ?? [], baseServings: recipe?.servings, servings: entry.servings, mealId,
  } : null);
  // Comme la page de la recette (`canUseStock`) : sans portions de base, les quantités ne se recalculent pas.
  const canUseStock = validServings(recipe?.servings) && validServings(entry.servings);
  const name = entry.recipe_name.trim() || 'Repas sans nom';

  let status: ReactNode = null;
  if (!reference) status = leftover ? 'Reste d’un repas d’une autre semaine : ouvre-le depuis tes menus.' : 'Ce repas n’est relié à aucune recette.';
  else if (notFound) status = 'Cette recette n’est plus accessible.';
  else if (offline) status = <span role="status">Hors ligne : la recette sera vérifiée au retour du réseau.</span>;
  else if (checking) status = <span role="status">Vérification de la recette…</span>;
  else if (!recipe) status = 'La recette ne peut pas être relue pour le moment.';
  else if (cooked) status = 'Déjà cuisiné.';
  else if (cook.mealError) status = <span role="alert">Le repas du menu n’a pas pu être relu : la cuisine attend de savoir s’il faut le marquer cuisiné.</span>;
  else if (cook.unlinkedNote) status = <span role="note">{cook.unlinkedNote}</span>;
  else if (!canUseStock) status = <span role="note">Les portions de base ne sont pas renseignées : vérifie les quantités depuis la recette.</span>;

  let action: ReactNode;
  if (recipe && href) action = cooked || leftover ? <Link to={href} className={heroActionClass}>Voir la recette</Link> : <CookAction cook={cook} href={href} />;
  else if (reference && !notFound && details.isError) {
    action = <Pressable onClick={() => void details.refetch()} disabled={details.isFetching} className={heroActionClass}>{details.isFetching ? 'Nouvelle lecture…' : 'Réessayer'}</Pressable>;
  } else if (checking && !offline) action = <span className={`${heroActionClass} opacity-70`} aria-hidden="true">Cuisiner</span>;
  else action = <Link to={MEAL_PLANNING} className={heroActionClass}>Changer le repas</Link>;

  return <>
    <TonightHero
      badge={badge}
      origin={origin ? `Reste de ${origin.recipe_name} · prévu dans tes menus` : 'Prévu dans tes menus'}
      name={name} imageUrl={recipe?.image_url} href={recipe ? href : null}
      meta={[minutesLabel(entry.prep_time + entry.cook_time), servingsLabel(entry.servings)].filter((item): item is string => !!item)}
      coverage={canUseStock ? coverage : null} status={status} action={action} onOtherIdeas={onOtherIdeas}
    />
    {recipe && evaluated && canUseStock && <Missing coverage={coverage} mealType={mealType} listKeys={listKeys}
      onAdd={addMissing({ ...evaluated, name: recipe.name, servings: entry.servings }, onShoppingChanged)} />}
  </>;
}

/** L'idée du jour, choisie par le serveur parmi les plats faisables avec le stock (correctif du 2026-12-07). */
export function PickTonight({ pick, chosen, badge, owner, mealType, listKeys, onShoppingChanged, onOtherIdeas }: Shared & {
  pick: RecommendedRecipeView;
  /** L'idée du jour choisie par le serveur ; sinon la mieux classée des idées. */
  chosen: boolean;
}) {
  const details = useRecipeDetails(owner, pick.reference);
  const recipe = details.data?.recipe;
  const href = recipeDetailPath(pick.reference, pick.servings);
  const coverage = stockCoverage(pick.availability);
  const servings = pick.servings ?? recipe?.servings;
  const cook = useCookNow(owner, recipe ? {
    recipe: { id: recipe.id, source: recipe.source }, plannedRecipeId: pick.reference.id, steps: details.data?.instructions ?? [],
    baseServings: recipe.servings, servings, mealId: null,
  } : null);
  const complete = coverage !== null && coverage.toBuy.length === 0;
  const canUseStock = !!recipe && validServings(recipe.servings) && validServings(servings);
  const label = chosen ? 'Idée du jour' : 'Suggestion';
  return <>
    <TonightHero
      badge={badge}
      origin={complete ? `${label} · tout est dans ton stock` : label}
      name={pick.name} imageUrl={pick.image_url} href={href}
      meta={[minutesLabel(pick.duration_minutes), servingsLabel(servings)].filter((item): item is string => !!item)}
      coverage={coverage}
      action={recipe ? <CookAction cook={cook} href={href} /> : <Link to={href} className={heroActionClass}>Voir la recette</Link>}
      onOtherIdeas={onOtherIdeas}
    />
    {canUseStock && <Missing coverage={coverage} mealType={mealType} listKeys={listKeys}
      onAdd={addMissing({ id: pick.reference.id, source: pick.reference.source, name: pick.name, servings }, onShoppingChanged)} />}
  </>;
}

/** Rien de faisable ce soir : la carte garde sa place et propose d'ajouter des produits. */
export function EmptyTonight({ badge, onAddStock, onOtherIdeas, failed, onRetry }: {
  badge: ReactNode; onAddStock: () => void; onOtherIdeas: () => void; failed: boolean; onRetry: () => void;
}) {
  return (
    <TonightHero
      badge={badge}
      origin={failed ? 'Idées indisponibles' : 'Idée du jour'}
      name={failed ? 'Les idées ne peuvent pas être lues pour le moment' : 'Rien de prêt avec ton stock'}
      href={null} meta={[]} coverage={null}
      status={failed ? undefined : <>Ajoute ce que tu as, ou <Link to="/kitchen/recipes" className="relative z-10 underline underline-offset-2">choisis une recette</Link>.</>}
      action={failed
        ? <Pressable onClick={onRetry} className={heroActionClass}>Réessayer</Pressable>
        : <Pressable onClick={onAddStock} className={heroActionClass}><Emoji name="basket" size={22} />Ajouter des produits</Pressable>}
      onOtherIdeas={onOtherIdeas}
    />
  );
}

/** La place du repas, le temps de lire les menus et les idées. */
export function TonightSkeleton({ label }: { label: string }) {
  return (
    <div role="status" className="h-[452px] animate-pulse rounded-[34px] bg-canvas motion-reduce:animate-none">
      <span className="sr-only">{label}</span>
    </div>
  );
}
