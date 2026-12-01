import { MoreHorizontal, Pencil } from 'lucide-react';
import { formatMoney, linePriceOf } from '@smart/shared';
import type { ShoppingItem } from '@/hooks/useShoppingList';
import { formatShoppingQuantity } from '@/lib/shoppingChanges';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';

interface ShoppingListRowProps {
  item: ShoppingItem;
  /** Another write runs, or the list waits for its storage to be checked: nothing is changed meanwhile. */
  disabled: boolean;
  /** Checking also waits while purchases are being stored. */
  checkDisabled: boolean;
  /** Purchases are being stored in the stock. */
  transferring: boolean;
  onToggle: (checked: boolean) => void;
  onEdit: () => void;
  onRemove: () => void;
}

/** One shopping row: checked, edited or removed; its line price when known, or the review a merge asked for (V11-05 D9). */
export default function ShoppingListRow({ item, disabled, checkDisabled, transferring, onToggle, onEdit, onRemove }: ShoppingListRowProps) {
  const name = item.product?.name ?? 'Produit';
  const price = linePriceOf(item);
  return (
    <li className="kitchen-shopping-item" data-purchased={item.is_purchased} data-shopping-row={item.id}>
      <div className="flex items-center gap-2">
        <label className="flex min-h-11 min-w-0 flex-1 items-center gap-3 cursor-pointer">
          <input className="h-5 w-5 shrink-0" type="checkbox" checked={item.is_purchased} disabled={checkDisabled}
            aria-label={`${item.is_purchased ? 'Remettre à acheter' : 'Marquer acheté'} : ${name}`}
            onChange={event => onToggle(event.target.checked)} />
          <span className="min-w-0">
            <span className="block font-medium break-words">{name}</span>
            <span className="text-sm text-muted-foreground">
              {formatShoppingQuantity(Number(item.quantity))} {item.unit ?? item.product?.unit_type ?? 'unité à vérifier'}
              {price !== null ? ` · ${formatMoney(price)}` : item.line_price_review ? <> · <span className="kitchen-shopping-price-review">prix à revoir</span></> : null}
            </span>
          </span>
        </label>
        <Button variant="ghost" className="h-11 w-11 shrink-0" size="icon" disabled={disabled} aria-label={`Modifier ${name}`} onClick={onEdit}>
          <Pencil className="h-4 w-4" aria-hidden="true" />
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-11 w-11 shrink-0" disabled={disabled} aria-label={`Autres actions pour ${name}`}>
              <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem className="min-h-11" onSelect={onRemove}>Retirer des courses</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {transferring && item.is_purchased && <p role="status" className="text-sm">Rangement en attente…</p>}
    </li>
  );
}
