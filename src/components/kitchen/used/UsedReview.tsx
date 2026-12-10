import type { StockIngredient, StockLot } from '@smart/shared';
import type { UsedChoice, UsedReview as Review } from '@/lib/cookingReview';
import UsedTakeList from './UsedTakeList';
import UsedAskCard from './UsedAskCard';
import UsedNoneList from './UsedNoneList';
import UsedLineSheet from './UsedLineSheet';
import { useUsedReviewEditing } from './useUsedReviewEditing';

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
  const { take, ask, none, row, edit, close, restoreFocus } = useUsedReviewEditing(review);
  return <>
    {take.length > 0 ? <UsedTakeList rows={take} onEdit={edit} />
      : !ask.length && <p className="kitchen-used-empty">Rien à retirer de ton stock.</p>}
    {ask.map(item => <UsedAskCard key={item.index} row={item} onChoice={onChoice} onEdit={edit} onPackagingSaved={onPackagingSaved} />)}
    {none.length > 0 && <UsedNoneList rows={none} canSubstitute={lots.some(lot => lot.quantity > 0)} onEdit={edit} />}
    <UsedLineSheet editing={row && ingredients[row.index] ? { row, ingredient: ingredients[row.index] } : null} review={review} lots={lots}
      onSave={onChoice} onClose={close} onRestoreFocus={restoreFocus} />
  </>;
}
