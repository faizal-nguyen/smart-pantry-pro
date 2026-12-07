import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams, type SetURLSearchParams } from 'react-router-dom';
import { cuisineKey, cuisineLabel, librarySearchWords, type RecipeLibraryItem } from '@smart/shared';
import RecipeLibraryActions from './RecipeLibraryActions';
import PersonalizedRecipeSuggestions from './PersonalizedRecipeSuggestions';
import RecipePreview from './RecipePreview';
import RoutineRecipeLibraryLegacy from './RoutineRecipeLibraryLegacy';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useAuthenticatedUser } from '@/hooks/useAuthenticatedUser';
import { recipeLibraryErrorCode, useRecipeLibrary, type RecipeLibraryFilters } from '@/hooks/useRecipeLibrary';
import { useRecipeListReturn } from '@/hooks/useRecipeListReturn';
import { useCulinaryDesign } from '@/contexts/CulinaryDesignContext';
import { recipeDetailPath } from '@/lib/recipeLinks';

/** Typing pause before a search (PRP V11-03, section 8). Value to confirm on the test iPhone. */
export const LIBRARY_SEARCH_DELAY_MS = 300;
const ORIGIN_LABELS: Record<RecipeLibraryItem['origin'], string> = { mine: 'Mes recettes', public: 'Recette publique', catalog: 'Catalogue' };
const ORIGIN_FILTERS = [['all', 'Toutes'], ['personal', 'Mes recettes'], ['favorites', 'Favoris']] as const;
const RESET_KEYS = ['search', 'ingredient', 'ingredient_name', 'filter', 'cuisine'];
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

/** The current links keep working: search, filter, cuisine, ingredient and ingredient_name. */
function libraryFilters(params: URLSearchParams, searched: string): RecipeLibraryFilters {
  const filter = params.get('filter'), cuisine = cuisineKey(params.get('cuisine') ?? '');
  const productId = (params.get('ingredient') ?? '').trim(), ingredientName = (params.get('ingredient_name') ?? '').trim();
  const q = librarySearchWords(searched).length ? searched.trim().slice(0, MAX_SEARCH_LENGTH) : undefined;
  return {
    origin: filter === 'personal' || filter === 'favorites' ? filter : 'all',
    ...(q ? { q } : {}),
    ...(cuisine && cuisine.length <= 64 ? { cuisine } : {}),
    // Without its name, a product is still found by its id.
    ...(productId ? { ingredient: { ...(productId.length <= 64 ? { product_id: productId } : {}), name: (ingredientName || productId).slice(0, MAX_SEARCH_LENGTH) } } : {}),
  };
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
  const library = useRecipeLibrary(libraryFilters(params, searched));
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null), browseOnClose = useRef(false);
  useEffect(() => { if (location.hash === '#recipe-search') searchRef.current?.focus(); }, [location.hash]);
  useEffect(() => { if (library.disabled) onDisabled(); }, [library.disabled, onDisabled]);
  const pages = library.data?.pages ?? [], items = pages.flatMap(page => page.items);
  // A cursor is refused as soon as the list changes (409), so every accepted page carries the same total.
  const total = pages[0]?.total ?? 0;
  const savePosition = useRecipeListReturn({ owner: user.id, ready: !library.isPending, renderedKey: items.map(cardAnchor).join('|'), pages: pages.length,
    hasNext: !!library.hasNextPage, fetching: library.isFetchingNextPage, fetchNext: library.fetchNextPage });
  if (library.disabled) return null;

  const filter = params.get('filter') ?? 'all', cuisine = cuisineKey(params.get('cuisine') ?? ''), ingredient = params.get('ingredient');
  const options = pages[0]?.cuisines ?? [];
  const cuisineOptions = cuisine && !options.some(option => option.key === cuisine) ? [...options, { key: cuisine, label: cuisineLabel(cuisine) }] : options;
  const hint = !!searched.trim() && !librarySearchWords(searched).length;
  const failed = library.isError && !library.stale && !library.isFetchNextPageError;
  const update = (patch: Record<string, string>) => setParams(previous => {
    const next = new URLSearchParams(previous);
    for (const [key, value] of Object.entries(patch)) next.set(key, value);
    return next;
  }, { replace: true });
  const clear = (keys: string[]) => setParams(previous => {
    const next = new URLSearchParams(previous);
    for (const key of keys) next.delete(key);
    return next;
  }, { replace: true });
  const returnUrl = location.pathname + location.search;
  const closeSuggestions = (event: Event) => {
    if (!browseOnClose.current) return;
    event.preventDefault();
    browseOnClose.current = false;
    searchRef.current?.focus();
  };

  return <section className="kitchen-library" data-culinary-view={design}>
    <div className="kitchen-library-toolbar">
      <label id="recipe-search" className="kitchen-search">Rechercher parmi toutes les recettes
        <Input ref={searchRef} type="search" className="h-11" placeholder="Un plat, un ingrédient, une envie…" maxLength={MAX_SEARCH_LENGTH}
          aria-describedby={hint ? HINT_ID : undefined} value={text} onChange={event => setText(event.target.value)} />
      </label>
      <label className="kitchen-cuisine-filter text-sm">Type de cuisine
        <select aria-label="Type de cuisine" className="culinary-select min-h-11" value={cuisine} onChange={event => update({ cuisine: event.target.value })}>
          <option value="">Toutes les cuisines</option>
          {cuisineOptions.map(option => <option key={option.key} value={option.key}>{option.label}</option>)}
        </select>
      </label>
      <Dialog open={suggestionsOpen} onOpenChange={setSuggestionsOpen}>
        <DialogTrigger asChild><Button variant="outline" className="min-h-11">Idées avec mon stock</Button></DialogTrigger>
        <DialogContent className="routine-dialog max-w-3xl" onCloseAutoFocus={closeSuggestions}>
          <DialogHeader><DialogTitle>Idées avec ton stock</DialogTitle><DialogDescription>Des propositions pour ce repas, selon les informations connues.</DialogDescription></DialogHeader>
          <PersonalizedRecipeSuggestions onBrowse={() => { browseOnClose.current = true; setSuggestionsOpen(false); }} />
        </DialogContent>
      </Dialog>
    </div>
    {/* Kept in the page, empty and hidden, so that its text is announced when it appears. */}
    <p id={HINT_ID} role="status" className={hint ? 'text-sm text-muted-foreground' : 'sr-only'}>{hint ? 'Tape au moins 3 lettres pour chercher.' : ''}</p>
    <div className="kitchen-library-filters">
      <div className="kitchen-filter-pills" role="group" aria-label="Origine des recettes">
        {ORIGIN_FILTERS.map(([value, label]) => <Button key={value} className="min-h-11" aria-pressed={filter === value} variant={filter === value ? 'secondary' : 'ghost'} onClick={() => update({ filter: value })}>{label}</Button>)}
      </div>
      {/* No total before a first page: an unreadable library has no « 0 recettes ». */}
      {pages.length > 0 && <p className="kitchen-result-count">{`${total} ${total === 1 ? 'recette' : 'recettes'}`}</p>}
    </div>
    {ingredient && <div className="rounded-lg border p-3">
      <p>Avec l’ingrédient : {params.get('ingredient_name') || 'produit sélectionné'}</p>
      <Button className="min-h-11" variant="ghost" onClick={() => clear(['ingredient', 'ingredient_name'])}>Retirer ce filtre</Button>
    </div>}
    {failed && <div role="alert" className={LIBRARY_ALERT}>
      <p>{recipeLibraryErrorCode(library.error) === 'LIBRARY_TOO_LARGE' ? 'Ta bibliothèque dépasse ce que cet écran peut lire.' : 'Tes recettes ne peuvent pas être lues.'}</p>
      <Button className="min-h-11" variant="outline" onClick={() => void library.refetch()}>Réessayer</Button>
    </div>}
    {library.isPending ? <p role="status">Chargement des recettes…</p>
      : failed && !items.length ? null
      : !items.length ? <div className="rounded-lg bg-muted p-4 space-y-3">
        <p>Aucune recette pour cette recherche.</p>
        {(searched || ingredient || cuisine || filter !== 'all') && <Button variant="outline" className="min-h-11" onClick={() => clear(RESET_KEYS)}>Retirer les filtres et la recherche</Button>}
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
  </section>;
}

function LibraryCard({ item, index, returnUrl, onOpen, onAdd, isAdding }: { item: RecipeLibraryItem; index: number; returnUrl: string; onOpen: (anchor: string) => void; onAdd: (id: string, name: string) => void; isAdding: boolean }) {
  const anchor = cardAnchor(item), { reference } = item;
  return <li id={anchor} className="culinary-recipe-card kitchen-library-card">
    <Link to={recipeDetailPath(reference)} state={{ recipeLibraryUrl: returnUrl }} onClick={() => onOpen(anchor)} className="culinary-recipe-link">
      <RecipePreview imageUrl={item.image} title={item.name} decorative priority={index === 0} className="culinary-recipe-photo" caption={reference.source === 'user_recipes' && item.image_origin === 'catalog' ? 'Photo du catalogue' : undefined} />
      <div className="culinary-recipe-copy"><h2 className="kitchen-card-title">{item.name}</h2><p className="mt-1 text-sm text-muted-foreground">{item.duration_minutes == null ? 'Durée à vérifier' : `${item.duration_minutes} min`} · {item.servings ? `${item.servings} portions` : 'Portions à vérifier'}</p><span className="mt-1 inline-flex min-h-11 items-center text-sm underline underline-offset-4">Voir la recette</span></div>
    </Link>
    <p className="kitchen-library-origin">{ORIGIN_LABELS[item.origin]}</p>
    {/* Recipe fix 2026-12-06: « À cuisiner bientôt » on every card, catalogue ones included. */}
    <div className="p-3 space-y-2"><RecipeLibraryActions recipe={reference} queuedAs={item.queue_reference} name={item.name} />
      {item.can_save && <Button className="min-h-11 w-full" variant="outline" disabled={isAdding} onClick={() => onAdd(reference.id, item.name)}>Enregistrer dans mes recettes</Button>}</div>
  </li>;
}
