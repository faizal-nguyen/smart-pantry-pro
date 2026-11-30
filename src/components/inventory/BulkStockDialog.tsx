import { useState } from 'react';
import { formatNumber } from '@smart/shared';
import type { InventoryItem } from '@/hooks/useInventory';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import LocationPicker from './LocationPicker';

interface BulkStockDialogProps {
  action: 'move' | 'empty';
  lots: InventoryItem[];
  /**
   * The lots as read when the confirmation opened, their versions included: a lot changed since
   * refuses the command. `location` is the one chosen for a move (null for none).
   */
  onConfirm: (lots: InventoryItem[], location?: string | null) => Promise<void>;
  onOpenChange: (open: boolean) => void;
}

const lotsLabel = (count: number) => `${count} ${count > 1 ? 'lots' : 'lot'}`;
const emptyLabel = (count: number) => `Marquer ${lotsLabel(count)} ${count > 1 ? 'épuisés' : 'épuisé'}`;

/**
 * V11-05 E5 — the confirmation of a bulk edit: the lots it changes, then one command, all or
 * nothing, undone in one go from the status line. A refusal stays here with its reason.
 */
export default function BulkStockDialog({ action, lots: given, onConfirm, onOpenChange }: BulkStockDialogProps) {
  // Frozen at opening: what the user confirms is what was listed, on the versions read then.
  const [lots] = useState(given);
  const [location, setLocation] = useState<string | null>(null);
  const [chosen, setChosen] = useState(false);
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const move = action === 'move';

  const confirm = async () => {
    if (busy) return;
    setBusy(true); setError(null);
    try { await onConfirm(lots, move ? location : undefined); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Modification non confirmée.'); }
    finally { setBusy(false); }
  };

  return (
    <Dialog open onOpenChange={value => { if (!busy) onOpenChange(value); }}>
      <DialogContent className="routine-dialog">
        <DialogHeader>
          <DialogTitle>{move ? `Déplacer ${lotsLabel(lots.length)}` : emptyLabel(lots.length)}</DialogTitle>
          <DialogDescription>
            {lots.length > 1
              ? move ? 'Leurs quantités et dates ne changent pas.' : 'Leur quantité passe à zéro ; ils restent dans « Épuisés ».'
              : move ? 'Sa quantité et sa date ne changent pas.' : 'Sa quantité passe à zéro ; il reste dans « Épuisés ».'} Une seule modification, annulable en une fois.
          </DialogDescription>
        </DialogHeader>
        <ul aria-label="Lots concernés" className="max-h-48 space-y-1 overflow-y-auto rounded-md border p-2 text-sm">
          {lots.map(item => (
            <li key={item.id}>{item.product?.name ?? 'Produit'} · {formatNumber(item.quantity)} {item.unit ?? item.product?.unit_type ?? ''}</li>
          ))}
        </ul>
        {move && <LocationPicker id="bulk-location" label="Ranger dans" value={location ?? ''} disabled={busy}
          onChange={next => { setLocation(next); setChosen(true); }} />}
        {move && !chosen && <p id="bulk-location-hint" className="text-sm text-muted-foreground">Choisis où les ranger, « Aucun emplacement » compris.</p>}
        {error && <p role="alert" className="text-destructive">{error}</p>}
        <div className="routine-dialog-footer space-y-2">
          <Button className="min-h-11 w-full" disabled={busy || (move && !chosen)} aria-describedby={move && !chosen ? 'bulk-location-hint' : undefined}
            onClick={() => void confirm()}>
            {busy ? 'Confirmation…' : move ? `Déplacer ${lotsLabel(lots.length)}` : emptyLabel(lots.length)}
          </Button>
          <Button className="min-h-11 w-full" variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>Annuler</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
