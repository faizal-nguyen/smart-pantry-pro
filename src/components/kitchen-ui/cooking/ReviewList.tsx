import { useId } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import type { StockIngredient, StockLot } from '@smart/shared';
import type { NoneRow, TakeRow, UsedChoice, UsedLotLine, UsedReview } from '@/lib/cookingReview';
import { amountText, noneText, takeText } from '@/lib/cookingReviewText';
import { takeLotsNamed, takePackagingText } from '@/components/kitchen/used/usedReviewLogic';
import { modifyLabel, useUsedReviewEditing } from '@/components/kitchen/used/useUsedReviewEditing';
import { Emoji } from '../Emoji';
import { emojiForProduct } from '../stock/stockLook';
import { ReviewAskCard } from './ReviewAskCard';
import { ReviewLineSheet } from './ReviewLineSheet';

export interface ReviewListProps {
  review: UsedReview;
  ingredients: StockIngredient[];
  lots: StockLot[];
  onChoice: (index: number, choice: UsedChoice | null) => void;
  onPackagingSaved: (notice: string) => void;
}

const linkButton = 'min-h-11 shrink-0 rounded-full bg-elevated px-4 text-k14 font-semibold text-ink shadow-card outline-none focus-visible:ring-2 focus-visible:ring-ink/40';

/**
 * « Ce que tu as utilisé », déjà rempli (V11-03 E5b) : ce que je retire (avant → après), ce qui est à
 * préciser (une jauge, rien par défaut), ce qui ne prend rien (replié). Chaque ligne se corrige dans une
 * feuille ; rien ne bloque la confirmation. Même logique que l'ancien écran (useUsedReviewEditing).
 */
export function ReviewList({ review, ingredients, lots, onChoice, onPackagingSaved }: ReviewListProps) {
  const { take, ask, none, row, edit, close, restoreFocus } = useUsedReviewEditing(review);
  return (
    <>
      {take.length > 0 ? <TakeGroup rows={take} onEdit={edit} />
        : !ask.length && <p className="mt-5 rounded-[22px] bg-canvas px-4 py-4 text-k15 font-semibold text-ink-2">Rien à retirer de ton stock.</p>}
      {ask.map(item => <ReviewAskCard key={item.index} row={item} onChoice={onChoice} onEdit={edit} onPackagingSaved={onPackagingSaved} />)}
      {none.length > 0 && <NoneGroup rows={none} canSubstitute={lots.some(lot => lot.quantity > 0)} onEdit={edit} />}
      <ReviewLineSheet editing={row && ingredients[row.index] ? { row, ingredient: ingredients[row.index] } : null} review={review} lots={lots}
        onSave={onChoice} onClose={close} onRestoreFocus={restoreFocus} />
    </>
  );
}

/** « 500 g → 180 g », dans l'unité du lot ; lu « 500 g, il restera 180 g ». */
export function LotChange({ line, named }: { line: UsedLotLine; named: boolean }) {
  const unit = line.lot.unit;
  return (
    <p className="mt-0.5 flex flex-wrap items-baseline gap-x-1 text-k14 tabular-nums">
      {named && <span className="text-ink-3">{line.lot.product_name} · </span>}
      <span className="text-ink-3 line-through decoration-ink/30">{amountText(line.before, unit)}</span><span aria-hidden="true" className="text-ink-3"> → </span>
      {line.after > 0 ? <><span className="sr-only">il restera </span><strong className="font-bold text-ink">{amountText(line.after, unit)}</strong></> : <strong className="font-bold text-rose-ink">épuisé</strong>}
    </p>
  );
}

function TakeGroup({ rows, onEdit }: { rows: TakeRow[]; onEdit: (index: number, opener: HTMLElement) => void }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="mt-5 rounded-[28px] bg-elevated p-2 shadow-card ring-1 ring-line">
      <div className="flex items-baseline justify-between gap-3 px-3 pb-1 pt-2">
        <h3 id={id} className="text-k16 font-bold text-ink">Je retire de ton stock</h3>
        <span className="shrink-0 text-k13 font-semibold text-ink-3">{rows.length} {rows.length > 1 ? 'produits' : 'produit'}</span>
      </div>
      <ul aria-labelledby={id}>
        {rows.map(row => {
          const packaging = takePackagingText(row);
          const named = takeLotsNamed(row);
          return (
            <li key={row.index} data-status={row.status} className="flex items-start gap-3 rounded-[20px] px-2 py-2">
              <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-canvas" aria-hidden="true">
                <Emoji name={emojiForProduct(row.name)} size={28} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="break-words text-k15 font-semibold text-ink">{row.name}</p>
                <p className="text-k13 text-ink-3">{takeText(row)}</p>
                {packaging && <p className="text-k13 text-ink-3">{packaging}</p>}
                {row.lines.map(line => <LotChange key={line.lot.id} line={line} named={named} />)}
              </div>
              <button type="button" aria-label={modifyLabel(row.name)} onClick={event => onEdit(row.index, event.currentTarget)}
                className="grid size-11 shrink-0 place-items-center rounded-full bg-canvas text-ink outline-none focus-visible:ring-2 focus-visible:ring-ink/40">
                <ChevronRight className="size-5" aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Ce que le repas ne prend pas, replié, chacun avec sa raison ; jamais un avertissement. */
function NoneGroup({ rows, canSubstitute, onEdit }: { rows: NoneRow[]; canSubstitute: boolean; onEdit: (index: number, opener: HTMLElement) => void }) {
  return (
    <details className="group mt-4 rounded-[24px] bg-canvas px-4">
      <summary className="flex min-h-[56px] cursor-pointer list-none items-center gap-3 py-2 outline-none focus-visible:ring-2 focus-visible:ring-ink/40 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">
          <span className="block text-k15 font-bold text-ink">Rien à retirer · {rows.length}</span>
          <span className="block truncate text-k13 text-ink-3">{rows.map(row => row.name).join(', ')}</span>
        </span>
        <ChevronDown className="size-5 shrink-0 text-ink-3 transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
      </summary>
      <ul className="divide-y divide-line pb-2">
        {rows.map(row => (
          <li key={row.index} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2">
            <p className="min-w-0 flex-1 text-k14"><strong className="font-semibold text-ink">{row.name}</strong> <span className="text-ink-3">· {noneText(row, row.reason)}</span></p>
            {row.reason !== 'water' && (row.inStock
              ? <button type="button" aria-label={`Préciser ${row.name}`} onClick={event => onEdit(row.index, event.currentTarget)} className={linkButton}>Préciser</button>
              : canSubstitute && <button type="button" aria-label={`J’en ai pris dans mon stock : ${row.name}`} onClick={event => onEdit(row.index, event.currentTarget)} className={linkButton}>J’en ai pris</button>)}
          </li>
        ))}
      </ul>
    </details>
  );
}
