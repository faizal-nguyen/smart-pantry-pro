import { Link } from 'react-router-dom';
import { Loader2, Search } from 'lucide-react';
import type { useMealPlanningRecipes } from '@/hooks/useMealPlanningRecipes';
import { useMenuRecipeSearch, type MenuSlot } from '@/hooks/useMenuRecipeSearch';
import { DishPhoto } from '../DishPhoto';
import { Emoji } from '../Emoji';
import { KitchenSheet } from '../KitchenSheet';
import { lower } from './menusLook';
import { SheetHeading } from './SheetParts';

export interface AddRecipeSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCloseAutoFocus: (event: Event) => void;
  slot: MenuSlot | null;
  /** Le nom venu d'une recette (`?recipe_name=`), cherché d'emblée. */
  initialQuery?: string;
  isAdding: boolean;
  onSelect: (recipeId: string) => Promise<void> | void;
  /** La bibliothèque, lue une fois par l'écran. */
  source: Pick<ReturnType<typeof useMealPlanningRecipes>, 'searchRecipes' | 'isLoading'>;
}

const DESCRIPTION = 'Choisis une recette de ta bibliothèque pour ce créneau.';

/**
 * PRP-234 PR2 — « Ajouter une recette », dans une feuille : la bibliothèque, cherchée au fil de la
 * frappe (useMenuRecipeSearch, partagée avec le dialogue actuel). Un appui sur une recette l'ajoute au
 * créneau ; rien ne correspond, l'import est proposé.
 */
export function AddRecipeSheet({ open, onOpenChange, onCloseAutoFocus, slot, initialQuery = '', isAdding, onSelect, source }: AddRecipeSheetProps) {
  const { query, setQuery, results, searchError, hasSearched, isLoading, handleSelect } = useMenuRecipeSearch({ open, slot, initialQuery, source, onSelect });
  const title = slot ? `Ajouter une recette — ${slot.day_label} ${lower(slot.meal_label)}` : 'Ajouter une recette au menu';
  return (
    <KitchenSheet open={open} onOpenChange={onOpenChange} onCloseAutoFocus={onCloseAutoFocus} title={title} description={DESCRIPTION} className="h-[94dvh]">
      <div className="px-5 pt-5">
        <SheetHeading title={slot ? `${slot.day_label}, ${lower(slot.meal_label)}` : 'Ajouter une recette'} description={DESCRIPTION} />
        <div className="relative mt-4">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-ink-3" strokeWidth={2.3} aria-hidden="true" />
          {/* Le champ est la raison d'être de la feuille : il prend le focus à l'ouverture, comme avant. */}
          <input type="search" autoFocus value={query} onChange={event => setQuery(event.target.value)} placeholder="Rechercher une recette…" aria-label="Rechercher une recette"
            className="h-12 w-full rounded-[14px] bg-canvas pl-10 pr-3 text-k16 text-ink outline-none placeholder:text-ink-3 focus-visible:ring-2 focus-visible:ring-ink/20" />
        </div>
        {searchError && <p role="alert" className="mt-3 rounded-[18px] bg-rose px-4 py-3 text-k14 font-semibold text-rose-ink">{searchError}</p>}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-8 pt-3">
        {isLoading ? (
          <p role="status" className="flex items-center justify-center gap-2 py-12 text-k15 text-ink-3">
            <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />Chargement…
          </p>
        ) : results.length === 0 ? hasSearched && (
          <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
            <Emoji name="plate" size={56} />
            <p className="text-k15 text-ink-3">Aucune recette ne correspond à ta recherche.</p>
            <Link to="/kitchen/recipes?tab=import" onClick={() => onOpenChange(false)}
              className="inline-flex min-h-11 items-center rounded-full bg-ink px-5 text-k15 font-semibold text-white outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2">
              Importer une recette
            </Link>
          </div>
        ) : (
          <ul role="listbox" aria-label="Résultats de recherche" className="flex flex-col gap-1">
            {results.map(recipe => {
              const totalTime = (recipe.prep_time ?? 0) + (recipe.cook_time ?? 0);
              return (
                <li key={recipe.id}>
                  <button type="button" role="option" aria-selected="false" disabled={isAdding} onClick={() => void handleSelect(recipe.id)}
                    className="flex min-h-[68px] w-full items-center gap-3 rounded-[20px] p-2 text-left outline-none transition-colors hover:bg-canvas focus-visible:bg-canvas focus-visible:ring-2 focus-visible:ring-ink disabled:opacity-60">
                    <span className="relative size-[52px] shrink-0 overflow-hidden rounded-[16px]"><DishPhoto imageUrl={recipe.image_url} fallbackSize={30} /></span>
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 text-k16 font-semibold leading-snug text-ink">{recipe.name}</span>
                      <span className="block text-k13 text-ink-3">
                        {totalTime > 0 ? `${totalTime} min` : 'Temps non renseigné'}{recipe.servings ? ` · ${recipe.servings} parts` : ''}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </KitchenSheet>
  );
}
