/**
 * The recipe search of « Ajouter une recette » in Menus (PRP-234 PR2), shared by the current dialog and
 * the new interface's sheet (refonte 2026-12-10). Moved from AddRecipeToMenuDialog without change: the
 * user's library, searched as typed after a pause, reset each time the slot opens.
 */
import { useEffect, useState } from 'react';
import type { useMealPlanningRecipes } from '@/hooks/useMealPlanningRecipes';
import type { MenuMealType } from '@/hooks/useWeeklyMenu';

/** The slot a recipe is added to: Monday = 0. */
export interface MenuSlot {
  day_of_week: number;
  meal_type: MenuMealType;
  day_label: string;
  meal_label: string;
}

export interface SearchableRecipe {
  id: string;
  name: string;
  prep_time?: number | null;
  cook_time?: number | null;
  servings?: number | null;
  image_url?: string | null;
}

// PRP-234 PR2 — debounce search input to avoid flooding Supabase
// on every keystroke. 300ms feels responsive without being chatty.
function useDebounce<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState<T>(value);
  useEffect(() => {
    const handle = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(handle);
  }, [value, delay]);
  return debounced;
}

function toSearchable(raw: unknown): SearchableRecipe | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<SearchableRecipe>;
  if (typeof r.id !== 'string' || typeof r.name !== 'string') return null;
  return {
    id: r.id,
    name: r.name,
    prep_time: r.prep_time ?? null,
    cook_time: r.cook_time ?? null,
    servings: r.servings ?? null,
    image_url: r.image_url ?? null,
  };
}

interface MenuRecipeSearchOptions {
  open: boolean;
  slot: MenuSlot | null;
  initialQuery: string;
  /** The library, as useMealPlanningRecipes reads it. */
  source: Pick<ReturnType<typeof useMealPlanningRecipes>, 'searchRecipes' | 'isLoading'>;
  onSelect: (recipeId: string) => Promise<void> | void;
}

export function useMenuRecipeSearch({ open, slot, initialQuery, source, onSelect }: MenuRecipeSearchOptions) {
  const { searchRecipes, isLoading } = source;
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounce(query, 300);
  const [results, setResults] = useState<SearchableRecipe[]>([]);
  const [searchError,setSearchError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  // Reset state every time the dialog opens / slot changes.
  useEffect(() => {
    if (!open) return;
    setQuery(initialQuery);
    setResults([]);
    setHasSearched(false);
  }, [open, slot?.day_of_week, slot?.meal_type,initialQuery]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    // `useMealPlanningRecipes.searchRecipes` ne filtre pas par
    // mealType en V1 (filter shape accepté mais non appliqué côté
    // hook). On laisse l'utilisateur affiner via le champ recherche
    // — c'est le slot qu'il vient de cliquer, le contexte est connu.
    void (async () => {
      setSearchError(null);
      const raw = await searchRecipes(debouncedQuery);
      if (!active) return;
      setResults(raw.map(toSearchable).filter((r): r is SearchableRecipe => r !== null));
      setHasSearched(true);
    })().catch(error => { if (active) setSearchError(error instanceof Error ? error.message : 'Recherche impossible. Réessaie.'); });
    return () => {
      active = false;
    };
  }, [open, debouncedQuery, searchRecipes]);

  const handleSelect = async (recipeId: string) => {
    try { await onSelect(recipeId); } catch (error) { setSearchError(error instanceof Error ? error.message : 'Ajout non confirmé. Réessaie.'); }
  };

  return { query, setQuery, results, searchError, hasSearched, isLoading, handleSelect };
}
