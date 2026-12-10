import { AnimatePresence, motion } from 'motion/react';
import { Check } from 'lucide-react';
import type { EquipmentEntry } from '@smart/shared';
import { cn } from '@/lib/utils';
import { Emoji } from '../Emoji';
import { Pressable } from '../Pressable';
import { spring } from '../motion';

export interface EquipmentTileProps {
  entry: EquipmentEntry;
  on: boolean;
  onToggle: () => void;
}

/** Une tuile d'appareil : un toucher coche ou décoche ; l'état est lu comme celui d'un bouton bascule. */
export function EquipmentTile({ entry, on, onToggle }: EquipmentTileProps) {
  return (
    <Pressable
      scale={0.94}
      aria-pressed={on}
      onClick={onToggle}
      className={cn(
        'relative flex min-h-[7rem] w-full flex-col items-center justify-center gap-2 rounded-[22px] border-2 px-2 py-3 text-center transition-colors focus-visible:ring-offset-2',
        on ? 'border-ink bg-ink text-white' : 'border-transparent bg-canvas text-ink hover:bg-line/60',
      )}
    >
      <motion.span animate={on ? { scale: [1, 1.2, 1], rotate: [0, -8, 0] } : { scale: 1, rotate: 0 }} transition={{ duration: 0.35 }}>
        <Emoji name={entry.icon} size={38} />
      </motion.span>
      <span className="text-k13 font-semibold leading-tight [overflow-wrap:anywhere]">{entry.label}</span>
      <AnimatePresence>
        {on && (
          <motion.span
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            exit={{ scale: 0 }}
            transition={spring}
            aria-hidden="true"
            className="absolute right-2 top-2 grid size-5 place-items-center rounded-full bg-fresh"
          >
            <Check className="size-3 text-white" strokeWidth={3.4} />
          </motion.span>
        )}
      </AnimatePresence>
    </Pressable>
  );
}
