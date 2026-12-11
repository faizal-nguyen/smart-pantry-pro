import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, animate, motion, useMotionValue, useTransform, type PanInfo } from 'motion/react';
import { AnimateNumber } from 'motion-plus/react';
import { Check, RotateCw } from 'lucide-react';
import { APP_LOCALE, formatNumber } from '@smart/shared';
import type { StockStep } from '@/lib/stockSteps';
import { Emoji } from '../Emoji';
import { FreshChip } from '../FreshChip';
import { spring } from '../motion';
import { quickStepLabel, unitText, type LotFreshness } from './stockLook';

/** Largeur d'une action révélée par le glissement, de chaque côté de la ligne. */
const ACTION_WIDTH = 92;
/** Au-delà de ce déplacement ou de cette vitesse, la ligne reste ouverte sur son action. */
const OPEN_OFFSET_PX = 56;
const OPEN_VELOCITY = 400;
/** Un glissement au-delà de cette part de la largeur fait l'action tout de suite, comme dans Mail. */
const FULL_SWIPE_RATIO = 0.5;
/** Après un grand glissement, le temps laissé à la ligne pour quitter la liste avant de revenir en place. */
const RESET_AFTER_FULL_SWIPE_MS = 600;
/** Un doigt qui a bougé de plus que cela entre l'appui et le relâché glissait : ce n'est pas un appui. */
const TAP_SLOP_PX = 8;
/** Largeur supposée tant que la ligne n'a pas été mesurée. */
const FALLBACK_WIDTH = 360;

type Side = 'leading' | 'trailing';

export interface StockLotRowProps {
  id: string;
  name: string;
  /** La quantité montrée : celle d'un geste en attente d'envoi, ou celle du lot. */
  quantity: number;
  unit: string;
  /** « entamé », « ouvert le 04/12 »… */
  note?: string;
  freshness: LotFreshness;
  emoji: string;
  photoUrl?: string;
  /** Le geste rapide révélé par le glissement, s'il y en a un pour cette unité. */
  step: StockStep | null;
  pending?: boolean;
  failed?: boolean;
  disabled?: boolean;
  onStep: (step: StockStep) => void;
  onFinish: () => void;
  onOpen: () => void;
  onRetry?: () => void;
  /** Mode sélection : un appui coche ou décoche le produit, le glissement est coupé. */
  selecting?: boolean;
  selected?: boolean;
  onToggle?: () => void;
}

/**
 * Un lot du nouveau « Mon stock » : l'icône, le nom, ce qui reste et la fraîcheur, rien d'autre.
 * Comme Mail sur iPhone : vers la droite, le geste rapide (−1 ou ½) ; vers la gauche, « Fini ».
 * Un grand glissement fait l'action sans toucher le bouton. Un appui ouvre la fiche, qui offre les
 * mêmes actions à VoiceOver et au clavier.
 */
export function StockLotRow({
  id, name, quantity, unit, note, freshness, emoji, photoUrl, step, pending, failed, disabled, onStep, onFinish, onOpen, onRetry,
  selecting = false, selected = false, onToggle,
}: StockLotRowProps) {
  // Un lot épuisé n'a plus rien à retirer : ni geste rapide ni « Fini », seulement sa fiche.
  const swipeable = quantity > 0 && !selecting;
  const hasLeading = swipeable && step !== null;
  const rowRef = useRef<HTMLLIElement>(null);
  const x = useMotionValue(0);
  // Chaque côté reste invisible tant que la ligne n'a pas bougé vers lui : sinon sa couleur déborde aux coins arrondis.
  const leadingOpacity = useTransform(x, [0, 12], [0, 1]);
  const trailingOpacity = useTransform(x, [-12, 0], [1, 0]);
  // Passé le seuil du grand glissement, l'action grossit : lâcher la fera.
  const widthOf = () => rowRef.current?.offsetWidth || FALLBACK_WIDTH;
  const leadingScale = useTransform(x, value => (value > widthOf() * FULL_SWIPE_RATIO ? 1.15 : 1));
  const trailingScale = useTransform(x, value => (value < -widthOf() * FULL_SWIPE_RATIO ? 1.15 : 1));
  const [revealed, setRevealed] = useState<Side | null>(null);
  const dragged = useRef(false);
  const downAt = useRef<{ x: number; y: number } | null>(null);

  const close = () => {
    setRevealed(null);
    animate(x, 0, spring);
  };
  const settle = (_: unknown, info: PanInfo) => {
    const at = x.get();
    const full = widthOf() * FULL_SWIPE_RATIO;
    if (at < -full) {
      // La ligne part à gauche puis se vide ; si l'écriture est refusée, elle revient en place.
      setRevealed(null);
      void animate(x, -widthOf(), { type: 'tween', duration: 0.16 }).then(() => {
        onFinish();
        // Le lot vidé quitte la liste pendant ce temps ; une ligne restée là (écriture refusée) revient en place.
        window.setTimeout(() => { animate(x, 0, spring); }, RESET_AFTER_FULL_SWIPE_MS);
      });
      return;
    }
    if (hasLeading && step && at > full) {
      close();
      onStep(step);
      return;
    }
    if (at < -OPEN_OFFSET_PX || (at < 0 && info.velocity.x < -OPEN_VELOCITY)) {
      setRevealed('trailing');
      animate(x, -ACTION_WIDTH, spring);
      return;
    }
    if (hasLeading && (at > OPEN_OFFSET_PX || (at > 0 && info.velocity.x > OPEN_VELOCITY))) {
      setRevealed('leading');
      animate(x, ACTION_WIDTH, spring);
      return;
    }
    close();
  };
  useEffect(() => {
    // Une ligne ne reste pas ouverte quand ses actions deviennent indisponibles : elle ne pourrait plus se refermer au doigt.
    if ((disabled || !swipeable) && revealed) {
      setRevealed(null);
      animate(x, 0, spring);
    }
  }, [disabled, swipeable, revealed, x]);
  const act = (action: () => void) => () => {
    close();
    action();
  };

  return (
    <motion.li
      ref={rowRef}
      layout
      id={`stock-${id}`}
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ ...spring, opacity: { duration: 0.2 } }}
      className="relative overflow-hidden border-b border-line last:border-0"
    >
      {hasLeading && step && (
        <motion.div className={`absolute inset-0 flex justify-start bg-[#e4e4ea] dark:bg-[#3a3a3c] ${revealed === 'leading' ? '' : 'pointer-events-none'}`} style={{ opacity: leadingOpacity }} aria-hidden={revealed !== 'leading'}>
          <motion.button
            type="button"
            tabIndex={revealed === 'leading' ? 0 : -1}
            disabled={disabled}
            onClick={act(() => onStep(step))}
            style={{ width: ACTION_WIDTH, scale: leadingScale }}
            className="flex flex-col items-center justify-center gap-0.5 text-k13 font-semibold text-ink"
          >
            <span className="text-k20 font-bold leading-none">{quickStepLabel(step)}</span>
            {step === 'half' ? 'la moitié' : unit}
          </motion.button>
        </motion.div>
      )}
      {swipeable && (
        <motion.div className={`absolute inset-0 flex justify-end bg-[#ff3b30] ${revealed === 'trailing' ? '' : 'pointer-events-none'}`} style={{ opacity: trailingOpacity }} aria-hidden={revealed !== 'trailing'}>
          <motion.button
            type="button"
            tabIndex={revealed === 'trailing' ? 0 : -1}
            disabled={disabled}
            onClick={act(onFinish)}
            style={{ width: ACTION_WIDTH, scale: trailingScale }}
            className="flex flex-col items-center justify-center gap-1 text-k13 font-semibold text-white"
          >
            <Emoji name="check" size={22} />
            Fini
          </motion.button>
        </motion.div>
      )}
      <motion.div
        drag={disabled || !swipeable ? false : 'x'}
        dragDirectionLock
        dragConstraints={{ left: -widthOf(), right: hasLeading ? widthOf() : 0 }}
        dragElastic={{ left: 0.08, right: hasLeading ? 0.08 : 0 }}
        onDragStart={() => { dragged.current = true; }}
        onDragEnd={settle}
        style={{ x }}
        className="relative bg-flush"
      >
        <button
          type="button"
          aria-label={[`${name}, ${formatNumber(quantity)} ${unitText(quantity, unit)}`, note, freshness.label, pending && 'envoi en cours', failed && 'correction à renvoyer'].filter(Boolean).join(', ')}
          onPointerDown={event => { dragged.current = false; downAt.current = { x: event.clientX, y: event.clientY }; }}
          aria-pressed={selecting ? selected : undefined}
          onClick={event => {
            // Le clic qui termine un glissement ne compte pas. Un glissement rapide déclenche le clic avant que Motion
            // n'annonce le glissement (il le traite à l'image suivante) : la distance parcourue par le doigt tranche aussi.
            // Le clavier et VoiceOver (detail 0, sans appui) ouvrent toujours la fiche.
            const start = downAt.current;
            downAt.current = null;
            const moved = start !== null && event.detail > 0 && Math.hypot(event.clientX - start.x, event.clientY - start.y) > TAP_SLOP_PX;
            const wasDrag = dragged.current || moved;
            dragged.current = false;
            if (wasDrag) return;
            if (selecting) onToggle?.();
            else if (revealed) close();
            else onOpen();
          }}
          className="flex w-full items-center gap-3.5 px-3.5 py-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ink"
        >
          <AnimatePresence initial={false}>
            {selecting && (
              <motion.span key="check" aria-hidden="true" initial={{ width: 0, opacity: 0 }} animate={{ width: 26, opacity: 1 }} exit={{ width: 0, opacity: 0 }} transition={spring}
                className="grid shrink-0 place-items-center">
                <span className={`grid size-[22px] place-items-center rounded-full border-2 transition-colors ${selected ? 'border-ink bg-ink text-page' : 'border-ink-3/40'}`}>
                  {selected && <Check className="size-3.5" strokeWidth={3.2} />}
                </span>
              </motion.span>
            )}
          </AnimatePresence>
          <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-[16px] bg-canvas">
            {photoUrl ? <img src={photoUrl} alt="" className="size-full object-cover" loading="lazy" /> : <Emoji name={emoji} size={32} />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-k16 font-semibold text-ink">{name}</span>
            <span className="mt-0.5 flex items-center gap-1 text-k14 text-ink-3">
              <AnimateNumber locales={APP_LOCALE} className="tabular-nums">{quantity}</AnimateNumber>
              <span>{unitText(quantity, unit)}</span>
              {note && <span className="truncate">· {note}</span>}
              {pending && <span className="ml-1 size-1.5 shrink-0 rounded-full bg-soon" aria-hidden="true" />}
            </span>
          </span>
          {freshness.state === 'ok' || freshness.state === 'unknown'
            ? <span className="shrink-0 text-k14 font-medium tabular-nums text-ink-3">{freshness.label}</span>
            : <FreshChip freshness={freshness} />}
        </button>
        {failed && onRetry && (
          <button type="button" onClick={onRetry} aria-label={`Renvoyer la correction de ${name}`} className="mx-3.5 mb-3 inline-flex min-h-11 items-center gap-1.5 rounded-full bg-rose px-3 text-k13 font-semibold text-rose-ink">
            <RotateCw className="size-3.5" aria-hidden="true" /> Renvoyer
          </button>
        )}
      </motion.div>
    </motion.li>
  );
}
