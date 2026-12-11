import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Plus } from 'lucide-react';
import type { StockMissing } from '@smart/shared';
import { cn } from '@/lib/utils';
import { Emoji } from '../Emoji';
import { Pressable } from '../Pressable';
import { spring } from '../motion';
import { emojiForProduct } from '../stock/stockLook';
import { capitalized, namesLine } from './todayLook';

export interface MissingCardProps {
  toBuy: readonly StockMissing[];
  /** « ce soir » : le moment du repas. */
  moment: string;
  /** Déjà sur la liste de courses, avant ou par ce bouton. */
  onList: boolean;
  /** Ajoute les manquants aux courses ; vrai s'ils y sont. */
  onAdd: () => Promise<boolean>;
}

/**
 * Ce qui manque pour le repas, sous sa photo (prototype validé) : un bouton l'ajoute aux courses, puis la
 * carte passe au vert. Les noms viennent de l'évaluation de la recette par le serveur.
 */
export function MissingCard({ toBuy, moment, onList, onAdd }: MissingCardProps) {
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(false);
  const done = onList || added;
  const names = [...new Set(toBuy.map(item => item.ingredient_name.trim()).filter(Boolean))];
  const single = names.length === 1 ? capitalized(names[0]) : null;
  const title = done
    ? (single ? `${single} dans tes courses` : 'Dans tes courses')
    : (single ? `Il manque : ${names[0].trim()}` : `Il manque ${names.length} ingrédients`);
  const detail = done ? `Tout sera prêt pour ${moment}` : (single ? `À acheter pour ${moment}` : capitalized(namesLine(names)));

  const add = async () => {
    if (adding || done) return;
    setAdding(true);
    try { setAdded(await onAdd()); } finally { setAdding(false); }
  };

  return (
    <div className={cn('mx-4 mt-3 flex items-center gap-3 rounded-[26px] p-3 transition-colors duration-300 motion-reduce:transition-none', done ? 'bg-mint' : 'bg-peach')}>
      <div className="grid size-[52px] shrink-0 place-items-center rounded-[18px] bg-elevated/80">
        <Emoji name={emojiForProduct(names[0] ?? '')} size={34} />
      </div>
      <div className="min-w-0 flex-1" aria-live="polite">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={done ? 'done' : 'missing'} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }}>
            <p className="truncate text-k16 font-semibold text-ink">{title}</p>
            <p className="line-clamp-2 text-k14 text-ink-3">{detail}</p>
          </motion.div>
        </AnimatePresence>
      </div>
      <AnimatePresence mode="popLayout" initial={false}>
        {done ? (
          <motion.span key="done" initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.4, opacity: 0 }} transition={spring}
            className="grid size-11 shrink-0 place-items-center rounded-full bg-fresh text-page" aria-hidden="true">
            <Check className="size-5" strokeWidth={3} />
          </motion.span>
        ) : (
          <motion.div key="add" exit={{ scale: 0.6, opacity: 0 }} transition={{ duration: 0.15 }} className="shrink-0">
            <Pressable onClick={() => void add()} disabled={adding} aria-busy={adding}
              className="flex h-11 items-center gap-1 rounded-full bg-ink pl-3.5 pr-4 text-k15 font-semibold text-page disabled:opacity-70">
              <Plus className="size-4" strokeWidth={3} aria-hidden="true" />
              {adding ? 'Ajout…' : 'Ajouter'}
              <span className="sr-only"> aux courses</span>
            </Pressable>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
