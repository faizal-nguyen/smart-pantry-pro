import { useState } from 'react';
import { formatNumber } from '@smart/shared';
import type { InventoryItem } from '@/hooks/useInventory';
import { Button } from '@/components/ui/button';
import { DateInput } from '@/components/ui/date-input';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import LocationPicker from './LocationPicker';

export type BulkAction = 'move' | 'empty' | 'open';
/** What a bulk edit writes: the location of a move (null for none), the day of an opening (null: not opened). */
export interface BulkChange { location?: string | null; opened_at?: string | null }
interface BulkStockDialogProps {
  action: BulkAction;
  lots: InventoryItem[];
  /** Today, as the stock counts days (Paris): an opening is never later. */
  today: string;
  /** The lots as read when the confirmation opened, their versions included: a lot changed since refuses the command. */
  onConfirm: (lots: InventoryItem[], change: BulkChange) => Promise<void>;
  onOpenChange: (open: boolean) => void;
}

const lotsLabel = (count: number) => `${count} ${count > 1 ? 'lots' : 'lot'}`;
const emptyLabel = (count: number) => `Marquer ${lotsLabel(count)} ${count > 1 ? 'épuisés' : 'épuisé'}`;
/** « Marquer ouvert » for one lot; « Marquer 2 lots ouverts », or « Marquer 1 lot ouvert » left of a selection. */
const openLabel = (count: number, selection: boolean) => selection ? `Marquer ${lotsLabel(count)} ${count > 1 ? 'ouverts' : 'ouvert'}` : 'Marquer ouvert';

/**
 * V11-05 E5 — the confirmation of a bulk edit: the lots it changes, then one command, all or
 * nothing, undone in one go from the status line. A refusal stays here with its reason.
 */
export default function BulkStockDialog({ action, lots: given, today, onConfirm, onOpenChange }: BulkStockDialogProps) {
  // Frozen at opening: what the user confirms is what was listed, on the versions read then.
  const [lots] = useState(given);
  const [location, setLocation] = useState<string | null>(null);
  const [chosen, setChosen] = useState(false);
  // V11-05 E4: one lot already opened shows its day, to correct it; otherwise today.
  const reopened = action === 'open' && lots.length === 1 ? lots[0].opened_at ?? null : null;
  const [opened, setOpened] = useState(reopened ?? today);
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const move = action === 'move', open = action === 'open';
  // Several lots marked opened: those already opened keep their day, left out of the command (review 2026-12-01).
  const kept = open && lots.length > 1 ? lots.filter(item => item.opened_at) : [];
  const targets = kept.length ? lots.filter(item => !item.opened_at) : lots;
  const openedError = open && (!opened ? 'Indique le jour d’ouverture.' : opened > today ? 'Un lot ne peut pas être ouvert dans le futur.' : null);

  const confirm = async (change: BulkChange) => {
    if (busy) return;
    setBusy(true); setError(null);
    try { await onConfirm(targets, change); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Modification non confirmée.'); }
    finally { setBusy(false); }
  };
  const title = move ? `Déplacer ${lotsLabel(lots.length)}` : open ? (reopened ? 'Date d’ouverture' : openLabel(targets.length, lots.length > 1)) : emptyLabel(lots.length);
  const many = lots.length > 1;
  const description = open
    ? `${many ? 'Leur' : 'Son'} repère de conservation repart du jour d’ouverture ; ${many ? 'leurs quantités ne changent' : 'sa quantité ne change'} pas.`
    : move ? (many ? 'Leurs quantités et dates ne changent pas.' : 'Sa quantité et sa date ne changent pas.')
    : (many ? 'Leur quantité passe à zéro ; ils restent dans « Épuisés ».' : 'Sa quantité passe à zéro ; il reste dans « Épuisés ».');

  return (
    <Dialog open onOpenChange={value => { if (!busy) onOpenChange(value); }}>
      <DialogContent className="routine-dialog">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description} Une seule modification, annulable en une fois.</DialogDescription>
        </DialogHeader>
        <ul aria-label="Lots concernés" className="max-h-48 space-y-1 overflow-y-auto rounded-md border p-2 text-sm">
          {lots.map(item => (
            <li key={item.id}>{item.product?.name ?? 'Produit'} · {formatNumber(item.quantity)} {item.unit ?? item.product?.unit_type ?? ''}
              {open && item.opened_at ? ` · Ouvert le ${item.opened_at.split('-').reverse().slice(0, 2).join('/')}` : ''}</li>
          ))}
        </ul>
        {move && <LocationPicker id="bulk-location" label="Ranger dans" value={location ?? ''} disabled={busy}
          onChange={next => { setLocation(next); setChosen(true); }} />}
        {move && !chosen && <p id="bulk-location-hint" className="text-sm text-muted-foreground">Choisis où les ranger, « Aucun emplacement » compris.</p>}
        {open && <label className="block space-y-1 text-sm">{many ? 'Ouverts le' : 'Ouvert le'}
          <DateInput className="h-11" value={opened} max={today} disabled={busy} aria-invalid={openedError ? true : undefined}
            aria-describedby={openedError ? 'bulk-opened-error' : undefined} onChange={event => setOpened(event.target.value)} /></label>}
        {open && openedError && <p id="bulk-opened-error" className="text-sm text-destructive">{openedError}</p>}
        {kept.length > 0 && <p className="text-sm">{kept.length > 1 ? `${kept.length} lots déjà ouverts gardent leur date.` : '1 lot déjà ouvert garde sa date.'}</p>}
        {error && <p role="alert" className="text-destructive">{error}</p>}
        <div className="routine-dialog-footer space-y-2">
          <Button className="min-h-11 w-full" disabled={busy || (move && !chosen) || Boolean(openedError) || !targets.length} aria-describedby={move && !chosen ? 'bulk-location-hint' : undefined}
            onClick={() => void confirm(move ? { location } : open ? { opened_at: opened } : {})}>
            {busy ? 'Confirmation…' : open ? (reopened ? 'Enregistrer la date' : openLabel(targets.length, lots.length > 1)) : title}
          </Button>
          {reopened && <Button className="min-h-11 w-full" variant="outline" disabled={busy} onClick={() => void confirm({ opened_at: null })}>Pas encore ouvert</Button>}
          <Button className="min-h-11 w-full" variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>Annuler</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
