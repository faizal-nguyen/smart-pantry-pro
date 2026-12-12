import { useState, type FormEvent } from 'react';
import type { ShoppingItem } from '@/hooks/useShoppingList';
import { useOwnedValue } from '@/lib/ownedStorage';
import { listedUnit } from '@/lib/shoppingListText';
import UnitSelect from '@/components/shopping/UnitSelect';
import { KitchenSheet } from '../KitchenSheet';
import { Pressable } from '../Pressable';

interface Draft { name: string; quantity: string; unit: string; unitChosen: boolean }
/** La saisie gardée sur l'appareil (« shopping-add », même clé que l'ancien écran) : un brouillon d'avant le retrait revient. */
const DRAFT_KEY = 'shopping-add';
const EMPTY: Draft = { name: '', quantity: '1', unit: 'pièce', unitChosen: false };
const fieldClass = 'h-12 w-full rounded-[14px] bg-canvas px-3.5 text-k16 text-ink outline-none placeholder:text-ink-3 focus-visible:ring-2 focus-visible:ring-ink/20 disabled:opacity-60';

export interface AddShoppingSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  owner: string;
  /** La liste telle qu'elle est : un produit déjà prévu propose son unité, pour compléter sa ligne. */
  items: readonly ShoppingItem[];
  /** Rejette si l'ajout est refusé : la saisie reste affichée avec la raison. */
  onAdd: (values: { name: string; quantity: number; unit: string }) => Promise<void>;
}

/** Ajouter un article : le nom, la quantité et l'unité sur un seul écran, sans étape intermédiaire. */
export function AddShoppingSheet({ open, onOpenChange, owner, items, onAdd }: AddShoppingSheetProps) {
  const [stored, setStored, storageError] = useOwnedValue<Draft>(owner, DRAFT_KEY, EMPTY);
  const draft: Draft = { ...EMPTY, ...stored, quantity: stored.quantity || EMPTY.quantity };
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const proposed = draft.unitChosen ? null : listedUnit(items, draft.name);
  const unit = proposed ?? draft.unit;

  const patch = (values: Partial<Draft>) => {
    try { setStored({ ...draft, ...values }); } catch (failure) { setError(failure instanceof Error ? failure.message : 'Saisie non gardée sur cet appareil.'); }
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    const quantity = Number(draft.quantity.replace(',', '.'));
    if (!draft.name.trim() || !Number.isFinite(quantity) || quantity <= 0 || !unit.trim()) {
      setError('Indique le nom, une quantité positive et l’unité.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onAdd({ name: draft.name.trim(), quantity, unit: unit.trim() });
      setStored(EMPTY);
      onOpenChange(false);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Ajout non confirmé.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <KitchenSheet open={open} onOpenChange={value => { if (!saving) onOpenChange(value); }} title="Ajouter aux courses">
      <form onSubmit={event => { void submit(event); }} className="px-5 pb-8 pt-4">
        <h2 className="text-k26 font-extrabold tracking-[-0.03em] text-ink">Ajouter aux courses</h2>
        <label className="mt-5 block">
          <span className="mb-1.5 block text-k14 font-semibold text-ink-2">Produit</span>
          <input autoFocus value={draft.name} onChange={event => patch({ name: event.target.value })} placeholder="Lait, tomates, café…"
            disabled={saving} className={fieldClass} autoComplete="off" enterKeyHint="next" />
        </label>
        <div className="mt-4 grid grid-cols-[1fr_1.4fr] items-start gap-3">
          <label className="block">
            <span className="mb-1.5 block text-k14 font-semibold text-ink-2">Quantité</span>
            <input inputMode="decimal" value={draft.quantity} onChange={event => patch({ quantity: event.target.value })}
              disabled={saving} className={fieldClass} />
          </label>
          {/* Le sélecteur actuel : une liste native, qui ouvre la molette sur iPhone. */}
          <div className="[&_label]:mb-1.5 [&_label]:text-k14 [&_label]:font-semibold [&_label]:text-ink-2 [&_select]:h-12 [&_select]:rounded-[14px] [&_select]:border-0 [&_select]:bg-canvas [&_select]:text-k16">
            <UnitSelect id="kitchen-shopping-add-unit" label="Unité" value={unit} disabled={saving}
              onChange={value => patch({ unit: value, unitChosen: true })}
              hint={proposed ? 'L’unité de la ligne déjà prévue : la quantité s’y ajoutera.' : undefined} />
          </div>
        </div>
        {(error || storageError) && <p role="alert" className="mt-4 text-k14 font-medium text-rose-ink">{error || storageError}</p>}
        <Pressable type="submit" disabled={saving || !draft.name.trim()}
          className="mt-6 flex h-14 w-full items-center justify-center rounded-full bg-ink text-k16 font-bold text-page disabled:opacity-40">
          {saving ? 'Ajout…' : 'Ajouter'}
        </Pressable>
      </form>
    </KitchenSheet>
  );
}
