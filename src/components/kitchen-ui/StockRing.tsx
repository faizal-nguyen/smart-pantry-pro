import { motion } from 'motion/react';
import { spring } from './motion';

export interface StockRingProps {
  /** Les ingrédients que le stock couvre… */
  have: number;
  /** …sur ceux de la recette. */
  total: number;
  size?: number;
  stroke?: number;
  /** Le fond de l'anneau : blanc translucide sur une photo, gris sur une carte claire. */
  trackClassName?: string;
}

/** Anneau « 7/8 en stock » : la part des ingrédients que le stock couvre. Décoratif, le texte à côté le dit. */
export function StockRing({ have, total, size = 40, stroke = 4, trackClassName = 'stroke-white/25' }: StockRingProps) {
  const radius = (size - stroke) / 2;
  const length = 2 * Math.PI * radius;
  const part = total > 0 ? Math.min(1, Math.max(0, have / total)) : 0;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true" className="-rotate-90">
      <circle cx={size / 2} cy={size / 2} r={radius} fill="none" strokeWidth={stroke} className={trackClassName} />
      <motion.circle
        cx={size / 2} cy={size / 2} r={radius} fill="none" strokeWidth={stroke} strokeLinecap="round" className="stroke-fresh"
        strokeDasharray={length} initial={{ strokeDashoffset: length }} animate={{ strokeDashoffset: length * (1 - part) }} transition={spring}
      />
    </svg>
  );
}
