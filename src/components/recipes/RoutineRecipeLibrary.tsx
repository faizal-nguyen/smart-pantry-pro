import { useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams, type SetURLSearchParams } from 'react-router-dom';
import { librarySearchWords, type RecipeLibraryItem } from '@smart/shared';
import LibraryFilterChips from './LibraryFilterChips';
import LibraryFilterGroups from './LibraryFilterGroups';
import LibraryFilterSheet from './LibraryFilterSheet';
import RecipeLibraryActions from './RecipeLibraryActions';
import PersonalizedRecipeSuggestions from './PersonalizedRecipeSuggestions';
import RecipePreview from './RecipePreview';
import RoutineRecipeLibraryLegacy from './RoutineRecipeLibraryLegacy';
import { hiddenUnknownText, libraryFilterChips, recipeCount } from './libraryFilterLabels';
import { LIBRARY_RESET_KEYS, libraryQueryFromParams, patchLibraryParams, readLibraryFilterDraft, writeLibraryFilterDraft, type LibraryFilterDraft } from './libraryFilterParams';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { LoadingSkeleton } from '@/components/ui/skeleton';
import { SegmentedControl, type SegmentedOption } from '@/components/ui/segmented-control';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useAuthenticatedUser } from '@/hooks/useAuthenticatedUser';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { recipeLibraryErrorCode, useRecipeLibrary } from '@/hooks/useRecipeLibrary';
import { useRecipeListReturn } from '@/hooks/useRecipeListReturn';
import { useCulinaryDesign } from '@/contexts/CulinaryDesignContext';
import { recipeDetailPath } from '@/lib/recipeLinks';

/** Typing pause before a search (PRP V11-03, section 8). Value to confirm on the test iPhone. */
export const LIBRARY_SEARCH_DELAY_MS = 300;
const ORIGIN_LABELS: Record<RecipeLibraryItem['origin'], string> = { mine: 'Mes recettes', public: 'Recette publique', catalog: 'Catalogue' };
type Origin = 'all' | 'personal' | 'favorites';
const ORIGIN_OPTIONS: readonly SegmentedOption<Origin>[] = [{ value: 'all', label: 'Toutes' }, { value: 'personal', label: 'Mes recettes' }, { value: 'favorites', label: 'Favoris' }];
/** From this width the filters sit in a column, as the sheets of #190 turn into centred dialogs. */
const FILTER_COLUMN_QUERY = '(min-width: 900px)';
const SKELETON_CARDS = 6;
const MAX_SEARCH_LENGTH = 200;
const LIBRARY_ALERT = 'flex flex-wrap items-center gap-3 rounded-lg border p-3';
const HINT_ID = 'recipe-search-hint';
const cardAnchor = (item: RecipeLibraryItem) => `recipe-card-${item.reference.source}-${item.reference.id}`;
type LibraryProps = { onAdd: (id: string, name: string) => void; isAdding: boolean };

/**
 * The field follows each key; the request and the URL follow the pause. A URL changed elsewhere (link,
 * back button) refills the field and settles at once, so an older search is never written back.
 */
function useLibrarySearch(search: string, setParams: SetURLSearchParams) {
  const [text, setText] = useState(search);
  const [settled, setSettled] = useState(search);
  const written = useRef(search);
  // setParams changes with every URL: kept apart so that only a new settled value writes the URL.
  const write = useRef(setParams);
  useEffect(() => { write.current = setParams; }, [setParams]);
  useEffect(() => {
    if (text === settled) return;
    const timer = window.setTimeout(() => setSettled(text), LIBRARY_SEARCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [text, settled]);
  useEffect(() => {
    if (search === written.current) return;
    written.current = search;
    setText(search);
    setSettled(search);
  }, [search]);
  useEffect(() => {
    if (settled === written.current) return;
    written.current = settled;
    write.current(previous => {
      const next = new URLSearchParams(previous);
      if (settled) next.set('search', settled); else next.delete('search');
      return next;
    }, { replace: true });
  }, [settled]);
  return { text, setText, searched: text === search ? search : settled };
}

/**
 * Rollback switch (PRP V11-03, section 13): once the server says LIBRARY_DISABLED, the former screen
 * stays for this visit, and the server read stops (its search, its requests and its reloads).
 */
export default function RoutineRecipeLibrary(props: LibraryProps) {
  const [disabled, setDisabled] = useState(false);
  return disabled ? <RoutineRecipeLibraryLegacy {...props} /> : <ServerRecipeLibrary {...props} onDisabled={() => setDisabled(true)} />;
}

function ServerRecipeLibrary({ onAdd, isAdding, onDisabled }: LibraryProps & { onDisabled: () => void }) {
  const user = useAuthenticatedUser(), design = useCulinaryDesign(), location = useLocation();
  const [params, setParams] = useSearchParams();
  const { text, setText, searched } = useLibrarySearch(params.get('search') ?? '', setParams);
  const library = useRecipeLibrary(libraryQueryFromParams(params, searched));
  const wide = useMediaQuery(FILTER_COLUMN_QUERY), columnTitle = useId();
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null), countRef = useRef<HTMLParagraphElement>(null), browseOnClose = useRef(false);
  useEffect(() => { if (location.hash === '#recipe-search') searchRef.current?.focus(); }, [location.hash]);
  useEffect(() => { if (library.disabled) onDisabled(); }, [library.disabled, onDisabled]);
  const pages = library.data?.pages ?? [], items = pages.flatMap(page => page.items);
  // A cursor is refused as soon as the list changes (409), so every accepted page carries the same total.
  const total = pages[0]?.total ?? 0;
  const savePosition = useRecipeListReturn({ owner: user.id, ready: !library.isPending, renderedKey: items.map(cardAnchor).join('|'), pages: pages.length,
    hasNext: !!library.hasNextPage, fetching: library.isFetchingNextPage, fetchNext: library.fetchNextPage });
  if (library.disabled) return null;

  const filter = params.get('filter') ?? 'all';
  const cuisines = pages[0]?.cuisines ?? [], hidden = pages[0]?.hidden_unknown, hiddenCount = hidden?.count ?? 0;
  const chips = libraryFilterChips(params, cuisines);
  const hint = !!searched.trim() && !librarySearchWords(searched).length;
  const failed = library.isError && !library.stale && !library.isFetchNextPageError;
  const update = (patch: Record<string, string | null>) => setParams(previous => patchLibraryParams(previous, patch), { replace: true });
  const clear = (keys: readonly string[]) => update(Object.fromEntries(keys.map(key => [key, null])));
  const apply = (draft: LibraryFilterDraft) => setParams(previous => writeLibraryFilterDraft(previous, draft), { replace: true });
  const clearSearch = () => { setText(''); clear(['search']); };
  // The control just used is gone (a chip, « Les afficher »): the focus goes to the count it changed,
  // or to the search when no count is shown (an unreadable library).
  const focusCount = () => (countRef.current ?? searchRef.current)?.focus();
  const emptyText = text.trim() ? 'Aucune recette pour cette recherche.' : chips.length || filter !== 'all' ? 'Aucune recette avec ces filtres.' : 'Aucune recette pour le moment.';
  const returnUrl = location.pathname + location.search;
  const closeSuggestions = (event: Event) => {
    if (!browseOnClose.current) return;
    event.preventDefault();
    browseOnClose.current = false;
    searchRef.current?.focus();
  };

  return <section className="kitchen-library" data-culinary-view={design} data-filters={wide ? 'column' : 'sheet'}>
    <div className="kitchen-library-toolbar">
      <label id="recipe-search" className="kitchen-search">Rechercher parmi toutes les recettes
        <Input ref={searchRef} type="search" className="h-11" placeholder="Un plat, un ingrédient, une envie…" maxLength={MAX_SEARCH_LENGTH}
          aria-describedby={hint ? HINT_ID : undefined} value={text} onChange={event => setText(event.target.value)} />
      </label>
      <div className="kitchen-library-actions">
      {!wide && <LibraryFilterSheet params={params} searched={searched} cuisines={cuisines} onApply={apply} />}
      <Dialog open={suggestionsOpen} onOpenChange={setSuggestionsOpen}>
        <DialogTrigger asChild><Button variant="outline" className="min-h-11">Idées avec mon stock</Button></DialogTrigger>
        <DialogContent className="routine-dialog max-w-3xl" onCloseAutoFocus={closeSuggestions}>
          <DialogHeader><DialogTitle>Idées avec ton stock</DialogTitle><DialogDescription>Des propositions pour ce repas, selon les informations connues.</DialogDescription></DialogHeader>
          <PersonalizedRecipeSuggestions onBrowse={() => { browseOnClose.current = true; setSuggestionsOpen(false); }} />
        </DialogContent>
      </Dialog>
      </div>
    </div>
    {/* Kept in the page, empty and hidden, so that its text is announced when it appears. */}
    <p id={HINT_ID} role="status" className={hint ? 'text-sm text-muted-foreground' : 'sr-only'}>{hint ? 'Tape au moins 3 lettres pour chercher.' : ''}</p>
    <div className="kitchen-library-body">
    {wide && <aside className="kitchen-filter-column" aria-labelledby={columnTitle}>
      <h2 id={columnTitle} className="kitchen-filter-column-title">Filtres</h2>
      {/* Applied at once: the list beside it is the count. */}
      <LibraryFilterGroups value={readLibraryFilterDraft(params)} onChange={apply} cuisines={cuisines} />
    </aside>}
    <div className="kitchen-library-results">
    <div className="kitchen-library-filters">
      {/* The shared iOS control (radios); its legend is read, not shown, as above an iOS list. */}
      <SegmentedControl<Origin> legend="Origine des recettes" className="kitchen-origin" options={ORIGIN_OPTIONS}
        value={ORIGIN_OPTIONS.find(option => option.value === filter)?.value ?? 'all'} onValueChange={value => update({ filter: value })} />
      {/* No total before a first page: an unreadable library has no « 0 recettes ». */}
      {/* A status: the column applies at once, and the count is what a screen reader hears of it. */}
      {pages.length > 0 && <p ref={countRef} role="status" tabIndex={-1} className="kitchen-result-count">{recipeCount(total)}</p>}
    </div>
    <LibraryFilterChips chips={chips} onRemove={clear} onClear={() => clear(LIBRARY_RESET_KEYS)} onFocusLost={focusCount} />
    {/* Kept in the page, as the hint: a status inserted with its text is often not read. */}
    <div className={hiddenCount ? 'kitchen-hidden-notice' : 'sr-only'}>
      <p role="status">{hidden && hiddenCount ? hiddenUnknownText(hidden) : ''}</p>
      {hiddenCount > 0 && <Button className="min-h-11" variant="outline" onClick={() => { update({ unknown: 'show' }); focusCount(); }}>Les afficher</Button>}
    </div>
    {failed && <div role="alert" className={LIBRARY_ALERT}>
      <p>{recipeLibraryErrorCode(library.error) === 'LIBRARY_TOO_LARGE' ? 'Ta bibliothèque dépasse ce que cet écran peut lire.' : 'Tes recettes ne peuvent pas être lues.'}</p>
      <Button className="min-h-11" variant="outline" onClick={() => void library.refetch()}>Réessayer</Button>
    </div>}
    {library.isPending ? <LoadingSkeleton label="Chargement des recettes…" count={SKELETON_CARDS} className="culinary-recipe-grid kitchen-library-grid" itemClassName="kitchen-library-skeleton" />
      : failed && !items.length ? null
      // The chips stay above, with their « Tout retirer ».
      : !items.length ? <div className="kitchen-library-empty">
        <p>{emptyText}</p>
        {text.trim() && <Button variant="outline" className="min-h-11" onClick={clearSearch}>Retirer la recherche</Button>}
        <Button variant="outline" className="min-h-11" asChild><Link to="/kitchen/recipes?tab=import">Ajouter une recette</Link></Button>
      </div>
      : <ul className="culinary-recipe-grid kitchen-library-grid" aria-label="Bibliothèque de recettes" aria-busy={library.isPlaceholderData}>
        {items.map((item, index) => <LibraryCard key={cardAnchor(item)} item={item} index={index} returnUrl={returnUrl} onOpen={savePosition} onAdd={onAdd} isAdding={isAdding} />)}
      </ul>}
    {library.isFetchNextPageError && !library.stale && <div role="alert" className={LIBRARY_ALERT}>
      <p>Les recettes suivantes ne peuvent pas être lues.</p>
      <Button className="min-h-11" variant="outline" onClick={() => void library.fetchNextPage()}>Réessayer</Button>
    </div>}
    {library.hasNextPage && !library.isFetchNextPageError && <Button className="min-h-11" variant="outline" disabled={library.isFetchingNextPage} onClick={() => void library.fetchNextPage()}>Voir plus de recettes</Button>}
    </div>
    </div>
  </section>;
}

function LibraryCard({ item, index, returnUrl, onOpen, onAdd, isAdding }: { item: RecipeLibraryItem; index: number; returnUrl: string; onOpen: (anchor: string) => void; onAdd: (id: string, name: string) => void; isAdding: boolean }) {
  const anchor = cardAnchor(item), { reference } = item;
  return <li id={anchor} className="culinary-recipe-card kitchen-library-card">
    <Link to={recipeDetailPath(reference)} state={{ recipeLibraryUrl: returnUrl }} onClick={() => onOpen(anchor)} className="culinary-recipe-link">
      <RecipePreview imageUrl={item.image} title={item.name} decorative priority={index === 0} className="culinary-recipe-photo" caption={reference.source === 'user_recipes' && item.image_origin === 'catalog' ? 'Photo du catalogue' : undefined} />
      <div className="culinary-recipe-copy"><h2 className="kitchen-card-title">{item.name}</h2><p className="mt-1 text-sm text-muted-foreground">{item.duration_minutes == null ? 'Durée à vérifier' : `${item.duration_minutes} min`} · {item.servings ? `${item.servings} portions` : 'Portions à vérifier'}</p>{item.diet_status === 'verify' && <p className="kitchen-library-diet">Ingrédients à vérifier pour ce régime</p>}<span className="mt-1 inline-flex min-h-11 items-center text-sm underline underline-offset-4">Voir la recette</span></div>
    </Link>
    <p className="kitchen-library-origin">{ORIGIN_LABELS[item.origin]}</p>
    {/* Recipe fix 2026-12-06: « À cuisiner bientôt » on every card, catalogue ones included. */}
    <div className="p-3 space-y-2"><RecipeLibraryActions recipe={reference} queuedAs={item.queue_reference} name={item.name} />
      {item.can_save && <Button className="min-h-11 w-full" variant="outline" disabled={isAdding} onClick={() => onAdd(reference.id, item.name)}>Enregistrer dans mes recettes</Button>}</div>
  </li>;
}
