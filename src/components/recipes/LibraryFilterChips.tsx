import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { LibraryFilterChip } from './libraryFilterLabels';

interface LibraryFilterChipsProps {
  chips: readonly LibraryFilterChip[];
  onRemove: (keys: readonly string[]) => void;
  /** Removes every filter, but keeps the search and the origin. */
  onClear: () => void;
  /** Called when the last chip goes: the focus needs somewhere to land. */
  onFocusLost: () => void;
}

/**
 * V11-03 E2: one chip per active filter, each removable; the ingredient is one of them.
 * A removed chip hands its focus to the next one, or to `onFocusLost` once none is left.
 */
export default function LibraryFilterChips({ chips, onRemove, onClear, onFocusLost }: LibraryFilterChipsProps) {
  const listRef = useRef<HTMLUListElement>(null);
  const removing = useRef<{ keys: string[]; index: number } | null>(null);
  // Runs after each render: the chips change only once the removal has reached the URL.
  useEffect(() => {
    const pending = removing.current;
    if (!pending || chips.some(chip => pending.keys.includes(chip.key))) return;
    removing.current = null;
    const buttons = listRef.current?.querySelectorAll<HTMLButtonElement>('button') ?? [];
    const next = buttons[Math.min(pending.index, buttons.length - 1)];
    if (next) next.focus(); else onFocusLost();
  });
  if (!chips.length) return null;
  return <div className="kitchen-active-filters" role="group" aria-label="Filtres actifs">
    <ul ref={listRef} className="kitchen-chips">
      {chips.map((chip, index) => <li key={chip.key}>
        <button type="button" className="kitchen-chip kitchen-chip-removable" aria-label={`Retirer le filtre ${chip.label}`}
          onClick={() => { removing.current = { keys: [chip.key], index }; onRemove(chip.remove); }}>
          {chip.label}<X className="h-4 w-4" aria-hidden="true" />
        </button>
      </li>)}
    </ul>
    <Button variant="ghost" className="min-h-11" onClick={() => { removing.current = { keys: chips.map(chip => chip.key), index: 0 }; onClear(); }}>Tout retirer</Button>
  </div>;
}
