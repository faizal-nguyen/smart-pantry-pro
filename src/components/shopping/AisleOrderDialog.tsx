import { useEffect, useRef, useState, type DragEvent } from 'react';
import { ArrowDown, ArrowUp, GripVertical } from 'lucide-react';
import { SHOPPING_AISLES, aisleOrderKeys, orderedAisles, type ShoppingAisle } from '@smart/shared';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { FINE_POINTER_QUERY, useMediaQuery } from '@/hooks/useMediaQuery';

interface AisleOrderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The account's saved order (keys); none means the default one. */
  order: readonly string[] | null | undefined;
  /** Saves the keys, or null for the default order; a refusal is shown in the dialog. */
  onSave: (keys: string[] | null) => Promise<unknown>;
}

type Direction = 'up' | 'down';

const ordinal = (position: number) => (position === 1 ? '1er' : `${position}e`);

/** A copy of the list with one aisle moved to another position. */
function moveAisle(aisles: readonly ShoppingAisle[], from: number, to: number): ShoppingAisle[] {
  const next = aisles.filter((_, index) => index !== from);
  return [...next.slice(0, to), aisles[from], ...next.slice(to)];
}

/**
 * V11-05 E6 (D8): the aisles in the order of the account's shop. « Monter » and « Descendre » on
 * every aisle (and the keyboard through them); on a computer, an aisle is also dragged onto another.
 * Nothing is saved before « Enregistrer l'ordre ».
 */
export default function AisleOrderDialog({ open, onOpenChange, order, onSave }: AisleOrderDialogProps) {
  const [aisles, setAisles] = useState(() => orderedAisles(order));
  const [announcement, setAnnouncement] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [openedWith, setOpenedWith] = useState(open);
  const finePointer = useMediaQuery(FINE_POINTER_QUERY);
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const pendingFocus = useRef<string | null>(null);
  /** The aisle held by the pointer: a ref, so that starting the drag does not render the row again. */
  const held = useRef<string | null>(null);

  // Opened again, the dialog starts from the saved order, not from an edit left unsaved.
  if (open !== openedWith) {
    setOpenedWith(open);
    if (open) { setAisles(orderedAisles(order)); setAnnouncement(''); setError(null); }
  }

  useEffect(() => {
    const target = pendingFocus.current;
    pendingFocus.current = null;
    if (target) buttons.current.get(target)?.focus();
  }, [aisles]);

  const place = (from: number, to: number) => {
    if (from === to || to < 0 || to >= aisles.length) return;
    const aisle = aisles[from];
    setAisles(moveAisle(aisles, from, to));
    setAnnouncement(`${aisle.name} : ${ordinal(to + 1)} sur ${aisles.length}.`);
    return aisle;
  };
  const step = (index: number, direction: Direction) => {
    const to = direction === 'up' ? index - 1 : index + 1;
    const aisle = place(index, to);
    if (!aisle) return;
    // At an end, its own button is disabled: the focus goes to the other one rather than being lost.
    const atEnd = direction === 'up' ? to === 0 : to === aisles.length - 1;
    pendingFocus.current = `${aisle.key}:${atEnd ? (direction === 'up' ? 'down' : 'up') : direction}`;
  };
  const reset = () => { setAisles([...SHOPPING_AISLES]); setAnnouncement('Ordre par défaut rétabli.'); };
  const save = async () => {
    if (saving) return;
    setSaving(true); setError(null);
    try {
      await onSave(aisleOrderKeys(aisles));
      onOpenChange(false);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Ordre non enregistré. Réessaie.');
    } finally { setSaving(false); }
  };

  const letGo = () => { held.current = null; setDragging(null); setOver(null); };
  const dragProps = (aisle: ShoppingAisle, index: number) => finePointer && !saving ? {
    draggable: true,
    onDragStart: (event: DragEvent<HTMLLIElement>) => {
      held.current = aisle.key;
      event.dataTransfer?.setData?.('text/plain', aisle.key);
      if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
      // The state follows on the next task, once the browser has its drag image.
      window.setTimeout(() => { if (held.current === aisle.key) setDragging(aisle.key); }, 0);
    },
    onDragOver: (event: DragEvent<HTMLLIElement>) => {
      if (!held.current || held.current === aisle.key) return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
      setOver(aisle.key);
    },
    onDragLeave: (event: DragEvent<HTMLLIElement>) => {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(current => (current === aisle.key ? null : current));
    },
    onDrop: (event: DragEvent<HTMLLIElement>) => {
      event.preventDefault();
      const from = aisles.findIndex(item => item.key === held.current);
      letGo();
      if (from >= 0) place(from, index);
    },
    onDragEnd: letGo,
  } : {};

  return (
    <Dialog open={open} onOpenChange={value => { if (!saving) onOpenChange(value); }}>
      <DialogContent className="routine-dialog sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Ordre des rayons</DialogTitle>
          <DialogDescription>
            Range les rayons dans l’ordre où tu les parcours : ta liste suivra cet ordre.
            {finePointer ? ' Tu peux aussi glisser un rayon sur un autre.' : ''}
          </DialogDescription>
        </DialogHeader>
        <ol className="kitchen-aisle-order" aria-label="Rayons, dans l’ordre du magasin">
          {aisles.map((aisle, index) => (
            <li key={aisle.key} className="kitchen-aisle-order-item" data-aisle={aisle.key}
              data-dragging={dragging === aisle.key || undefined} data-over={over === aisle.key || undefined} {...dragProps(aisle, index)}>
              {finePointer && <GripVertical aria-hidden="true" className="kitchen-aisle-order-grip h-4 w-4 shrink-0 text-muted-foreground" />}
              <span className="kitchen-aisle-order-position" aria-hidden="true">{index + 1}</span>
              <span className="kitchen-aisle-order-name">{aisle.name}</span>
              <Button type="button" variant="ghost" size="icon" className="h-11 w-11 min-h-11 shrink-0" aria-label={`Monter ${aisle.name}`}
                disabled={index === 0 || saving} ref={node => { if (node) buttons.current.set(`${aisle.key}:up`, node); else buttons.current.delete(`${aisle.key}:up`); }}
                onClick={() => step(index, 'up')}><ArrowUp aria-hidden="true" className="h-4 w-4" /></Button>
              <Button type="button" variant="ghost" size="icon" className="h-11 w-11 min-h-11 shrink-0" aria-label={`Descendre ${aisle.name}`}
                disabled={index === aisles.length - 1 || saving} ref={node => { if (node) buttons.current.set(`${aisle.key}:down`, node); else buttons.current.delete(`${aisle.key}:down`); }}
                onClick={() => step(index, 'down')}><ArrowDown aria-hidden="true" className="h-4 w-4" /></Button>
            </li>
          ))}
        </ol>
        <p role="status" className="min-h-5 text-sm text-muted-foreground">{announcement}</p>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="routine-dialog-footer flex flex-wrap gap-2">
          <Button type="button" variant="outline" className="min-h-11 flex-1" disabled={saving} onClick={reset}>Revenir à l’ordre par défaut</Button>
          <Button type="button" className="min-h-11 flex-1" disabled={saving} onClick={() => void save()}>
            {saving ? 'Enregistrement…' : 'Enregistrer l’ordre'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
