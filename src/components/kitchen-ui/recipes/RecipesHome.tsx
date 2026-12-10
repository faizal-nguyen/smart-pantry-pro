import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { motion } from 'motion/react';
import { Plus, Search, SlidersHorizontal, X } from 'lucide-react';
import { toast } from 'sonner';
import { librarySearchWords, type RecipeLibraryItem } from '@smart/shared';
import RecipePendingChoice from '@/components/recipes/RecipePendingChoice';
import RoutineRecipeLibraryLegacy from '@/components/recipes/RoutineRecipeLibraryLegacy';
import { libraryFilterChips, recipeCount } from '@/components/recipes/libraryFilterLabels';
import { LIBRARY_RESET_KEYS, activeFilterCount, libraryQueryFromParams, patchLibraryParams, writeLibraryFilterDraft, type LibraryFilterDraft } from '@/components/recipes/libraryFilterParams';
import { useAddCatalogRecipe } from '@/hooks/useAddCatalogRecipe';
import { useAuthenticatedUser } from '@/hooks/useAuthenticatedUser';
import { useLibrarySearch } from '@/hooks/useLibrarySearch';
import { useRecipeLibrary } from '@/hooks/useRecipeLibrary';
import { useRecipeListReturn } from '@/hooks/useRecipeListReturn';
import { cn } from '@/lib/utils';
import { Emoji } from '../Emoji';
import { LargeTitle } from '../LargeTitle';
import { spring } from '../motion';
import { Pressable } from '../Pressable';
import { IdeasCarousel } from '../today/IdeasCarousel';
import { LibraryFiltersSheet } from './LibraryFiltersSheet';
import { LibraryResults } from './LibraryResults';
import { ADD_BUTTON_ID, libraryAnchor } from './recipesLook';
import { RecipeShelves } from './RecipeShelves';
import { useRecipeIdeas } from './useRecipeIdeas';
import { useRecipeShelves } from './useRecipeShelves';

type Origin = 'all' | 'personal' | 'favorites';
const ORIGINS: { value: Origin; label: string }[] = [{ value: 'all', label: 'Toutes' }, { value: 'personal', label: 'Mes recettes' }, { value: 'favorites', label: 'Favoris' }];
const MAX_SEARCH_LENGTH = 200;
const HINT_ID = 'recipes-search-hint';
const FILTERS_BUTTON_ID = 'recipes-filters';

interface RecipesHomeProps {
  pendingImports: number;
  onAdd: () => void;
  onImport: () => void;
}

/**
 * Bascule de secours (V11-03, section 13) : quand le serveur ne lit plus la bibliothèque, l'ancienne liste
 * revient pour toute la visite, et la nouvelle cesse de lire (elle est démontée).
 */
export function RecipesHome(props: RecipesHomeProps) {
  const [disabled, setDisabled] = useState(false);
  const addFromCatalog = useAddCatalogRecipe();
  if (!disabled) return <ServerRecipesHome {...props} onDisabled={() => setDisabled(true)} />;
  return (
    <>
      <LargeTitle title="Recettes" trailing={<AddButton pending={props.pendingImports} onAdd={props.onAdd} />} />
      <div className="px-4">
        <RoutineRecipeLibraryLegacy isAdding={addFromCatalog.isPending} onAdd={(id, name) => addFromCatalog.mutate({ catalogRecipeId: id }, {
          onSuccess: () => toast('Recette ajoutée !', { description: `« ${name} » est dans tes recettes.` }),
          onError: error => toast.error('Erreur', { description: error.message }),
        })} />
      </div>
    </>
  );
}

function ServerRecipesHome({ pendingImports, onAdd, onImport, onDisabled }: RecipesHomeProps & { onDisabled: () => void }) {
  const user = useAuthenticatedUser(), location = useLocation();
  const [params, setParams] = useSearchParams();
  const { text, setText, searched } = useLibrarySearch(params.get('search') ?? '', setParams);
  const library = useRecipeLibrary(libraryQueryFromParams(params, searched));
  const ideas = useRecipeIdeas(user.id);
  const shelves = useRecipeShelves();
  const addFromCatalog = useAddCatalogRecipe();
  useEffect(() => { if (library.disabled) onDisabled(); }, [library.disabled, onDisabled]);
  const [filtering, setFiltering] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null), countRef = useRef<HTMLParagraphElement>(null), applied = useRef(false);
  useEffect(() => { if (location.hash === '#recipe-search') searchRef.current?.focus(); }, [location.hash]);

  const pages = library.data?.pages ?? [], items = pages.flatMap(page => page.items);
  const origin = (ORIGINS.find(option => option.value === params.get('filter'))?.value ?? 'all');
  const cuisines = pages[0]?.cuisines ?? [];
  const chips = libraryFilterChips(params, cuisines), filterCount = activeFilterCount(params);
  const browsing = !text.trim() && !searched.trim() && !chips.length && origin === 'all';
  // Les idées et les étagères s'affichent au-dessus de la grille : la position attend qu'elles soient là,
  // sinon elles la décaleraient ; leurs cartes servent aussi d'ancres.
  const aboveReady = !browsing || (!ideas.ideas.isLoading && !shelves.loading);
  const renderedKey = [...(browsing ? [...shelves.soon, ...shelves.rediscover].map(item => item.anchor) : []), ...items.map(libraryAnchor)].join('|');
  const savePosition = useRecipeListReturn({ owner: user.id, ready: !library.isPending && aboveReady, renderedKey, pages: pages.length,
    hasNext: !!library.hasNextPage, fetching: library.isFetchingNextPage, fetchNext: library.fetchNextPage });
  const hint = !!searched.trim() && !librarySearchWords(searched).length;
  const update = (patch: Record<string, string | null>) => setParams(previous => patchLibraryParams(previous, patch), { replace: true });
  const clear = (keys: readonly string[]) => update(Object.fromEntries(keys.map(key => [key, null])));
  const apply = (draft: LibraryFilterDraft) => { applied.current = true; setParams(previous => writeLibraryFilterDraft(previous, draft), { replace: true }); setFiltering(false); };
  // Après « Voir n recettes », le focus va au compte qu'elle a changé ; sinon il revient au bouton.
  const afterFilters = (event: Event) => {
    event.preventDefault();
    const target = applied.current ? countRef.current ?? searchRef.current : document.getElementById(FILTERS_BUTTON_ID);
    applied.current = false;
    target?.focus();
  };
  const clearSearch = () => { setText(''); clear(['search']); searchRef.current?.focus(); };
  // Le contrôle touché disparaît (une puce) : le focus va au compte qu'il a changé.
  const focusCount = () => (countRef.current ?? searchRef.current)?.focus();

  if (library.disabled) return null;
  const save = (item: RecipeLibraryItem) => addFromCatalog.mutate({ catalogRecipeId: item.reference.id }, {
    onSuccess: () => toast('Recette ajoutée !', { description: `« ${item.name} » est dans tes recettes.` }),
    onError: error => toast.error('Erreur', { description: error.message }),
  });

  const total = pages[0]?.total;
  const emptyText = text.trim() ? 'Aucune recette pour cette recherche.' : chips.length || origin !== 'all' ? 'Aucune recette avec ces filtres.' : 'Aucune recette pour le moment.';
  const resultsTitle = !browsing && (searched.trim() || chips.length) ? 'Résultats' : origin === 'all' ? 'Toutes tes recettes' : ORIGINS.find(option => option.value === origin)!.label;

  return (
    <>
      <RecipesMenusNav />
      <LargeTitle title="Recettes" kicker={browsing && total !== undefined ? `${recipeCount(total)} dans ton carnet` : 'Ton carnet de cuisine'}
        trailing={<AddButton pending={pendingImports} onAdd={onAdd} />} />
      <div className="px-4"><RecipePendingChoice /></div>

      <div className="flex gap-2 px-4">
        <div className="relative min-w-0 flex-1">
          <label htmlFor="recipe-search" className="sr-only">Rechercher parmi toutes les recettes</label>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-ink-3" strokeWidth={2.3} aria-hidden="true" />
          <input ref={searchRef} id="recipe-search" type="search" value={text} maxLength={MAX_SEARCH_LENGTH} placeholder="Rechercher"
            aria-describedby={hint ? HINT_ID : undefined} onChange={event => setText(event.target.value)}
            className="h-12 w-full rounded-[14px] bg-canvas pl-10 pr-11 text-k16 text-ink outline-none placeholder:text-ink-3 focus-visible:ring-2 focus-visible:ring-ink/20 [&::-webkit-search-cancel-button]:hidden" />
          {text && (
            <button type="button" onClick={clearSearch} aria-label="Effacer la recherche"
              className="absolute right-0.5 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full text-ink-3 outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-ink">
              <X className="size-[18px]" strokeWidth={2.4} aria-hidden="true" />
            </button>
          )}
        </div>
        <Pressable id={FILTERS_BUTTON_ID} onClick={() => setFiltering(true)} aria-label={filterCount > 0 ? `Filtres, ${filterCount} ${filterCount === 1 ? 'actif' : 'actifs'}` : 'Filtres'}
          className={cn('relative grid size-12 shrink-0 place-items-center rounded-[14px]', filterCount > 0 ? 'bg-ink text-white' : 'bg-canvas text-ink')}>
          <SlidersHorizontal className="size-5" strokeWidth={2.3} aria-hidden="true" />
          {filterCount > 0 && <span aria-hidden="true" className="absolute -right-1 -top-1 grid size-5 place-items-center rounded-full border-2 border-white bg-late text-[11px] font-bold tabular-nums text-white">{filterCount}</span>}
        </Pressable>
      </div>
      {/* Gardé dans la page, vide et caché, pour que son texte soit annoncé quand il apparaît. */}
      <p id={HINT_ID} role="status" className={hint ? 'mt-2 px-5 text-k13 text-ink-3' : 'sr-only'}>{hint ? 'Tape au moins 3 lettres pour chercher.' : ''}</p>

      <div className="k-no-scrollbar mt-3 flex gap-2 overflow-x-auto px-4 pb-1" role="group" aria-label="Origine des recettes">
        {ORIGINS.map(option => {
          const on = origin === option.value;
          return (
            <Pressable key={option.value} aria-pressed={on} onClick={() => update({ filter: option.value === 'all' ? null : option.value })}
              className={cn('relative h-11 shrink-0 rounded-full px-4 text-k14 font-semibold transition-colors', on ? 'text-white' : 'bg-canvas text-ink-2')}>
              {on && <motion.span layoutId="recipes-origin" transition={spring} className="absolute inset-0 rounded-full bg-ink" />}
              <span className="relative">{option.label}</span>
            </Pressable>
          );
        })}
      </div>

      {chips.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2 px-4" aria-label="Filtres appliqués">
          {chips.map(chip => (
            <li key={chip.key}>
              <button type="button" onClick={() => { clear(chip.remove); focusCount(); }} aria-label={`Retirer le filtre ${chip.label}`}
                className="flex min-h-11 items-center gap-1 rounded-full bg-sky px-3.5 text-k13 font-semibold text-sky-ink outline-none focus-visible:ring-2 focus-visible:ring-ink">
                {chip.label} <X className="size-3.5" strokeWidth={2.6} aria-hidden="true" />
              </button>
            </li>
          ))}
          {chips.length > 1 && (
            <li>
              <button type="button" onClick={() => { clear(LIBRARY_RESET_KEYS); focusCount(); }}
                className="min-h-11 rounded-full px-3 text-k13 font-semibold text-ink-2 underline underline-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-ink">
                Tout retirer
              </button>
            </li>
          )}
        </ul>
      )}

      {browsing && (
        <>
          <IdeasCarousel owner={ideas.ideas.owner ?? undefined} ideas={ideas.ranked} loading={ideas.ideas.isLoading} failed={ideas.ideas.isError}
            onRetry={() => void ideas.ideas.refetch()} headingId="recipes-ideas" linksToRecipes={false} />
          <RecipeShelves shelves={shelves} onOpen={savePosition} />
        </>
      )}

      <LibraryResults ref={countRef} title={resultsTitle} library={library} emptyText={emptyText} searching={!!text.trim()}
        onClearSearch={clearSearch} onShowHidden={() => { update({ unknown: 'show' }); focusCount(); }} onOpen={savePosition}
        onSave={save} saving={addFromCatalog.isPending} />

      {browsing && (
        <div className="px-4">
          <Pressable onClick={onImport} className="mt-9 flex w-full items-center gap-4 rounded-[28px] bg-lilac p-5 text-left">
            <span aria-hidden="true" className="flex -space-x-3">
              <Emoji name="camera" size={44} className="rotate-[-10deg]" />
              <Emoji name="receipt" size={44} className="rotate-[8deg]" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-k17 font-bold text-lilac-ink">Importe une recette</span>
              <span className="block text-k14 text-lilac-ink/80">Un lien, une capture, une photo de livre.</span>
            </span>
            {pendingImports > 0 && <span className="shrink-0 rounded-full bg-ink px-2.5 py-1 text-k12 font-bold tabular-nums text-white">{pendingImports}</span>}
          </Pressable>
        </div>
      )}

      <LibraryFiltersSheet open={filtering} onOpenChange={setFiltering} onCloseAutoFocus={afterFilters} params={params} searched={searched} cuisines={cuisines} onApply={apply} />
    </>
  );
}

function AddButton({ pending, onAdd }: { pending: number; onAdd: () => void }) {
  return (
    <Pressable id={ADD_BUTTON_ID} onClick={onAdd} aria-label={pending > 0 ? `Ajouter une recette, ${pending} import${pending > 1 ? 's' : ''} à vérifier` : 'Ajouter une recette'}
      className="relative grid size-11 shrink-0 place-items-center rounded-full bg-ink text-white shadow-float">
      <Plus className="size-6" strokeWidth={2.6} aria-hidden="true" />
      {pending > 0 && <span aria-hidden="true" className="absolute -right-0.5 -top-0.5 size-3.5 rounded-full border-2 border-white bg-late" />}
    </Pressable>
  );
}

/** Les menus vivent dans Recettes (audit 2026-11-07) : un sélecteur discret au-dessus du titre. */
function RecipesMenusNav() {
  return (
    <nav aria-label="Recettes et menus" className="px-4 pt-2">
      <div className="inline-flex rounded-full bg-canvas p-1">
        <span aria-current="page" className="inline-flex h-9 items-center rounded-full bg-white px-4 text-k14 font-bold text-ink shadow-card">Recettes</span>
        <Link to="/kitchen/meal-planning" className="inline-flex h-9 items-center rounded-full px-4 text-k14 font-semibold text-ink-2 outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-ink">Menus</Link>
      </div>
    </nav>
  );
}
