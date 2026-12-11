import { useId, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import type { MenuEntryView } from '@/hooks/useWeeklyMenu';
import { leftoverCapacity, leftoverOptions, slotLabel, slotMoment, type MenuSlotRef } from '@/lib/menuEdit';
import { KitchenSheet } from '../KitchenSheet';
import { Pressable } from '../Pressable';
import { mealName, portions } from './menusLook';
import { ConfirmButton, SheetHeading, SheetMessages } from './SheetParts';

export interface LeftoverSheetProps {
  open: boolean;
  /** Le repas, gardé à l'écran pendant que la feuille se referme. */
  entry: MenuEntryView | null;
  entries: MenuEntryView[];
  busy: boolean;
  error?: string | null;
  onClose: () => void;
  onCloseAutoFocus: (event: Event) => void;
  /** Résout vrai une fois le reste confirmé. */
  onConfirm: (slot: MenuSlotRef, servings: number) => Promise<boolean>;
}

const DESCRIPTION = 'Un reste vient de ce repas : il n’ajoute rien aux courses et ne retire rien du stock.';

/**
 * V11-01 E3b (D6) — « Prévoir des restes », dans une feuille : un créneau libre de la semaine après le
 * repas, et des portions dans la limite de ce que le repas laisse. Même logique que le dialogue actuel ;
 * les portions se choisissent avec « − » et « + » au lieu d'un champ à taper.
 */
export function LeftoverSheet({ open, entry, busy, onClose, onCloseAutoFocus, ...form }: LeftoverSheetProps) {
  return (
    <KitchenSheet open={open} onOpenChange={next => { if (!next && !busy) onClose(); }} onCloseAutoFocus={onCloseAutoFocus}
      title={entry ? `Prévoir des restes de « ${mealName(entry)} »` : 'Prévoir des restes'} description={DESCRIPTION}>
      {entry && <LeftoverForm key={entry.id} entry={entry} busy={busy} onClose={onClose} {...form} />}
    </KitchenSheet>
  );
}

function LeftoverForm({ entry, entries, busy, error, onClose, onConfirm }: Omit<LeftoverSheetProps, 'open' | 'onCloseAutoFocus'> & { entry: MenuEntryView }) {
  const options = leftoverOptions(entry, entries);
  const capacity = leftoverCapacity(entry, entries);
  const [slot, setSlot] = useState(() => (options[0] ? String(slotMoment(options[0])) : ''));
  const [wanted, setServings] = useState(() => Math.min(2, Math.max(1, capacity)));
  // Si la capacité baisse feuille ouverte (autre appareil, relecture), le choix s'y recale.
  const servings = Math.max(1, Math.min(wanted, capacity));
  const whenId = useId();
  const chosen = options.find(option => String(slotMoment(option)) === slot) ?? options[0];
  const possible = options.length > 0 && capacity >= 1;
  const valid = possible && !!chosen && Number.isInteger(servings) && servings >= 1 && servings <= capacity;
  const confirm = async () => {
    if (busy || !valid || !chosen) return;
    if (await onConfirm(chosen, servings)) onClose();
  };
  const canLess = !busy && servings > 1;
  const canMore = !busy && servings < capacity;
  const side = 'grid size-12 place-items-center rounded-[18px] bg-elevated shadow-card aria-disabled:opacity-40';
  return (
    <div className="overflow-y-auto px-5 pb-8 pt-5">
      <SheetHeading title={`Prévoir des restes de «\u00a0${mealName(entry)}\u00a0»`} description={DESCRIPTION} />
      {possible && chosen ? (
        <>
          <label htmlFor={whenId} className="mt-5 block text-k15 font-bold text-ink">Quand</label>
          <select id={whenId} value={String(slotMoment(chosen))} disabled={busy} onChange={event => setSlot(event.target.value)}
            className="mt-2 h-12 w-full truncate rounded-[14px] bg-canvas pl-3.5 pr-10 text-k16 text-ink outline-none focus-visible:ring-2 focus-visible:ring-ink disabled:opacity-50">
            {options.map(option => <option key={slotMoment(option)} value={slotMoment(option)}>{slotLabel(option)}</option>)}
          </select>
          <p className="mt-5 text-k15 font-bold text-ink">Portions <span className="font-medium text-ink-3">(au plus {capacity})</span></p>
          <div role="group" aria-label={`Portions du reste, au plus ${capacity}`} className="mt-2 flex items-center justify-between rounded-[22px] bg-canvas p-1.5">
            <Pressable aria-label="Une portion de moins" aria-disabled={!canLess} onClick={() => { if (canLess) setServings(servings - 1); }} className={side}>
              <Minus className="size-5" strokeWidth={2.6} aria-hidden="true" />
            </Pressable>
            <p aria-live="polite" className="text-k20 font-bold tabular-nums text-ink">{portions(servings)}</p>
            <Pressable aria-label="Une portion de plus" aria-disabled={!canMore} onClick={() => { if (canMore) setServings(servings + 1); }} className={side}>
              <Plus className="size-5" strokeWidth={2.6} aria-hidden="true" />
            </Pressable>
          </div>
        </>
      ) : null}
      <SheetMessages error={error} status={possible ? '' : capacity < 1 ? 'Toutes les portions de ce repas sont déjà prévues en restes.' : 'Aucun créneau libre après ce repas cette semaine.'} />
      <ConfirmButton onClick={() => void confirm()} disabled={!valid} busy={busy}>{busy ? 'Enregistrement…' : 'Prévoir ce reste'}</ConfirmButton>
    </div>
  );
}
