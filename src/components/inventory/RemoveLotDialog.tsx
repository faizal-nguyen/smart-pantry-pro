import { useRef, useState } from 'react';
import { formatNumber } from '@smart/shared';
import type { InventoryItem } from '@/hooks/useInventory';
import { Button } from '@/components/ui/button';
import { AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';

interface RemoveLotDialogProps {
  /** The lot as read when the confirmation opened, its version included: a lot changed since is refused. */
  item: InventoryItem;
  onConfirm: (item: InventoryItem) => Promise<void>;
  onOpenChange: (open: boolean) => void;
  /** Where the focus goes once the dialog is gone; Radix's own return applies when it is not prevented. */
  onCloseAutoFocus?: (event: Event) => void;
}

/**
 * Stock fix 2026-12-06 — the confirmation of « Supprimer… »: for a lot entered by mistake. Nothing is
 * counted as eaten or wasted; the status line then offers to undo it. A refusal stays here with its reason.
 */
export default function RemoveLotDialog({ item, onConfirm, onOpenChange, onCloseAutoFocus }: RemoveLotDialogProps) {
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const keep = useRef<HTMLButtonElement>(null);
  const name = item.product?.name ?? 'ce produit';
  const unit = item.unit ?? item.product?.unit_type ?? '';
  const confirm = async () => {
    if (busy) return;
    setBusy(true); setError(null);
    try { await onConfirm(item); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Suppression non confirmée.'); }
    finally { setBusy(false); }
  };
  return (
    <AlertDialog open onOpenChange={value => { if (!busy) onOpenChange(value); }}>
      {/* The focus starts on « Garder »: a removal is never one key away. */}
      <AlertDialogContent className="routine-dialog" onOpenAutoFocus={event => { event.preventDefault(); keep.current?.focus(); }} onCloseAutoFocus={onCloseAutoFocus}>
        <AlertDialogHeader>
          <AlertDialogTitle>Supprimer {name} du stock ?</AlertDialogTitle>
          <AlertDialogDescription>Pour une erreur de saisie : rien n’est compté comme consommé ni jeté.</AlertDialogDescription>
        </AlertDialogHeader>
        <p className="text-sm">{formatNumber(item.quantity)} {unit}{item.location ? ` · ${item.location}` : ''}</p>
        <p className="text-sm text-muted-foreground">Mangé ou jeté ? Choisis plutôt « Il n’en reste plus » ou « Déclarer une perte ».</p>
        {error && <p role="alert" className="text-destructive">{error}</p>}
        <div className="routine-dialog-footer space-y-2">
          <Button className="min-h-11 w-full" variant="destructive" disabled={busy} onClick={() => void confirm()}>{busy ? 'Suppression…' : 'Supprimer'}</Button>
          <Button ref={keep} className="min-h-11 w-full" variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>Garder</Button>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
