import { forwardRef } from 'react';
import { Link } from 'react-router-dom';
import type { RecipeLibraryItem } from '@smart/shared';
import { hiddenUnknownText, recipeCount } from '@/components/recipes/libraryFilterLabels';
import { recipeLibraryErrorCode, type useRecipeLibrary } from '@/hooks/useRecipeLibrary';
import { Emoji } from '../Emoji';
import { Pressable } from '../Pressable';
import { libraryAnchor } from './recipesLook';
import { RecipeTile } from './RecipeTile';
import { QueueToggle } from './TileActions';

const ORIGIN_DETAIL: Record<RecipeLibraryItem['origin'], string | null> = { mine: null, public: 'Recette publique', catalog: 'Catalogue' };

/** La ligne d'une carte : l'origine (sinon les portions) et ce qui reste à vérifier, comme la carte actuelle. */
function itemDetail(item: RecipeLibraryItem): string {
  const parts = [
    ORIGIN_DETAIL[item.origin] ?? (item.servings ? `${item.servings} ${item.servings > 1 ? 'personnes' : 'personne'}` : 'Portions à vérifier'),
    item.duration_minutes == null ? 'Durée à vérifier' : null,
  ];
  return parts.filter(Boolean).join(' · ');
}
const SKELETON_CARDS = 6;


interface LibraryResultsProps {
  title: string;
  library: ReturnType<typeof useRecipeLibrary>;
  /** Le texte vide selon ce qui est appliqué (recherche, filtres, rien). */
  emptyText: string;
  searching: boolean;
  onClearSearch: () => void;
  onShowHidden: () => void;
  onOpen: (anchor: string) => void;
  /** « Enregistrer dans mes recettes », pour une recette du catalogue pas encore enregistrée. */
  onSave: (item: RecipeLibraryItem) => void;
  saving: boolean;
}

/**
 * La bibliothèque lue au serveur (V11-03), en grille de photos : le compte, les recettes masquées faute
 * d'information, les erreurs avec « Réessayer », puis « Voir plus » page par page.
 */
export const LibraryResults = forwardRef<HTMLParagraphElement, LibraryResultsProps>(function LibraryResults(
  { title, library, emptyText, searching, onClearSearch, onShowHidden, onOpen, onSave, saving }, countRef,
) {
  const pages = library.data?.pages ?? [], items = pages.flatMap(page => page.items);
  // Un curseur est refusé dès que la liste change (409) : chaque page acceptée porte le même total.
  const total = pages[0]?.total ?? 0;
  const hidden = pages[0]?.hidden_unknown, hiddenCount = hidden?.count ?? 0;
  const failed = library.isError && !library.stale && !library.isFetchNextPageError;

  let body;
  if (library.isPending) {
    body = (
      <div role="status" className="grid grid-cols-2 gap-x-3 gap-y-5 px-4 sm:grid-cols-3">
        {Array.from({ length: SKELETON_CARDS }, (_, index) => <div key={index} className="aspect-[4/5] animate-pulse rounded-[24px] bg-canvas motion-reduce:animate-none" />)}
        <span className="sr-only">Chargement des recettes…</span>
      </div>
    );
  } else if (failed && !items.length) {
    body = null;
  } else if (!items.length) {
    body = (
      <div className="mx-4 flex flex-col items-center gap-2 rounded-[28px] bg-canvas px-6 py-8 text-center">
        <Emoji name="plate" size={52} />
        <p className="mt-1 text-k16 font-semibold text-ink">{emptyText}</p>
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          {searching && <Pressable onClick={onClearSearch} className="h-11 rounded-full bg-elevated px-4 text-k14 font-semibold text-ink">Retirer la recherche</Pressable>}
          <Link to="/kitchen/recipes?tab=import" className="inline-flex h-11 items-center rounded-full bg-ink px-4 text-k14 font-semibold text-page">Ajouter une recette</Link>
        </div>
      </div>
    );
  } else {
    body = (
      <ul aria-label="Bibliothèque de recettes" aria-busy={library.isPlaceholderData} className="grid grid-cols-2 gap-x-3 gap-y-5 px-4 sm:grid-cols-3">
        {items.map((item, index) => (
          <li key={libraryAnchor(item)} id={libraryAnchor(item)}>
            <RecipeTile reference={item.reference} name={item.name} imageUrl={item.image} minutes={item.duration_minutes} detail={itemDetail(item)}
              warning={item.diet_status === 'verify' ? 'Ingrédients à vérifier pour ce régime' : undefined}
              action={<QueueToggle recipe={item.reference} queuedAs={item.queue_reference} name={item.name} />}
              anchor={libraryAnchor(item)} onOpen={onOpen} priority={index === 0} />
            {item.can_save && (
              <Pressable onClick={() => onSave(item)} disabled={saving} aria-label={`Enregistrer dans mes recettes : ${item.name}`}
                className="mt-2 h-11 w-full rounded-full bg-canvas text-k14 font-semibold text-ink disabled:opacity-60">
                Enregistrer
              </Pressable>
            )}
          </li>
        ))}
      </ul>
    );
  }

  return (
    <section aria-labelledby="recipes-library" className="mt-9">
      <div className="flex items-baseline justify-between gap-3 px-5 pb-3">
        <h2 id="recipes-library" className="text-k20 font-bold tracking-[-0.02em] text-ink">{title}</h2>
        {/* Pas de total avant une première page : une bibliothèque illisible n'a pas « 0 recette ». */}
        {pages.length > 0 && <p ref={countRef} role="status" tabIndex={-1} className="text-k14 tabular-nums text-ink-3 outline-none">{recipeCount(total)}</p>}
      </div>
      {/* Gardé dans la page, vide et caché, pour que son texte soit annoncé quand il apparaît. */}
      <div className={hiddenCount ? 'mx-4 mb-4 flex flex-wrap items-center gap-3 rounded-[20px] bg-canvas px-4 py-3' : 'sr-only'}>
        <p role="status" className="flex-1 text-k14 text-ink-2">{hidden && hiddenCount ? hiddenUnknownText(hidden) : ''}</p>
        {hiddenCount > 0 && <Pressable onClick={onShowHidden} className="h-11 rounded-full bg-elevated px-4 text-k14 font-semibold text-ink">Les afficher</Pressable>}
      </div>
      {failed && (
        <div role="alert" className="mx-4 mb-4 rounded-[22px] bg-rose p-4">
          <p className="text-k15 font-semibold text-rose-ink">
            {recipeLibraryErrorCode(library.error) === 'LIBRARY_TOO_LARGE' ? 'Ta bibliothèque dépasse ce que cet écran peut lire.' : 'Tes recettes ne peuvent pas être lues.'}
          </p>
          <Pressable onClick={() => void library.refetch()} className="mt-3 h-11 rounded-full bg-elevated px-4 text-k14 font-semibold text-ink">Réessayer</Pressable>
        </div>
      )}
      {body}
      {library.isFetchNextPageError && !library.stale && (
        <div role="alert" className="mx-4 mt-4 rounded-[22px] bg-rose p-4">
          <p className="text-k15 font-semibold text-rose-ink">Les recettes suivantes ne peuvent pas être lues.</p>
          <Pressable onClick={() => void library.fetchNextPage()} className="mt-3 h-11 rounded-full bg-elevated px-4 text-k14 font-semibold text-ink">Réessayer</Pressable>
        </div>
      )}
      {library.hasNextPage && !library.isFetchNextPageError && (
        <div className="mt-6 px-4">
          <Pressable onClick={() => void library.fetchNextPage()} disabled={library.isFetchingNextPage}
            className="h-12 w-full rounded-full bg-canvas text-k15 font-bold text-ink disabled:opacity-60">
            {library.isFetchingNextPage ? 'Chargement…' : 'Voir plus de recettes'}
          </Pressable>
        </div>
      )}
    </section>
  );
});
