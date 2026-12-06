import { useId, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { convertQuantityFor, describeUnit, formatNumber, normalizeIngredientName, pantryDateLabel, type StockIngredient, type StockLot } from '@smart/shared';
import { availableFor, relatedLots, type UsedChoice, type UsedReview, type UsedRow } from '@/lib/cookingReview';
import { amountText } from '@/lib/cookingReviewText';
import { parseDecimalInput } from '@/lib/decimalInput';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';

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

const exact = (value: number) => Math.round(value * 1e9) / 1e9;
const round3 = (value: number) => Math.round(value * 1000) / 1000;
const typed = (value: number) => formatNumber(round3(value), { maximumFractionDigits: 3, useGrouping: false });
function convert(quantity: number, from: string | null, to: string, lot?: StockLot): number | null {
  try { return convertQuantityFor(quantity, from, to, lot?.packaging); } catch { return null; }
}
const SIBLINGS: Record<string, string[]> = { mass: ['g', 'kg'], volume: ['ml', 'cl', 'l'] };
/** The ingredient's unit, the lot's, and their kin (g and kg; ml, cl and l) that the lot converts to: never free text. */
function unitOptions(ingredientUnit: string | null, lot: StockLot | undefined): string[] {
  const seeds = [ingredientUnit, lot?.unit].filter((unit): unit is string => !!unit?.trim());
  const candidates = [...seeds, ...seeds.flatMap(unit => SIBLINGS[describeUnit(unit)?.dimension ?? ''] ?? [])];
  const unique = candidates.filter((unit, index) => candidates.findIndex(other =>
    (describeUnit(other)?.unit ?? normalizeIngredientName(other)) === (describeUnit(unit)?.unit ?? normalizeIngredientName(unit))) === index);
  return lot ? unique.filter(unit => convert(1, unit, lot.unit ?? '', lot) !== null) : unique;
}
const STEPS: Record<string, number> = { g: 10, kg: 0.1, mg: 100, ml: 10, cl: 1, dl: 0.5, l: 0.1, 'c. a soupe': 1, 'c. a cafe': 1, piece: 0.5 };
/** g and ml by 10, kg and l by 0,1, cl by 1, pieces by half, packagings by quarters. */
const stepFor = (unit: string) => STEPS[describeUnit(unit)?.unit ?? ''] ?? 0.25;

function LotRadio({ lot, name, checked, onPick }: { lot: StockLot; name: string; checked: boolean; onPick: () => void }) {
  return <label className="kitchen-used-option">
    <input type="radio" name={name} checked={checked} onChange={onPick} />
    <span><strong>{lot.product_name}</strong><span className="text-muted-foreground"> · {amountText(lot.quantity, lot.unit)}{lot.expiry_date ? `, ${pantryDateLabel(lot.expiry_date)}` : ''}</span></span>
  </label>;
}

function initialState(row: UsedRow, related: StockLot[]) {
  const choice = row.choice;
  const lot = choice?.kind === 'amount' ? choice.lot ?? '' : choice?.kind === 'left' ? choice.lot
    : row.lines.length === 1 ? row.lines[0].lot.id : related.length === 1 ? related[0].id : '';
  return { lot, choice };
}

/** V11-03 E5b (A2): one ingredient corrected: how much, from which product; bounded by what the stock holds. */
function LineEditor({ row, ingredient, review, lots, onSave }: Omit<UsedLineSheetProps, 'editing' | 'onClose' | 'onRestoreFocus'> & { row: UsedRow; ingredient: StockIngredient }) {
  const radios = useId();
  const related = relatedLots(ingredient, lots);
  const start = initialState(row, related);
  const [lotId, setLotId] = useState(start.lot);
  const [searching, setSearching] = useState(related.length === 0);
  const [query, setQuery] = useState('');
  const selected = lotId ? lots.find(lot => lot.id === lotId) : undefined;
  const pool = selected ? [selected] : related;
  const units = unitOptions(row.unit, selected ?? related[0]);
  const [unitState, setUnit] = useState(() => {
    const choice = start.choice;
    return choice?.kind === 'amount' && units.includes(choice.unit) ? choice.unit : row.unit && units.includes(row.unit) ? row.unit : units[0] ?? '';
  });
  const unit = units.includes(unitState) ? unitState : units[0] ?? '';
  const [text, setText] = useState(() => {
    const choice = start.choice;
    if (choice?.kind === 'none') return '0';
    if (choice?.kind === 'amount') return typed(choice.quantity);
    if (row.lines.length) return typed(row.lines.reduce((sum, line) => sum + (convert(line.taken, line.lot.unit, unit, line.lot) ?? 0), 0));
    return row.quantity != null && unit === row.unit ? typed(row.quantity) : '';
  });
  const quantity = parseDecimalInput(text);
  const available = round3(pool.reduce((sum, lot) => sum + (convert(availableFor(review, row.index, lot), lot.unit, unit, lot) ?? 0), 0));
  const over = quantity != null && quantity > available + 1e-9;
  const step = stepFor(unit);
  const ready = quantity != null && !over && !!unit && (quantity === 0 || pool.length > 0);
  const others = lots.filter(lot => lot.quantity > 0 && !related.some(item => item.id === lot.id)
    && (lot.id === lotId || (query.trim() && normalizeIngredientName(lot.product_name).includes(normalizeIngredientName(query))))).slice(0, 8);

  let status: string;
  if (!pool.length && quantity !== 0) status = 'Choisis le produit pris dans ton stock.';
  else if (quantity == null) status = 'Indique la quantité utilisée.';
  else if (over) status = `Ton stock n’en compte que ${amountText(available, unit)}.`;
  else if (quantity === 0) status = 'Je n’y touche pas.';
  else if (selected) status = `Il te restera ${amountText(Math.max(0, exact(availableFor(review, row.index, selected) - (convert(quantity, unit, selected.unit ?? '', selected) ?? 0))), selected.unit)}.`;
  else status = `Il te restera ${amountText(round3(available - quantity), unit)} en tout.`;

  // Another unit: what is typed is converted, through the packaging of the lot; dropped when it cannot be.
  const changeUnit = (next: string) => {
    if (quantity) { const value = convert(quantity, unit, next, selected ?? related[0]); setText(value == null ? '' : typed(value)); }
    setUnit(next);
  };
  // Another product that does not count in this unit: its own unit, and the amount asked again, never carried over.
  const pickLot = (id: string) => {
    const next = unitOptions(row.unit, (id ? lots.find(lot => lot.id === id) : undefined) ?? related[0]);
    if (!next.includes(unit)) { setUnit(next[0] ?? ''); if (quantity) setText(''); }
    setLotId(id);
  };
  const recipeChip = row.quantity != null && !!row.unit && units.includes(row.unit);
  const chip = (label: string, pressed: boolean, apply: () => void) =>
    <button type="button" className="kitchen-chip" aria-pressed={pressed} onClick={apply}>{label}</button>;
  const save = () => {
    if (!ready || quantity == null) return;
    if (quantity === 0) onSave(row.index, row.group === 'take' ? { kind: 'none' } : null);
    else onSave(row.index, { kind: 'amount', quantity, unit, ...(lotId ? { lot: lotId } : {}) });
  };

  return <div className="kitchen-used-sheet-body">
    <fieldset className="kitchen-used-fieldset">
      <legend>Utilisé pour ce repas</legend>
      <div className="kitchen-chips">
        {recipeChip && chip(`${amountText(row.quantity!, row.unit)} · la recette`, unit === row.unit && quantity === row.quantity, () => { setUnit(row.unit!); setText(typed(row.quantity!)); })}
        {pool.length > 0 && available > 0 && chip('Tout ce qui reste', quantity === available, () => setText(typed(available)))}
        {chip('Rien', quantity === 0, () => setText('0'))}
      </div>
      <div className="kitchen-used-stepper">
        <button type="button" aria-label={`Moins ${amountText(step, unit)}`} disabled={!quantity} onClick={() => setText(typed(Math.max(0, exact((quantity ?? 0) - step))))}><Minus aria-hidden="true" className="h-5 w-5" /></button>
        <div className="kitchen-used-amount">
          <input inputMode="decimal" aria-label={`Quantité utilisée de ${row.name}`} value={text} aria-invalid={quantity == null || over ? true : undefined} onChange={event => setText(event.target.value)} />
          {units.length > 1
            ? <select aria-label="Unité" value={unit} onChange={event => changeUnit(event.target.value)}>
              {units.map(option => <option key={option} value={option}>{option}</option>)}
            </select>
            : <span className="kitchen-used-unit">{unit}</span>}
        </div>
        <button type="button" aria-label={`Plus ${amountText(step, unit)}`} disabled={quantity != null && quantity >= available}
          onClick={() => setText(typed(Math.min(available, exact((quantity ?? 0) + step))))}><Plus aria-hidden="true" className="h-5 w-5" /></button>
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
      </> : <button type="button" className="kitchen-used-link" onClick={() => setSearching(true)}>Autre produit du stock…</button>}
    </fieldset>
    <Button className="kitchen-used-confirm" disabled={!ready} onClick={save}>Valider</Button>
  </div>;
}

export default function UsedLineSheet({ editing, review, lots, onSave, onClose, onRestoreFocus }: UsedLineSheetProps) {
  const related = editing ? relatedLots(editing.ingredient, lots) : [];
  return <Sheet open={!!editing} onOpenChange={open => { if (!open) onClose(); }}>
    <SheetContent side="bottom" className="kitchen-used-sheet" onCloseAutoFocus={event => { event.preventDefault(); onRestoreFocus(); }}>
      {editing && <>
        <SheetHeader className="text-left">
          <SheetTitle className="kitchen-used-sheet-title">{editing.row.name}</SheetTitle>
          <SheetDescription>{related.length ? `Dans ton stock : ${related.map(lot => amountText(lot.quantity, lot.unit)).join(' + ')}` : 'Pas dans ton stock sous ce nom.'}</SheetDescription>
        </SheetHeader>
        <LineEditor key={editing.row.index} row={editing.row} ingredient={editing.ingredient} review={review} lots={lots}
          onSave={(index, choice) => { onSave(index, choice); onClose(); }} />
      </>}
    </SheetContent>
  </Sheet>;
}
