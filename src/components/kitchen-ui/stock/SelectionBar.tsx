import { AnimatePresence, motion } from 'motion/react';
import { CheckCheck, FolderInput, PackageOpen } from 'lucide-react';
import type { BulkAction } from '@/components/inventory/BulkStockDialog';
import { spring } from '../motion';

export interface SelectionBarProps {
  open: boolean;
  count: number;
  disabled?: boolean;
  onAction: (action: BulkAction) => void;
}

const ACTIONS: ReadonlyArray<{ action: BulkAction; label: string; icon: typeof FolderInput }> = [
  { action: 'move', label: 'Déplacer', icon: FolderInput },
  { action: 'open', label: 'Ouvert', icon: PackageOpen },
  { action: 'empty', label: 'Épuisé', icon: CheckCheck },
];

/**
 * Refonte 2026-12-09 — la barre de la sélection multiple : trois actions sur les produits cochés
 * (ranger après les courses, marquer ouverts, vider avant de partir), au-dessus de la barre d'onglets.
 */
export function SelectionBar({ open, count, disabled, onAction }: SelectionBarProps) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="toolbar"
          aria-label={`${count} ${count > 1 ? 'produits sélectionnés' : 'produit sélectionné'}`}
          initial={{ y: 24, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 24, opacity: 0 }}
          transition={spring}
          className="fixed inset-x-3 z-50 mx-auto flex max-w-[560px] items-center gap-1 rounded-[26px] bg-ink p-1.5 text-white shadow-float"
          style={{ bottom: 'calc(var(--mobile-nav-total-height, 0px) + max(14px, env(safe-area-inset-bottom)))' }}
        >
          <p className="min-w-0 flex-1 truncate pl-3 text-k15 font-semibold tabular-nums" aria-live="polite">
            {count ? `${count} ${count > 1 ? 'sélectionnés' : 'sélectionné'}` : 'Touche des produits'}
          </p>
          {ACTIONS.map(({ action, label, icon: Icon }) => (
            <button key={action} type="button" disabled={disabled || count === 0} onClick={() => onAction(action)}
              className="flex min-h-12 min-w-[64px] flex-col items-center justify-center gap-0.5 rounded-[20px] px-2 text-k12 font-semibold outline-none transition-colors hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white disabled:opacity-35">
              <Icon className="size-[18px]" strokeWidth={2.3} aria-hidden="true" />
              {label}
            </button>
          ))}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
