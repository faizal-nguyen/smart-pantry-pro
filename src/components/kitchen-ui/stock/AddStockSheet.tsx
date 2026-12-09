import { useNavigate } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Emoji } from '../Emoji';
import { KitchenSheet } from '../KitchenSheet';
import { Pressable } from '../Pressable';
import { spring } from '../motion';

export interface AddStockSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Un inventaire commencé sur cet appareil : on propose de le reprendre. */
  reviewing: boolean;
  onBarcode: () => void;
  onQuick: () => void;
  onProductForm: () => void;
}

/**
 * Tous les ajouts au stock derrière un seul bouton : le ticket d'abord (le plus rapide), puis le
 * code-barres et l'ajout rapide ; l'inventaire et la fiche complète restent à portée, plus bas.
 */
export function AddStockSheet({ open, onOpenChange, reviewing, onBarcode, onQuick, onProductForm }: AddStockSheetProps) {
  const navigate = useNavigate();
  const then = (action: () => void) => () => {
    onOpenChange(false);
    action();
  };
  const tiles = [
    { emoji: 'receipt', title: 'Scanner un ticket', hint: 'Tout ton panier en une photo', tint: 'bg-sky', action: () => navigate('/shopping/ticket') },
    { emoji: 'camera', title: 'Code-barres', hint: 'Produit par produit', tint: 'bg-lilac', action: onBarcode },
    { emoji: 'package', title: 'Ajout rapide', hint: 'Nom, quantité, unité', tint: 'bg-peach', action: onQuick },
  ];
  return (
    <KitchenSheet open={open} onOpenChange={onOpenChange} title="Ajouter au stock">
      <div className="px-5 pb-8 pt-4">
        <h2 className="text-k26 font-extrabold tracking-[-0.03em] text-ink">Ajouter au stock</h2>
        <p className="mt-1 text-k15 text-ink-3">Le plus rapide : scanne ton ticket en sortant du magasin.</p>
        <div className="mt-5 grid grid-cols-2 gap-3">
          {tiles.map((tile, index) => (
            <Pressable
              key={tile.title}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...spring, delay: 0.05 + index * 0.05 }}
              onClick={then(tile.action)}
              className={cn('flex min-h-[148px] flex-col justify-between rounded-[26px] p-4 text-left', tile.tint, index === 0 && 'col-span-2 min-h-[116px] flex-row items-center p-5')}
            >
              <Emoji name={tile.emoji} size={index === 0 ? 64 : 48} className={index === 0 ? 'order-2' : ''} />
              <span>
                <span className={cn('block font-bold leading-tight tracking-[-0.01em] text-ink', index === 0 ? 'text-k20' : 'text-k16')}>{tile.title}</span>
                <span className={cn('mt-0.5 block text-ink-2', index === 0 ? 'text-k14' : 'text-k13 leading-snug')}>{tile.hint}</span>
              </span>
            </Pressable>
          ))}
        </div>
        <ul className="mt-4 divide-y divide-line">
          <li>
            <button type="button" onClick={then(() => navigate('/pantry/inventory/review'))} className="flex min-h-12 w-full items-center gap-3 py-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ink">
              <Emoji name="check" size={26} />
              <span className="flex-1 text-k16 font-semibold text-ink">{reviewing ? 'Reprendre l’inventaire' : 'Faire l’inventaire'}</span>
              <ChevronRight className="size-4 text-ink-3" aria-hidden="true" />
            </button>
          </li>
          <li>
            <button type="button" onClick={then(onProductForm)} className="flex min-h-12 w-full items-center gap-3 py-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ink">
              <Emoji name="jar" size={26} />
              <span className="flex-1 text-k16 font-semibold text-ink">Fiche produit complète</span>
              <ChevronRight className="size-4 text-ink-3" aria-hidden="true" />
            </button>
          </li>
        </ul>
      </div>
    </KitchenSheet>
  );
}
