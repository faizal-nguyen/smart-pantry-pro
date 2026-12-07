import { useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useRecipeLibraryCount } from '@/hooks/useRecipeLibrary';
import LibraryFilterGroups from './LibraryFilterGroups';
import { recipeCount } from './libraryFilterLabels';
import { activeFilterCount, libraryQueryFromParams, readLibraryFilterDraft, writeLibraryFilterDraft, type LibraryFilterDraft } from './libraryFilterParams';

type CuisineOption = { key: string; label: string };
interface LibraryFilterSheetProps {
  params: URLSearchParams;
  /** The search the list shows, so that the count matches it. */
  searched: string;
  cuisines: readonly CuisineOption[];
  onApply: (draft: LibraryFilterDraft) => void;
}

/**
 * V11-03 E2, under 900 px: the « Filtres » button and its sheet. The choices stay a draft; « Voir n
 * recettes » applies them and closes. The grabber, X and Escape close without applying, as « Annuler » on iOS.
 */
export default function LibraryFilterSheet({ params, searched, cuisines, onApply }: LibraryFilterSheetProps) {
  const [open, setOpen] = useState(false);
  const count = activeFilterCount(params);
  return <Dialog open={open} onOpenChange={setOpen}>
    <DialogTrigger asChild>
      <Button variant="outline" className="min-h-11 kitchen-filter-trigger" aria-label={count > 0 ? `Filtres, ${count} ${count === 1 ? 'actif' : 'actifs'}` : undefined}>
        <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />Filtres
        {count > 0 && <span className="kitchen-filter-count" aria-hidden="true">{count}</span>}
      </Button>
    </DialogTrigger>
    <DialogContent className="routine-dialog kitchen-filter-sheet" presentation="sheet" expandable>
      {/* Mounted at each opening: the draft starts from what is applied. */}
      <FilterSheetBody params={params} searched={searched} cuisines={cuisines} onApply={draft => { onApply(draft); setOpen(false); }} />
    </DialogContent>
  </Dialog>;
}

function FilterSheetBody({ params, searched, cuisines, onApply }: LibraryFilterSheetProps) {
  const [draft, setDraft] = useState<LibraryFilterDraft>(() => readLibraryFilterDraft(params));
  const total = useRecipeLibraryCount(libraryQueryFromParams(writeLibraryFilterDraft(params, draft), searched), true);
  return <>
    <DialogHeader>
      <DialogTitle>Filtres</DialogTitle>
      <DialogDescription>Un choix par groupe. Touche-le de nouveau pour le retirer.</DialogDescription>
    </DialogHeader>
    <LibraryFilterGroups value={draft} onChange={setDraft} cuisines={cuisines} />
    <p role="status" className="sr-only">{total === undefined ? '' : `${recipeCount(total)} avec ces filtres`}</p>
    <div className="routine-dialog-footer kitchen-filter-footer">
      <Button variant="ghost" className="min-h-11" onClick={() => setDraft({})}>Tout retirer</Button>
      <Button className="min-h-11" onClick={() => onApply(draft)}>{total === undefined ? 'Voir les recettes' : `Voir ${recipeCount(total)}`}</Button>
    </div>
  </>;
}
