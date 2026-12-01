import { Button } from '@/components/ui/button';

/** As adjust_inventory: one command carries 100 lots at most. */
export const BULK_MAX = 100;

interface StockSelectionBarProps {
  count: number;
  /** Lots shown with the current filters, the ones « Tout sélectionner » selects. */
  visible: number;
  onSelectAll: () => void;
  onClear: () => void;
  onMove: () => void;
  onEmpty: () => void;
  /** V11-05 E4: the chosen lots marked opened on a day. */
  onOpen: () => void;
  onDone: () => void;
}

/**
 * V11-05 E5 — the bar of the stock's selection mode, kept in view like the shopping summary.
 * Its count is a status a screen reader announces as it changes.
 */
export default function StockSelectionBar({ count, visible, onSelectAll, onClear, onMove, onEmpty, onOpen, onDone }: StockSelectionBarProps) {
  const tooMany = count > BULK_MAX;
  const ready = count > 0 && !tooMany;
  return (
    <aside className="kitchen-shopping-summary kitchen-stock-selection space-y-2" data-ready={ready} aria-label="Sélection de lots">
      <p role="status" className="font-medium">{count === 0 ? 'Aucun lot sélectionné' : `${count} ${count > 1 ? 'lots sélectionnés' : 'lot sélectionné'}`}</p>
      {tooMany && <p className="text-sm">Réduis la sélection à {BULK_MAX} lots au plus.</p>}
      <div className="flex flex-wrap gap-2">
        <Button className="min-h-11" disabled={!ready} onClick={onMove}>Déplacer…</Button>
        <Button className="min-h-11" variant="outline" disabled={!ready} onClick={onEmpty}>Marquer épuisés</Button>
        <Button className="min-h-11" variant="outline" disabled={!ready} onClick={onOpen}>Marquer ouverts…</Button>
        {count < visible
          ? <Button className="min-h-11" variant="ghost" onClick={onSelectAll}>Tout sélectionner ({visible})</Button>
          : <Button className="min-h-11" variant="ghost" onClick={onClear}>Tout désélectionner</Button>}
        <Button className="min-h-11" variant="ghost" onClick={onDone}>Terminer la sélection</Button>
      </div>
    </aside>
  );
}
