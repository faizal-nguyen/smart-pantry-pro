import { motion, type HTMLMotionProps } from 'motion/react';
import { cn } from '@/lib/utils';
import { spring } from './motion';

export type PressableProps = HTMLMotionProps<'button'> & {
  /** Échelle pendant l'appui : 0,96 par défaut, plus bas pour les petites cibles. */
  scale?: number;
};

/** Bouton de la nouvelle interface : il s'enfonce légèrement, en ressort, sous le doigt. */
export function Pressable({ className, scale = 0.96, children, type = 'button', ...props }: PressableProps) {
  return (
    <motion.button
      type={type}
      whileTap={{ scale }}
      transition={spring}
      className={cn('cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ink/40', className)}
      {...props}
    >
      {children}
    </motion.button>
  );
}
