import { motion } from 'motion/react';
import { cn } from '@/lib/utils';
import { Emoji } from './Emoji';
import { spring } from './motion';

/** Nuage d'icônes : position (%), taille. */
const CLOUD = [
  { e: 'carrot', x: 12, y: 8, s: 58 }, { e: 'egg', x: 62, y: 2, s: 50 }, { e: 'cheese', x: 80, y: 26, s: 62 },
  { e: 'tomato', x: 4, y: 40, s: 54 }, { e: 'noodles', x: 36, y: 22, s: 84 }, { e: 'fish', x: 70, y: 56, s: 58 },
  { e: 'broccoli', x: 24, y: 62, s: 60 }, { e: 'bread', x: 52, y: 74, s: 50 }, { e: 'lemon', x: 86, y: 78, s: 44 },
  { e: 'milk', x: 2, y: 80, s: 46 },
];

export interface EmojiCloudProps {
  /** La hauteur et la place du nuage ; les icônes se placent en pourcentage de cette boîte. */
  className?: string;
  /** Multiplie la taille des icônes (1 = taille de l'accueil). */
  scale?: number;
}

/** Les aliments qui flottent sur l'accueil et la connexion ; purement décoratif. */
export function EmojiCloud({ className, scale = 1 }: EmojiCloudProps) {
  return (
    <div className={cn('relative mx-auto w-full max-w-[420px]', className)} aria-hidden="true">
      {CLOUD.map((item, i) => (
        <motion.div key={item.e} className="absolute" style={{ left: `${item.x}%`, top: `${item.y}%` }}
          initial={{ scale: 0, rotate: -20, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }}
          transition={{ ...spring, delay: 0.08 + i * 0.06 }}>
          <motion.div animate={{ y: [0, -8 - (i % 3) * 3, 0], rotate: [0, i % 2 ? 6 : -6, 0] }}
            transition={{ duration: 3 + (i % 4) * 0.6, repeat: Infinity, ease: 'easeInOut', delay: i * 0.2 }}>
            <Emoji name={item.e} size={Math.round(item.s * scale)} />
          </motion.div>
        </motion.div>
      ))}
    </div>
  );
}
