import { useId, useState } from 'react';
import { LIBRARY_PROTEINS, cuisineLabel } from '@smart/shared';
import { DIET_LABELS, DIFFICULTY_LABELS, MEAL_LABELS, PROTEIN_LABELS, TIME_LABELS, recipeCount } from '@/components/recipes/libraryFilterLabels';
import {
  LIBRARY_DIETS, LIBRARY_DIFFICULTIES, LIBRARY_MEALS, LIBRARY_TIMES, libraryQueryFromParams, readLibraryFilterDraft, writeLibraryFilterDraft,
  type LibraryFilterDraft,
} from '@/components/recipes/libraryFilterParams';
import { useRecipeLibraryCount } from '@/hooks/useRecipeLibrary';
import { cn } from '@/lib/utils';
import { KitchenSheet } from '../KitchenSheet';
import { Pressable } from '../Pressable';

type CuisineOption = { key: string; label: string };

interface LibraryFiltersSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  params: URLSearchParams;
  /** La recherche affichée, pour que le compte corresponde à la liste. */
  searched: string;
  cuisines: readonly CuisineOption[];
  onApply: (draft: LibraryFilterDraft) => void;
  /** Où rendre le focus à la fermeture (la feuille s'ouvre sans déclencheur Radix). */
  onCloseAutoFocus?: (event: Event) => void;
}

/**
 * Les filtres de la bibliothèque (V11-03 E2) dans une feuille : un choix par groupe, touché de nouveau
 * pour le retirer. Les choix restent un brouillon ; « Voir n recettes » les applique, fermer les oublie.
 */
export function LibraryFiltersSheet({ open, onOpenChange, onCloseAutoFocus, ...body }: LibraryFiltersSheetProps) {
  return (
    <KitchenSheet open={open} onOpenChange={onOpenChange} onCloseAutoFocus={onCloseAutoFocus} title="Filtres" description="Un choix par groupe. Touche-le de nouveau pour le retirer.">
      {/* Montée à chaque ouverture : le brouillon part de ce qui est appliqué. */}
      {open && <FiltersBody {...body} />}
    </KitchenSheet>
  );
}

function FiltersBody({ params, searched, cuisines, onApply }: Omit<LibraryFiltersSheetProps, 'open' | 'onOpenChange' | 'onCloseAutoFocus'>) {
  const [draft, setDraft] = useState<LibraryFilterDraft>(() => readLibraryFilterDraft(params));
  const total = useRecipeLibraryCount(libraryQueryFromParams(writeLibraryFilterDraft(params, draft), searched), true);
  const set = <K extends keyof LibraryFilterDraft>(key: K, next: LibraryFilterDraft[K]) => setDraft(value => ({ ...value, [key]: value[key] === next ? undefined : next }));
  const cuisineId = useId();
  // Une cuisine nommée par un lien mais absente de la liste reste visible, pour pouvoir la retirer.
  const options = draft.cuisine && !cuisines.some(option => option.key === draft.cuisine) ? [...cuisines, { key: draft.cuisine, label: cuisineLabel(draft.cuisine) }] : cuisines;
  return (
    <div className="flex min-h-0 flex-col">
      <div className="overflow-y-auto px-5 pb-4 pt-4">
        <p aria-hidden="true" className="text-k24 font-extrabold tracking-[-0.03em] text-ink">Filtres</p>
        <ChipGroup title="Temps total, au plus" options={LIBRARY_TIMES.map(time => [time, TIME_LABELS[time]])} selected={draft.time} onSelect={time => set('time', time)} />
        <ChipGroup title="Type de repas" options={LIBRARY_MEALS.map(meal => [meal, MEAL_LABELS[meal]])} selected={draft.meal} onSelect={meal => set('meal', meal)} />
        <ChipGroup title="Difficulté" options={LIBRARY_DIFFICULTIES.map(level => [level, DIFFICULTY_LABELS[level]])} selected={draft.difficulty} onSelect={level => set('difficulty', level)} />
        <ChipGroup title="Régime" options={LIBRARY_DIETS.map(diet => [diet, DIET_LABELS[diet]])} selected={draft.diet} onSelect={diet => set('diet', diet)} />
        <ChipGroup title="Protéine" options={LIBRARY_PROTEINS.map(protein => [protein, PROTEIN_LABELS[protein]])} selected={draft.protein} onSelect={protein => set('protein', protein)} />
        <label htmlFor={cuisineId} className="mt-6 block text-k15 font-bold text-ink">Type de cuisine</label>
        <select id={cuisineId} value={draft.cuisine ?? ''} onChange={event => setDraft(value => ({ ...value, cuisine: event.target.value || undefined }))}
          className="mt-2 h-12 w-full rounded-[14px] bg-canvas px-3.5 text-k16 text-ink outline-none focus-visible:ring-2 focus-visible:ring-ink/20">
          <option value="">Toutes les cuisines</option>
          {options.map(option => <option key={option.key} value={option.key}>{option.label}</option>)}
        </select>
      </div>
      <p role="status" className="sr-only">{total === undefined ? '' : `${recipeCount(total)} avec ces filtres`}</p>
      <div className="flex gap-3 border-t border-line px-5 pb-6 pt-4">
        <Pressable onClick={() => setDraft({})} className="h-14 shrink-0 rounded-full bg-canvas px-5 text-k15 font-bold text-ink">Tout retirer</Pressable>
        <Pressable onClick={() => onApply(draft)} className="h-14 flex-1 rounded-full bg-ink px-4 text-k16 font-bold text-white">
          {total === undefined ? 'Voir les recettes' : `Voir ${recipeCount(total)}`}
        </Pressable>
      </div>
    </div>
  );
}

function ChipGroup<T extends string | number>({ title, options, selected, onSelect }: { title: string; options: [T, string][]; selected?: T; onSelect: (value: T) => void }) {
  const titleId = useId();
  return (
    <div role="group" aria-labelledby={titleId} className="mt-6">
      <p id={titleId} className="text-k15 font-bold text-ink">{title}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map(([option, label]) => {
          const on = selected === option;
          return (
            <button key={String(option)} type="button" aria-pressed={on} onClick={() => onSelect(option)}
              className={cn('min-h-11 rounded-full px-4 text-k14 font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2',
                on ? 'bg-ink text-white' : 'bg-canvas text-ink-2 hover:bg-line')}>
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
