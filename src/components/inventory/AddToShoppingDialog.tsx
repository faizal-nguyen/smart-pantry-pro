import { useState, type FormEvent } from 'react';
import { restockNeed, type SuggestionLot, type SuggestionShoppingRow } from '@smart/shared';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import UnitSelect from '@/components/shopping/UnitSelect';
import { useCalendarNow } from '@/hooks/useCalendarNow';
import type { InventoryItem } from '@/hooks/useInventory';
import { useProductSetting } from '@/hooks/useProductSetting';
import type { ShoppingItem } from '@/hooks/useShoppingList';
import { editableQuantity, typedQuantity } from '@/lib/menuShoppingReview';
import { restockNotes, suggestionAmount } from '@/lib/shoppingSuggestionText';

interface AddToShoppingDialogProps {
  /** The lot whose menu opened the dialog: its product is added. */
  item: InventoryItem;
  /** The account's lots: the product's are counted. */
  lots: InventoryItem[];
  shoppingList: ShoppingItem[];
  /** Until the list is read, what it holds cannot be deducted: nothing is proposed. */
  listState: 'loading' | 'error' | 'ready';
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Adds the product; a refusal stays in the dialog. */
  onAdd: (values: { quantity: number; unit: string }) => Promise<unknown>;
}

const toLot = (lot: InventoryItem): SuggestionLot => ({ product_id: lot.product_id, quantity: Number(lot.quantity), unit: lot.unit ?? null,
  unit_type: lot.product?.unit_type ?? null, expiry_date: lot.expiry_date ?? null, date_kind: lot.date_kind ?? 'unknown',
  quantity_quality: lot.quantity_quality ?? 'unknown', created_at: lot.created_at ?? null });
const toRow = (row: ShoppingItem): SuggestionShoppingRow => ({ product_id: row.product_id, quantity: Number(row.quantity), unit: row.unit ?? null,
  unit_type: row.product?.unit_type ?? null, is_purchased: row.is_purchased });

/**
 * V11-05 E7 — « Ajouter aux courses » from « Mon stock »: with a threshold, the deficit the restock
 * would propose is filled in, what the list already holds deducted (D5); otherwise the quantity is
 * asked, in the lot's unit. The product of the lot is added by its id (origin stock_row).
 */
export default function AddToShoppingDialog({ item, lots, shoppingList, listState, open, onOpenChange, onAdd }: AddToShoppingDialogProps) {
  const setting = useProductSetting(item.product_id), now = useCalendarNow();
  const name = item.product?.name ?? 'Produit';
  const saved = setting.setting;
  const need = saved ? restockNeed({ setting: { product_id: item.product_id, product_name: name, unit_type: item.product?.unit_type ?? null,
    is_staple: saved.is_staple, min_quantity: saved.min_quantity, min_unit: saved.min_unit }, lots: lots.map(toLot), shopping: shoppingList.map(toRow), now }) : null;
  const defaults = {
    quantity: listState === 'ready' && need?.proposed && need.proposed > 0 ? editableQuantity(need.proposed) : '',
    // The threshold's unit; for a staple without one, the unit its proposed amount is in.
    unit: need?.threshold?.unit ?? (need?.kind === 'missing' ? need.unit : null) ?? item.unit ?? item.product?.unit_type ?? '',
  };
  // Until the user types, the fields follow the setting (it may be read after the dialog opened).
  const [draft, setDraft] = useState<{ quantity: string; unit: string } | null>(null);
  const values = draft ?? defaults;
  const [error, setError] = useState<string | null>(null), [saving, setSaving] = useState(false);

  const hint = (() => {
    if (listState === 'loading') return 'Lecture de ta liste de courses…';
    if (listState === 'error') return 'Ta liste n’a pas pu être lue : indique la quantité à acheter.';
    if (!need?.threshold) return 'Indique la quantité à acheter.';
    const unit = need.threshold.unit, keep = suggestionAmount(need.threshold.quantity, unit);
    if (need.kind === 'enough') return `Il en reste assez : ${suggestionAmount(need.counted ?? 0, unit)} pour ${keep} à garder.`;
    if (need.kind === 'verify') return need.reason === 'past_date' ? 'Date dépassée : vérifie ce qu’il en reste dans ton stock.'
      : `Quantité à vérifier : ton stock n’est pas compté en ${unit}.`;
    const left = need.counted ? `Il en reste ${suggestionAmount(need.counted, unit)} sur ${keep}` : `Il n’en reste plus (à garder : ${suggestionAmount(need.threshold.quantity, unit)})`;
    const other = need.listedOther ? ' (une ligne dans une autre unité n’est pas déduite)' : '';
    return need.listed > 0 ? `${left} ; déjà ${suggestionAmount(need.listed, unit)} sur la liste${other}.` : `${left}${other}.`;
  })();

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    const quantity = typedQuantity(values.quantity), unit = values.unit.trim();
    if (quantity === null) { setError('Indique une quantité positive.'); return; }
    if (!unit) { setError('Indique l’unité.'); return; }
    setSaving(true); setError(null);
    try { await onAdd({ quantity, unit }); onOpenChange(false); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Ajout non confirmé.'); }
    finally { setSaving(false); }
  };

  return <Dialog open={open} onOpenChange={value => { if (!saving) onOpenChange(value); }}>
    <DialogContent className="routine-dialog sm:max-w-md">
      <DialogHeader>
        <DialogTitle>Ajouter aux courses</DialogTitle>
        <DialogDescription>{name}</DialogDescription>
      </DialogHeader>
      <form className="space-y-4" onSubmit={event => void submit(event)}>
        {/* Always there, so that the field it describes never points to nothing. */}
        <div id="add-to-shopping-hint" className="space-y-1">
          {setting.isLoading ? <p role="status" className="text-sm text-muted-foreground">Lecture du réglage du produit…</p> : <>
            <p className="text-sm">{hint}</p>
            {need && listState === 'ready' && restockNotes(need).map(note => <p key={note} className="text-xs italic text-muted-foreground">{note}</p>)}
          </>}
        </div>
        <div className="grid grid-cols-2 items-start gap-3">
          <label className="text-sm space-y-1">Quantité à acheter
            <Input className="h-11" inputMode="decimal" autoFocus value={values.quantity} disabled={saving} aria-invalid={!!error}
              aria-describedby={error ? 'add-to-shopping-hint add-to-shopping-error' : 'add-to-shopping-hint'}
              onChange={event => { setDraft({ ...values, quantity: event.target.value }); setError(null); }} />
          </label>
          <UnitSelect id="add-to-shopping-unit" label="Unité" value={values.unit} disabled={saving}
            onChange={unit => { setDraft({ ...values, unit }); setError(null); }} />
        </div>
        {error && <p id="add-to-shopping-error" role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="routine-dialog-footer"><Button type="submit" className="min-h-11 w-full" disabled={saving}>
          {saving ? 'Ajout en cours…' : 'Ajouter aux courses'}
        </Button></div>
      </form>
    </DialogContent>
  </Dialog>;
}
