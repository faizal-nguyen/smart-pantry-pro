import { AlertTriangle } from 'lucide-react';
import type { ReceiptLine } from '@smart/shared';
import { checkReasons, targetValue, toTarget } from '@/components/shopping/receipt/receiptFormat';
import type { LineEdit } from '@/hooks/useReceiptReview';
import type { ShoppingItem } from '@/hooks/useShoppingList';
import { rowName, rowUnit, type ReceiptTarget, type ReviewLine } from '@/lib/receiptMatching';
import { formatShoppingQuantity } from '@/lib/shoppingChanges';
import { KitchenSheet } from '../KitchenSheet';
import { Pressable } from '../Pressable';

const fieldClass = 'h-12 w-full rounded-[14px] bg-canvas px-3.5 text-k16 text-ink outline-none placeholder:text-ink-3 focus-visible:ring-2 focus-visible:ring-ink/20 disabled:opacity-60';
const labelClass = 'mb-1.5 block text-k14 font-semibold text-ink-2';

interface ReceiptLineSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  line: ReviewLine;
  read: ReceiptLine;
  rows: ShoppingItem[];
  check: boolean;
  disabled: boolean;
  onEdit: (change: LineEdit) => void;
  onTarget: (target: ReceiptTarget) => void;
  onCloseAutoFocus?: (event: Event) => void;
}

/**
 * Une ligne du ticket à corriger : le texte imprimé, ce qu'elle devient (une ligne de la liste, un achat
 * hors liste, écartée), sa quantité, son nom et son prix. Chaque changement s'applique aussitôt à la
 * révision, comme sur l'écran actuel ; « OK » referme.
 */
export function ReceiptLineSheet({ open, onOpenChange, line, read, rows, check, disabled, onEdit, onTarget, onCloseAutoFocus }: ReceiptLineSheetProps) {
  // Un nom stable pour les lecteurs d'écran : le nom lu, quoi qu'on ait tapé depuis.
  const label = read.name ?? read.raw_text;
  const why = check ? checkReasons(line, read) : [];
  return (
    <KitchenSheet open={open} onOpenChange={onOpenChange} title={label} description={`Sur le ticket : ${read.raw_text}`} onCloseAutoFocus={onCloseAutoFocus}>
      <div className="overflow-y-auto px-5 pb-8 pt-4">
        {/* Le titre et la description de la feuille sont déjà annoncés : ces deux lignes restent visuelles. */}
        <p aria-hidden="true" className="font-mono text-k13 text-ink-3">Sur le ticket : {read.raw_text}</p>
        <p aria-hidden="true" className="mt-1 text-k26 font-extrabold tracking-[-0.03em] text-ink">{line.name || read.raw_text}</p>
        {why.length > 0 && (
          <p className="mt-3 flex items-start gap-2 rounded-[16px] bg-amber px-3.5 py-3 text-k14 font-medium text-amber-ink">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            À vérifier : {why.join(', ')}.
          </p>
        )}

        <label className="mt-5 block">
          <span className={labelClass}>Rapprocher de</span>
          <select aria-label={`Rapprocher ${label} de`} value={targetValue(line.target)} disabled={disabled}
            onChange={event => onTarget(toTarget(event.target.value))} className={fieldClass}>
            {rows.length > 0 && (
              <optgroup label="Ta liste">
                {rows.map(row => (
                  <option key={row.id} value={`list:${row.id}`}>
                    {rowName(row) || 'Produit'} · {formatShoppingQuantity(Number(row.quantity))} {rowUnit(row) ?? ''}{row.is_purchased ? ' (déjà coché)' : ''}
                  </option>
                ))}
              </optgroup>
            )}
            <option value="new">Achat hors liste</option>
            <option value="skip">Ne pas ranger</option>
          </select>
        </label>

        {line.target.kind !== 'skip' && (
          <div className="mt-4 grid grid-cols-2 gap-3">
            <label className="block">
              <span className={labelClass}>Quantité</span>
              <input inputMode="decimal" aria-label={`Quantité de ${label}`} value={line.quantity} maxLength={40} disabled={disabled}
                onChange={event => onEdit({ quantity: event.target.value })} className={fieldClass} />
            </label>
            <label className="block">
              <span className={labelClass}>Unité</span>
              <input aria-label={`Unité de ${label}`} value={line.unit} maxLength={40} disabled={disabled}
                onChange={event => onEdit({ unit: event.target.value })} className={fieldClass} />
            </label>
          </div>
        )}

        <div className="mt-4 grid grid-cols-[1.6fr_1fr] gap-3">
          <label className="block">
            <span className={labelClass}>Nom</span>
            <input aria-label={`Nom de ${label}`} value={line.name} maxLength={120} disabled={disabled}
              onChange={event => onEdit({ name: event.target.value })} className={fieldClass} />
          </label>
          <label className="block">
            <span className={labelClass}>Prix (€)</span>
            <input inputMode="decimal" aria-label={`Prix (€) de ${label}`} value={line.price} maxLength={40} disabled={disabled}
              onChange={event => onEdit({ price: event.target.value })} className={fieldClass} />
          </label>
        </div>

        <Pressable onClick={() => onOpenChange(false)} className="mt-6 flex h-14 w-full items-center justify-center rounded-full bg-ink text-k16 font-bold text-white">
          OK
        </Pressable>
      </div>
    </KitchenSheet>
  );
}
