import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronRight } from 'lucide-react';
import { produceReview } from '@smart/shared';
import type { InventoryItem } from '@/hooks/useInventory';
import { Emoji } from '../Emoji';
import { Pressable } from '../Pressable';
import { spring } from '../motion';
import { emojiForProduct } from './stockLook';

/** Les rappels montrés d'emblée ; les autres attendent « Voir les autres ». */
const SHOWN = 3;

export interface StaleCheckProps {
  items: InventoryItem[];
  now: Date;
  disabled: boolean;
  /** « Oui, il en reste » : le lot est confirmé tel quel. */
  onKeep: (item: InventoryItem) => Promise<void>;
  /** Un appui sur le produit : sa fiche, où se corrigent quantité, fin et perte. */
  onCheck: (item: InventoryItem) => void;
}

/**
 * Refonte 2026-12-08 — « Encore là ? » : les fruits, légumes et herbes que personne n'a revus
 * depuis un moment. Deux choix par produit, la fiche fait le reste ; ce n'est pas une alerte de péremption.
 */
export function StaleCheck({ items, now, disabled, onKeep, onCheck }: StaleCheckProps) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const due = items
    .flatMap(item => { const review = produceReview(item, now); return review ? [{ item, days: review.days }] : []; })
    .sort((a, b) => b.days - a.days);
  if (!due.length) return null;

  const keep = async (item: InventoryItem) => {
    if (busy || disabled) return;
    setBusy(item.id);
    setError(null);
    try {
      await onKeep(item);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Mise à jour non confirmée. Réessaie.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <section aria-labelledby="stock-stale" className="mt-6 px-4">
      <div className="rounded-[28px] bg-sky p-1.5">
        <div className="px-3.5 pb-2 pt-2.5">
          <h2 id="stock-stale" className="flex items-center gap-2 text-k17 font-bold tracking-[-0.01em] text-ink">
            <Emoji name="leafy" size={20} />Encore là ?
          </h2>
          <p className="mt-0.5 text-k13 text-sky-ink">Pas revus depuis un moment. Il en reste ? Sinon, touche le produit.</p>
        </div>
        {error && <p role="alert" className="px-3.5 pb-2 text-k13 font-semibold text-rose-ink">{error}</p>}
        <ul className="overflow-hidden rounded-[22px] bg-elevated">
          <AnimatePresence initial={false}>
            {(expanded ? due : due.slice(0, SHOWN)).map(({ item, days }) => {
              const name = item.product?.name ?? 'Produit';
              return (
                <motion.li key={item.id} layout exit={{ opacity: 0, height: 0 }} transition={spring}
                  className="flex items-center gap-2 border-b border-line pr-3.5 last:border-0">
                  {/* La ligne ouvre la fiche (quantité, fin, perte) ; « Oui » confirme sans l'ouvrir. */}
                  <button type="button" aria-label={`Vérifier ${name}, revu il y a ${days} jours`} disabled={disabled || busy !== null} onClick={() => onCheck(item)}
                    className="flex min-w-0 flex-1 items-center gap-3 py-3 pl-3.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ink disabled:opacity-60">
                    <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-canvas">
                      <Emoji name={emojiForProduct(name, item.product?.category)} size={28} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-k16 font-semibold text-ink">{name}</span>
                      <span className="flex items-center gap-0.5 text-k13 text-ink-3">Revu il y a {days} j<ChevronRight className="size-3.5" aria-hidden="true" /></span>
                    </span>
                  </button>
                  <Pressable scale={0.94} aria-label={`Il en reste : ${name}`} disabled={disabled || busy !== null} onClick={() => { void keep(item); }}
                    className="h-11 shrink-0 rounded-full bg-ink px-4 text-k14 font-semibold text-page disabled:opacity-40">
                    Il en reste
                  </Pressable>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
        {!expanded && due.length > SHOWN && (
          <button type="button" onClick={() => setExpanded(true)}
            className="min-h-11 w-full px-3.5 pt-1 text-left text-k14 font-semibold text-sky-ink outline-none focus-visible:ring-2 focus-visible:ring-ink">
            Voir les {due.length - SHOWN} autres
          </button>
        )}
      </div>
    </section>
  );
}
