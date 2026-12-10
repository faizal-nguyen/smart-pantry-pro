import { useId } from 'react';
import { Minus, Plus } from 'lucide-react';
import { pantryDateLabel, type StockIngredient, type StockLot } from '@smart/shared';
import type { UsedChoice, UsedReview, UsedRow } from '@/lib/cookingReview';
import { amountText } from '@/lib/cookingReviewText';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { usedStockLine, useUsedLineEditor } from './useUsedLineEditor';

interface UsedLineSheetProps {
  /** The row corrected, with its recipe ingredient; nothing when the sheet is closed. */
  editing: { row: UsedRow; ingredient: StockIngredient } | null;
  review: UsedReview;
  lots: StockLot[];
  onSave: (index: number, choice: UsedChoice | null) => void;
  onClose: () => void;
  /** Puts the focus back once the sheet is closed. */
  onRestoreFocus: () => void;
}

function LotRadio({ lot, name, checked, onPick }: { lot: StockLot; name: string; checked: boolean; onPick: () => void }) {
  return <label className="kitchen-used-option">
    <input type="radio" name={name} checked={checked} onChange={onPick} />
    <span><strong>{lot.product_name}</strong><span className="text-muted-foreground"> · {amountText(lot.quantity, lot.unit)}{lot.expiry_date ? `, ${pantryDateLabel(lot.expiry_date)}` : ''}</span></span>
  </label>;
}

/** V11-03 E5b (A2): one ingredient corrected: how much, from which product; bounded by what the stock holds. */
function LineEditor({ row, ingredient, review, lots, onSave }: Omit<UsedLineSheetProps, 'editing' | 'onClose' | 'onRestoreFocus'> & { row: UsedRow; ingredient: StockIngredient }) {
  const radios = useId();
  const { related, lotId, pickLot, searching, openSearch, query, setQuery, others, units, unit, changeUnit, text, setText, quantity, over, step,
    ready, status, shortcuts, save, canLess, canMore, less, more } = useUsedLineEditor({ row, ingredient, review, lots, onSave });
  const chip = (label: string, pressed: boolean, apply: () => void) =>
    <button key={label} type="button" className="kitchen-chip" aria-pressed={pressed} onClick={apply}>{label}</button>;

  return <div className="kitchen-used-sheet-body">
    <fieldset className="kitchen-used-fieldset">
      <legend>Utilisé pour ce repas</legend>
      <div className="kitchen-chips">
        {shortcuts.map(shortcut => chip(shortcut.label, shortcut.pressed, shortcut.apply))}
      </div>
      <div className="kitchen-used-stepper">
        <button type="button" aria-label={`Moins ${amountText(step, unit)}`} disabled={!canLess} onClick={less}><Minus aria-hidden="true" className="h-5 w-5" /></button>
        <div className="kitchen-used-amount">
          <input inputMode="decimal" aria-label={`Quantité utilisée de ${row.name}`} value={text} aria-invalid={quantity == null || over ? true : undefined} onChange={event => setText(event.target.value)} />
          {units.length > 1
            ? <select aria-label="Unité" value={unit} onChange={event => changeUnit(event.target.value)}>
              {units.map(option => <option key={option} value={option}>{option}</option>)}
            </select>
            : <span className="kitchen-used-unit">{unit}</span>}
        </div>
        <button type="button" aria-label={`Plus ${amountText(step, unit)}`} disabled={!canMore}
          onClick={more}><Plus aria-hidden="true" className="h-5 w-5" /></button>
      </div>
      <p role="status" className="kitchen-used-result">{status}</p>
    </fieldset>
    <fieldset className="kitchen-used-fieldset">
      <legend>Pris dans quel produit ?</legend>
      {related.length > 1 && <label className="kitchen-used-option">
        <input type="radio" name={radios} checked={lotId === ''} onChange={() => pickLot('')} />
        <span>Le plus proche de sa date d’abord</span>
      </label>}
      {related.map(lot => <LotRadio key={lot.id} lot={lot} name={radios} checked={lotId === lot.id} onPick={() => pickLot(lot.id)} />)}
      {related.length > 0 && <p className="text-sm text-muted-foreground">Seulement les produits proches de « {row.name} ».</p>}
      {searching ? <>
        <input type="search" className="kitchen-used-search" aria-label="Chercher un produit du stock" placeholder="Chercher dans ton stock" value={query} onChange={event => setQuery(event.target.value)} />
        {others.map(lot => <LotRadio key={lot.id} lot={lot} name={radios} checked={lotId === lot.id} onPick={() => pickLot(lot.id)} />)}
        {query.trim() && !others.length && <p className="text-sm text-muted-foreground">Aucun produit de ton stock ne correspond.</p>}
      </> : <button type="button" className="kitchen-used-link" onClick={openSearch}>Autre produit du stock…</button>}
    </fieldset>
    <Button className="kitchen-used-confirm" disabled={!ready} onClick={save}>Valider</Button>
  </div>;
}

export default function UsedLineSheet({ editing, review, lots, onSave, onClose, onRestoreFocus }: UsedLineSheetProps) {
  return <Sheet open={!!editing} onOpenChange={open => { if (!open) onClose(); }}>
    <SheetContent side="bottom" className="kitchen-used-sheet" onCloseAutoFocus={event => { event.preventDefault(); onRestoreFocus(); }}>
      {editing && <>
        <SheetHeader className="text-left">
          <SheetTitle className="kitchen-used-sheet-title">{editing.row.name}</SheetTitle>
          <SheetDescription>{usedStockLine(editing.ingredient, lots)}</SheetDescription>
        </SheetHeader>
        <LineEditor key={editing.row.index} row={editing.row} ingredient={editing.ingredient} review={review} lots={lots}
          onSave={(index, choice) => { onSave(index, choice); onClose(); }} />
      </>}
    </SheetContent>
  </Sheet>;
}
