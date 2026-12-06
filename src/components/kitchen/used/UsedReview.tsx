import { useState } from 'react';
import type { StockIngredient, StockLot } from '@smart/shared';
import type { AskRow, NoneRow, TakeRow, UsedChoice, UsedReview as Review } from '@/lib/cookingReview';
import UsedTakeList from './UsedTakeList';
import UsedAskCard from './UsedAskCard';
import UsedNoneList from './UsedNoneList';
import UsedLineSheet from './UsedLineSheet';

interface UsedReviewProps {
  review: Review;
  ingredients: StockIngredient[];
  lots: StockLot[];
  onChoice: (index: number, choice: UsedChoice | null) => void;
  onPackagingSaved: (notice: string) => void;
}

/**
 * V11-03 E5b (piste A, gauges of B): a summary already filled in, in three groups — what is taken
 * (before → after), what is to settle (a gauge, untouched by default), what takes nothing (folded).
 * Each line is corrected in a sheet; nothing blocks the confirmation.
 */
export default function UsedReview({ review, ingredients, lots, onChoice, onPackagingSaved }: UsedReviewProps) {
  const [editing, setEditing] = useState<number | null>(null);
  const [opener, setOpener] = useState<{ element: HTMLElement; name: string } | null>(null);
  const take = review.rows.filter((row): row is TakeRow => row.group === 'take');
  const ask = review.rows.filter((row): row is AskRow => row.group === 'ask');
  const none = review.rows.filter((row): row is NoneRow => row.group === 'none');
  const edit = (index: number, element: HTMLElement) => { setOpener({ element, name: review.rows.find(item => item.index === index)?.name ?? '' }); setEditing(index); };
  // Back to the button that opened the sheet, or, when the line moved to what is taken, to its « Modifier ».
  const restoreFocus = () => {
    if (!opener) return;
    const moved = Array.from(document.querySelectorAll<HTMLElement>('button[aria-label]')).find(button => button.getAttribute('aria-label') === `Modifier ${opener.name}`);
    (opener.element.isConnected ? opener.element : moved)?.focus();
  };
  const row = editing == null ? undefined : review.rows.find(item => item.index === editing);
  return <>
    {take.length > 0 ? <UsedTakeList rows={take} onEdit={edit} />
      : !ask.length && <p className="kitchen-used-empty">Rien à retirer de ton stock.</p>}
    {ask.map(item => <UsedAskCard key={item.index} row={item} onChoice={onChoice} onEdit={edit} onPackagingSaved={onPackagingSaved} />)}
    {none.length > 0 && <UsedNoneList rows={none} canSubstitute={lots.some(lot => lot.quantity > 0)} onEdit={edit} />}
    <UsedLineSheet editing={row && ingredients[row.index] ? { row, ingredient: ingredients[row.index] } : null} review={review} lots={lots}
      onSave={onChoice} onClose={() => setEditing(null)} onRestoreFocus={restoreFocus} />
  </>;
}
