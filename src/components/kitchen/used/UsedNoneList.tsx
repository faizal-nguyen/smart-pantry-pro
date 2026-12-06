import type { NoneRow } from '@/lib/cookingReview';
import { noneText } from '@/lib/cookingReviewText';

interface UsedNoneListProps {
  rows: NoneRow[];
  /** The stock holds something: an absent ingredient can still have been taken from another product. */
  canSubstitute: boolean;
  onEdit: (index: number, opener: HTMLElement) => void;
}

/** V11-03 E5b: what the meal does not take, folded, each with its reason; never a warning. */
export default function UsedNoneList({ rows, canSubstitute, onEdit }: UsedNoneListProps) {
  return <details className="kitchen-fold kitchen-used-none">
    <summary>
      <span className="kitchen-used-none-summary">
        <span className="kitchen-fold-title">Rien à retirer · {rows.length}</span>
        <span className="kitchen-used-preview">{rows.map(row => row.name).join(', ')}</span>
      </span>
    </summary>
    <div>
      <ul className="kitchen-used-none-list">
        {rows.map(row => <li key={row.index}>
          <p><strong>{row.name}</strong> <span className="text-muted-foreground">· {noneText(row, row.reason)}</span></p>
          {row.reason !== 'water' && (row.inStock
            ? <button type="button" className="kitchen-used-link" aria-label={`Préciser ${row.name}`} onClick={event => onEdit(row.index, event.currentTarget)}>Préciser</button>
            : canSubstitute && <button type="button" className="kitchen-used-link" aria-label={`J’en ai pris dans mon stock : ${row.name}`}
              onClick={event => onEdit(row.index, event.currentTarget)}>J’en ai pris</button>)}
        </li>)}
      </ul>
    </div>
  </details>;
}
