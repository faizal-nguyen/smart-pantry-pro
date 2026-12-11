import { useId } from 'react';
import { Minus, Plus } from 'lucide-react';
import { pantryDateLabel, type StockIngredient, type StockLot } from '@smart/shared';
import type { UsedChoice, UsedReview, UsedRow } from '@/lib/cookingReview';
import { amountText } from '@/lib/cookingReviewText';
import { usedStockLine, useUsedLineEditor } from '@/components/kitchen/used/useUsedLineEditor';
import { cn } from '@/lib/utils';
import { KitchenSheet } from '../KitchenSheet';
import { Pressable } from '../Pressable';
import { SheetHeading } from '../menus/SheetParts';
import { reviewChip } from './cookingLook';

export interface ReviewLineSheetProps {
  /** La ligne corrigée et son ingrédient ; rien quand la feuille est fermée. */
  editing: { row: UsedRow; ingredient: StockIngredient } | null;
  review: UsedReview;
  lots: StockLot[];
  onSave: (index: number, choice: UsedChoice | null) => void;
  onClose: () => void;
  /** Rend le focus une fois la feuille refermée. */
  onRestoreFocus: () => void;
}

const fieldset = 'mt-5 min-w-0 space-y-3';
const legend = 'text-k15 font-bold text-ink';

/**
 * Corriger un ingrédient (V11-03 E5b, A2) : combien, pris dans quel produit, borné par ce que le stock
 * compte. Même logique que la feuille de l'écran actuel (useUsedLineEditor).
 */
export function ReviewLineSheet({ editing, review, lots, onSave, onClose, onRestoreFocus }: ReviewLineSheetProps) {
  const description = editing ? usedStockLine(editing.ingredient, lots) : undefined;
  return (
    <KitchenSheet open={!!editing} onOpenChange={open => { if (!open) onClose(); }} title={editing?.row.name ?? 'Ingrédient'} description={description}
      onCloseAutoFocus={event => { event.preventDefault(); onRestoreFocus(); }}>
      {editing && (
        <div className="overflow-y-auto px-5 pb-8 pt-5">
          <SheetHeading title={editing.row.name} description={description} />
          <LineEditor key={editing.row.index} row={editing.row} ingredient={editing.ingredient} review={review} lots={lots}
            onSave={(index, choice) => { onSave(index, choice); onClose(); }} onCancel={onClose} />
        </div>
      )}
    </KitchenSheet>
  );
}

function LotOption({ lot, name, checked, onPick }: { lot: StockLot; name: string; checked: boolean; onPick: () => void }) {
  return (
    <label className="flex min-h-[52px] cursor-pointer items-center gap-3 rounded-[18px] px-3 py-2 has-[:checked]:bg-canvas has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ink/40">
      <input type="radio" name={name} checked={checked} onChange={onPick} className="size-5 shrink-0 accent-[#0b0b0f]" />
      <span className="min-w-0 text-k15">
        <strong className="font-semibold text-ink">{lot.product_name}</strong>
        <span className="text-ink-3"> · {amountText(lot.quantity, lot.unit)}{lot.expiry_date ? `, ${pantryDateLabel(lot.expiry_date)}` : ''}</span>
      </span>
    </label>
  );
}

interface LineEditorProps {
  row: UsedRow; ingredient: StockIngredient; review: UsedReview; lots: StockLot[];
  onSave: (index: number, choice: UsedChoice | null) => void;
  onCancel: () => void;
}

function LineEditor({ row, ingredient, review, lots, onSave, onCancel }: LineEditorProps) {
  const radios = useId();
  const e = useUsedLineEditor({ row, ingredient, review, lots, onSave });
  const side = 'grid size-11 shrink-0 place-items-center rounded-full bg-elevated text-ink shadow-card disabled:opacity-40';
  return (
    <>
      <fieldset className={fieldset}>
        <legend className={legend}>Utilisé pour ce repas</legend>
        <div className="flex flex-wrap gap-2 pt-2">
          {e.shortcuts.map(shortcut => (
            <button key={shortcut.label} type="button" aria-pressed={shortcut.pressed} onClick={shortcut.apply} className={reviewChip(shortcut.pressed)}>{shortcut.label}</button>
          ))}
        </div>
        <div className="flex items-center gap-2 rounded-[24px] bg-canvas p-2">
          <Pressable aria-label={`Moins ${amountText(e.step, e.unit)}`} disabled={!e.canLess} onClick={e.less} scale={0.9} className={side}>
            <Minus className="size-5" strokeWidth={2.6} aria-hidden="true" />
          </Pressable>
          <div className="flex min-w-0 flex-1 items-center justify-center gap-2">
            <input inputMode="decimal" aria-label={`Quantité utilisée de ${row.name}`} value={e.text} aria-invalid={e.quantity == null || e.over ? true : undefined}
              onChange={event => e.setText(event.target.value)}
              className="h-12 w-24 min-w-0 rounded-[14px] bg-elevated text-center text-k20 font-bold text-ink shadow-card outline-none focus-visible:ring-2 focus-visible:ring-ink/40 aria-[invalid]:ring-2 aria-[invalid]:ring-rose-ink/50" />
            {e.units.length > 1
              ? <select aria-label="Unité" value={e.unit} onChange={event => e.changeUnit(event.target.value)}
                className="h-12 rounded-[14px] bg-elevated px-2 text-k16 font-semibold text-ink shadow-card outline-none focus-visible:ring-2 focus-visible:ring-ink/40">
                {e.units.map(option => <option key={option} value={option}>{option}</option>)}
              </select>
              : <span className="text-k16 font-semibold text-ink-2">{e.unit}</span>}
          </div>
          <Pressable aria-label={`Plus ${amountText(e.step, e.unit)}`} disabled={!e.canMore} onClick={e.more} scale={0.9} className={side}>
            <Plus className="size-5" strokeWidth={2.6} aria-hidden="true" />
          </Pressable>
        </div>
        <p role="status" className={cn('text-k14 font-semibold', e.over ? 'text-rose-ink' : 'text-ink-2')}>{e.status}</p>
      </fieldset>
      <fieldset className={fieldset}>
        <legend className={legend}>Pris dans quel produit ?</legend>
        <div className="pt-1">
          {e.related.length > 1 && (
            <label className="flex min-h-[52px] cursor-pointer items-center gap-3 rounded-[18px] px-3 py-2 has-[:checked]:bg-canvas has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ink/40">
              <input type="radio" name={radios} checked={e.lotId === ''} onChange={() => e.pickLot('')} className="size-5 shrink-0 accent-[#0b0b0f]" />
              <span className="text-k15 text-ink">Le plus proche de sa date d’abord</span>
            </label>
          )}
          {e.related.map(lot => <LotOption key={lot.id} lot={lot} name={radios} checked={e.lotId === lot.id} onPick={() => e.pickLot(lot.id)} />)}
        </div>
        {e.related.length > 0 && <p className="text-k13 text-ink-3">Seulement les produits proches de « {row.name} ».</p>}
        {e.searching ? (
          <>
            <input type="search" aria-label="Chercher un produit du stock" placeholder="Chercher dans ton stock" value={e.query} onChange={event => e.setQuery(event.target.value)}
              className="h-12 w-full rounded-[16px] bg-canvas px-4 text-k16 text-ink outline-none placeholder:text-ink-3 focus-visible:ring-2 focus-visible:ring-ink/40" />
            <div>{e.others.map(lot => <LotOption key={lot.id} lot={lot} name={radios} checked={e.lotId === lot.id} onPick={() => e.pickLot(lot.id)} />)}</div>
            {e.query.trim() && !e.others.length && <p className="text-k14 text-ink-3">Aucun produit de ton stock ne correspond.</p>}
          </>
        ) : (
          <button type="button" onClick={e.openSearch} className="min-h-11 rounded-full px-1 text-k15 font-semibold text-ink underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ink/40">
            Autre produit du stock…
          </button>
        )}
      </fieldset>
      <div className="mt-6 grid gap-2">
        <Pressable onClick={e.save} disabled={!e.ready} className="h-14 rounded-full bg-ink text-k16 font-bold text-page disabled:opacity-40">Valider</Pressable>
        <Pressable onClick={onCancel} className="h-12 rounded-full bg-canvas text-k16 font-semibold text-ink">Annuler</Pressable>
      </div>
    </>
  );
}
