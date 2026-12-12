import { useState } from 'react';
import type { AskRow, NoneRow, TakeRow, UsedReview, UsedRow } from '@/lib/cookingReview';

export interface UsedReviewEditing {
  take: TakeRow[];
  ask: AskRow[];
  none: NoneRow[];
  /** The line corrected in the sheet; nothing when it is closed. */
  row: UsedRow | undefined;
  edit: (index: number, opener: HTMLElement) => void;
  close: () => void;
  /** Back to the button that opened the sheet, or, when the line moved to what is taken, to its « Modifier ». */
  restoreFocus: () => void;
}

/** The edit button of a line taken: its name, found again once the line moved. */
export const modifyLabel = (name: string): string => `Modifier ${name}`;

/**
 * V11-03 E5b — the three groups of the review (taken, to settle, nothing taken) and the line corrected
 * in a sheet: the logic of the former `UsedReview` (removed with the old interface, 2026-12-12), used by the cooking mode.
 */
export function useUsedReviewEditing(review: UsedReview): UsedReviewEditing {
  const [editing, setEditing] = useState<number | null>(null);
  const [opener, setOpener] = useState<{ element: HTMLElement; name: string } | null>(null);
  const edit = (index: number, element: HTMLElement) => { setOpener({ element, name: review.rows.find(item => item.index === index)?.name ?? '' }); setEditing(index); };
  const restoreFocus = () => {
    if (!opener) return;
    const moved = Array.from(document.querySelectorAll<HTMLElement>('button[aria-label]')).find(button => button.getAttribute('aria-label') === modifyLabel(opener.name));
    (opener.element.isConnected ? opener.element : moved)?.focus();
  };
  return {
    take: review.rows.filter((row): row is TakeRow => row.group === 'take'),
    ask: review.rows.filter((row): row is AskRow => row.group === 'ask'),
    none: review.rows.filter((row): row is NoneRow => row.group === 'none'),
    row: editing == null ? undefined : review.rows.find(item => item.index === editing),
    edit,
    close: () => setEditing(null),
    restoreFocus,
  };
}
