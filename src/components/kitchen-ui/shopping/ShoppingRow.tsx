import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { animate, motion, useMotionValue, useTransform, type PanInfo } from 'motion/react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Emoji } from '../Emoji';
import { spring } from '../motion';

/** Largeur de « Retirer », révélé par un glissement vers la gauche. */
const ACTION_WIDTH = 92;
/** Au-delà de ce déplacement ou de cette vitesse, la ligne reste ouverte sur « Retirer ». */
const OPEN_OFFSET_PX = 56;
const OPEN_VELOCITY = 400;
/** Un glissement au-delà de cette part de la largeur retire tout de suite, comme dans Rappels. */
const FULL_SWIPE_RATIO = 0.5;
/** Un doigt qui a bougé de plus que cela entre l'appui et le relâché glissait : ce n'est pas un appui. */
const TAP_SLOP_PX = 8;
const FALLBACK_WIDTH = 360;

export interface ShoppingRowProps {
  /** L'identifiant de l'article, pour rendre le focus à la bonne ligne. */
  id: string;
  name: string;
  /** « 2 L » */
  quantity: string;
  /** Le prix de la ligne, ou « prix à revoir ». */
  price: string | null;
  emoji: string;
  checked: boolean;
  /** Des achats sont en cours de rangement : la ligne attend (ni cochage, ni retrait, ni modification). */
  locked?: boolean;
  onToggle: () => void;
  onEdit: () => void;
  onRemove: () => void;
}

/**
 * Un article des nouvelles courses. Un appui sur la ligne coche (le geste du magasin) ; la quantité
 * ouvre la modification, qui offre aussi « Retirer » au clavier et à VoiceOver ; un glissement vers
 * la gauche retire, avec « Annuler » ensuite.
 */
export function ShoppingRow({ id, name, quantity, price, emoji, checked, locked = false, onToggle, onEdit, onRemove }: ShoppingRowProps) {
  const rowRef = useRef<HTMLLIElement>(null);
  const x = useMotionValue(0);
  const actionOpacity = useTransform(x, [-12, 0], [1, 0]);
  const widthOf = () => rowRef.current?.offsetWidth || FALLBACK_WIDTH;
  const actionScale = useTransform(x, value => (value < -widthOf() * FULL_SWIPE_RATIO ? 1.15 : 1));
  const [revealed, setRevealed] = useState(false);
  const dragged = useRef(false);
  const downAt = useRef<{ x: number; y: number } | null>(null);

  const close = () => {
    setRevealed(false);
    animate(x, 0, spring);
  };
  const settle = (_: unknown, info: PanInfo) => {
    const at = x.get();
    if (at < -widthOf() * FULL_SWIPE_RATIO) {
      setRevealed(false);
      void animate(x, -widthOf(), { type: 'tween', duration: 0.16 }).then(() => { onRemove(); });
      return;
    }
    if (at < -OPEN_OFFSET_PX || (at < 0 && info.velocity.x < -OPEN_VELOCITY)) {
      setRevealed(true);
      animate(x, -ACTION_WIDTH, spring);
      return;
    }
    close();
  };
  /**
   * Un clic qui termine un glissement n'est pas un appui (même raisonnement que la ligne de Stock), qu'il
   * parte du nom ou de la quantité. Au clavier (detail 0), c'est toujours un appui.
   */
  const isTap = (event: MouseEvent) => {
    const start = downAt.current;
    const wasDrag = event.detail > 0 && (dragged.current || (start !== null && Math.hypot(event.clientX - start.x, event.clientY - start.y) > TAP_SLOP_PX));
    downAt.current = null;
    dragged.current = false;
    return !wasDrag;
  };
  // Une ligne remise en place (retrait refusé, puis rendue par la liste) ne reste pas hors de l'écran.
  useEffect(() => () => { x.set(0); }, [x]);

  return (
    <motion.li
      ref={rowRef}
      layout
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ ...spring, opacity: { duration: 0.2 } }}
      className="relative overflow-hidden border-b border-line last:border-0"
    >
      <motion.div className={cn('absolute inset-0 flex justify-end bg-[#ff3b30]', !revealed && 'pointer-events-none')} style={{ opacity: actionOpacity }} aria-hidden={!revealed}>
        <motion.button
          type="button"
          tabIndex={revealed ? 0 : -1}
          disabled={locked}
          onClick={() => { close(); onRemove(); }}
          style={{ width: ACTION_WIDTH, scale: actionScale }}
          className="flex flex-col items-center justify-center gap-1 text-k13 font-semibold text-white"
        >
          <Emoji name="basket" size={22} />
          Retirer
        </motion.button>
      </motion.div>
      <motion.div
        drag={locked ? false : 'x'}
        dragDirectionLock
        dragConstraints={{ left: -widthOf(), right: 0 }}
        dragElastic={{ left: 0.08, right: 0 }}
        onDragStart={() => { dragged.current = true; }}
        onDragEnd={settle}
        onPointerDownCapture={event => { dragged.current = false; downAt.current = { x: event.clientX, y: event.clientY }; }}
        style={{ x }}
        className={cn('relative flex items-center', checked ? 'bg-canvas' : 'bg-flush')}
      >
        <button
          type="button"
          role="checkbox"
          aria-checked={checked}
          aria-label={`${name}, ${quantity}${price ? `, ${price}` : ''}`}
          data-shopping-row={id}
          disabled={locked}
          onClick={event => {
            if (!isTap(event)) return;
            if (revealed) close();
            else onToggle();
          }}
          className="flex min-w-0 flex-1 items-center gap-3.5 py-3 pl-3.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ink disabled:opacity-60"
        >
          <motion.span
            aria-hidden="true"
            animate={{ scale: checked ? [1, 1.18, 1] : 1 }}
            transition={{ duration: 0.28 }}
            className={cn('grid size-7 shrink-0 place-items-center rounded-full border-2 transition-colors',
              checked ? 'border-fresh bg-fresh text-page' : 'border-ink/20 bg-elevated')}
          >
            {checked && <Check className="size-4" strokeWidth={3.5} />}
          </motion.span>
          <span className={cn('grid size-11 shrink-0 place-items-center rounded-[14px] bg-canvas transition-opacity', checked && 'bg-elevated opacity-50')}>
            <Emoji name={emoji} size={30} />
          </span>
          <span className="min-w-0 flex-1">
            <span className={cn('block truncate text-k16 font-semibold transition-colors', checked ? 'text-ink-3 line-through decoration-ink/30' : 'text-ink')}>{name}</span>
            {price && <span className={cn('block truncate text-k13', price === 'prix à revoir' ? 'text-amber-ink' : 'text-ink-3')}>{price}</span>}
          </span>
        </button>
        <button
          type="button"
          disabled={locked}
          onClick={event => {
            if (!isTap(event)) return;
            if (revealed) close();
            else onEdit();
          }}
          aria-label={`${quantity}, modifier ${name}`}
          className={cn('mr-2 min-h-11 shrink-0 rounded-full px-3 text-k15 font-semibold tabular-nums outline-none transition-colors hover:bg-canvas focus-visible:ring-2 focus-visible:ring-ink disabled:opacity-60',
            checked ? 'text-ink-3' : 'text-ink-2')}
        >
          {quantity}
        </button>
      </motion.div>
    </motion.li>
  );
}
