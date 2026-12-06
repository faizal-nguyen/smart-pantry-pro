import { useId } from 'react';
import { ChevronRight } from 'lucide-react';
import { normalizeIngredientName } from '@smart/shared';
import type { TakeRow, UsedLotLine } from '@/lib/cookingReview';
import { amountText, takeText } from '@/lib/cookingReviewText';

interface UsedTakeListProps {
  rows: TakeRow[];
  onEdit: (index: number, opener: HTMLElement) => void;
}

/** « 500 g → 180 g », in the unit of the lot; read « 500 g, il restera 180 g ». */
function LotChange({ line, named }: { line: UsedLotLine; named: boolean }) {
  const unit = line.lot.unit;
  return <p className="kitchen-used-change">
    {named && <span className="kitchen-used-lot">{line.lot.product_name} · </span>}
    <span className="kitchen-used-before">{amountText(line.before, unit)}</span><span aria-hidden="true"> → </span>
    {line.after > 0 ? <><span className="sr-only">il restera </span><strong>{amountText(line.after, unit)}</strong></> : <strong>épuisé</strong>}
  </p>;
}

function packagingText(row: TakeRow): string | null {
  const lot = row.lines.find(line => line.viaPackaging && line.lot.packaging)?.lot;
  return lot?.packaging ? `1 ${lot.packaging.count_unit} = ${amountText(lot.packaging.quantity, lot.packaging.unit)}, ton conditionnement` : null;
}

/** V11-03 E5b (A1): what the meal takes from the stock, each line before → after, corrected in a sheet. */
export default function UsedTakeList({ rows, onEdit }: UsedTakeListProps) {
  const id = useId();
  return <section className="kitchen-used-group" aria-labelledby={id}>
    <div className="kitchen-used-head">
      <h3 id={id} className="kitchen-used-title">Je retire de ton stock</h3>
      <span className="kitchen-used-count">{rows.length} {rows.length > 1 ? 'produits' : 'produit'}</span>
    </div>
    <ul className="kitchen-used-list" aria-labelledby={id}>
      {rows.map(row => {
        const packaging = packagingText(row);
        const named = row.lines.length > 1 || row.lines.some(line => normalizeIngredientName(line.lot.product_name) !== normalizeIngredientName(row.name));
        return <li key={row.index} className="kitchen-used-line" data-status={row.status}>
          <div className="kitchen-used-what">
            <p className="kitchen-used-name">{row.name}</p>
            <p className="kitchen-used-detail">{takeText(row)}</p>
            {packaging && <p className="kitchen-used-detail">{packaging}</p>}
          </div>
          {row.lines.length > 0 && <div className="kitchen-used-changes">
            {row.lines.map(line => <LotChange key={line.lot.id} line={line} named={named} />)}
          </div>}
          <button type="button" className="kitchen-used-edit" aria-label={`Modifier ${row.name}`} onClick={event => onEdit(row.index, event.currentTarget)}>
            <ChevronRight aria-hidden="true" className="h-5 w-5" />
          </button>
        </li>;
      })}
    </ul>
  </section>;
}
