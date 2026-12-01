import { useId, useRef, useState } from 'react';
import { formatNumber, pantryDateLabel, type WasteReason } from '@smart/shared';
import type { ReviewChoice, ReviewLot } from '@/lib/inventoryReview';
import { WASTE_REASONS, checkDraft, draftFrom, driftText, type DriftView, type LotDraft, type ReviewMode } from '@/lib/inventoryReviewText';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import LocationPicker from '@/components/inventory/LocationPicker';

const MODES: ReadonlyArray<{ mode: ReviewMode; label: string }> = [
  { mode: 'keep', label: 'J’en ai encore' }, { mode: 'set_quantity', label: 'Nouvelle quantité' },
  { mode: 'consumed', label: 'Tout consommé' }, { mode: 'waste', label: 'Perte' },
];

export interface ReviewLotCardProps {
  /** The lot as read now; undefined when it is gone from the stock. */
  lot: ReviewLot | undefined;
  chosen: ReviewChoice | undefined;
  drift: DriftView | undefined;
  now: Date;
  disabled: boolean;
  onChoose: (choice: ReviewChoice | null) => void;
}

/**
 * V11-05 E8 — one lot of a segment: what is left of it, as in the fresh-produce review. A new quantity
 * or a loss opens its fields; a lot « À ranger » can be given its location with « J'en ai encore » or a
 * new quantity. The choice is kept as soon as it is complete.
 */
export default function ReviewLotCard({ lot, chosen, drift, now, disabled, onChoose }: ReviewLotCardProps) {
  const id = useId();
  const [draft, setDraft] = useState<LotDraft>(() => draftFrom(chosen));
  const fieldRef = useRef<HTMLInputElement>(null);
  if (!lot) return <li className="kitchen-review-lot"><p className="kitchen-review-drift">{driftText(drift ?? { kind: 'gone' })}</p></li>;

  const name = lot.product?.name ?? 'Produit';
  const unit = lot.unit || lot.product?.unit_type || '';
  const canPlace = !lot.location?.trim();
  const { error } = checkDraft(draft, unit, lot.quantity, canPlace);
  const change = (patch: Partial<LotDraft>) => {
    const next = { ...draft, ...patch };
    setDraft(next);
    onChoose(checkDraft(next, unit, lot.quantity, canPlace).choice);
  };
  const pick = (mode: ReviewMode) => {
    change({ mode });
    if (mode === 'set_quantity' || mode === 'waste' && !draft.wholeLot) setTimeout(() => fieldRef.current?.focus(), 0);
  };
  const errorId = `${id}-error`;
  const invalid = error ? { 'aria-invalid': true, 'aria-describedby': errorId } : {};

  return <li className="kitchen-review-lot">
    <h3 className="font-medium">{name}</h3>
    <p className="text-sm text-muted-foreground">{formatNumber(lot.quantity)} {unit || 'unité à vérifier'} · {pantryDateLabel(lot.expiry_date, now)}</p>
    {drift && <p className="kitchen-review-drift">{driftText(drift)}</p>}
    <div role="group" aria-label={`${name} : que reste-t-il ?`} className="kitchen-review-actions">
      {MODES.map(option => <Button key={option.mode} type="button" className="min-h-11" disabled={disabled}
        variant={draft.mode === option.mode ? 'default' : 'outline'} aria-pressed={draft.mode === option.mode}
        onClick={() => pick(option.mode)}>{option.label}</Button>)}
    </div>
    {draft.mode === 'set_quantity' && <label className="block space-y-1 text-sm">Quantité restante ({unit || 'unité à vérifier'})
      <Input ref={fieldRef} className="h-11" inputMode="decimal" autoComplete="off" disabled={disabled} value={draft.quantity} {...invalid}
        onChange={event => change({ quantity: event.target.value })} /></label>}
    {draft.mode === 'waste' && <fieldset className="space-y-2" disabled={disabled}>
      <legend className="sr-only">Perte : {name}</legend>
      <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5" checked={draft.wholeLot}
        onChange={event => { change({ wholeLot: event.target.checked }); if (!event.target.checked) setTimeout(() => fieldRef.current?.focus(), 0); }} />Tout le lot</label>
      {!draft.wholeLot && <label className="block space-y-1 text-sm">Quantité jetée ({unit || 'unité à vérifier'})
        <Input ref={fieldRef} className="h-11" inputMode="decimal" autoComplete="off" value={draft.wasted} {...invalid}
          onChange={event => change({ wasted: event.target.value })} /></label>}
      <label className="block space-y-1 text-sm">Motif
        <select className="h-11 w-full rounded-md border bg-background px-2" value={draft.reason}
          onChange={event => change({ reason: event.target.value as WasteReason })}>
          {WASTE_REASONS.map(reason => <option key={reason.value} value={reason.value}>{reason.label}</option>)}
        </select></label>
    </fieldset>}
    {canPlace && (draft.mode === 'keep' || draft.mode === 'set_quantity') &&
      <LocationPicker id={`${id}-location`} label="Ranger dans (facultatif)" value={draft.location ?? ''} disabled={disabled}
        onChange={location => change({ location })} />}
    {error && <p id={errorId} className="text-sm text-destructive">{error}</p>}
  </li>;
}
