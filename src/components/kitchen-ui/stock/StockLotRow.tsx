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

/** Largeur des deux actions révélées par le glissement. */
const ACTION_WIDTH = 168;
/** Au-delà de ce déplacement ou de cette vitesse vers la gauche, la ligne reste ouverte. */
const OPEN_OFFSET_PX = 60;
const OPEN_VELOCITY = 400;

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
 * Un glissement vers la gauche révèle le geste rapide et « Fini » ; un appui ouvre la fiche, qui
 * offre les mêmes actions à VoiceOver et au clavier.
 */
export function StockLotRow({
  id, name, quantity, unit, note, freshness, emoji, photoUrl, step, pending, failed, disabled, onStep, onFinish, onOpen, onRetry,
  selecting = false, selected = false, onToggle,
}: StockLotRowProps) {
  // Un lot épuisé n'a plus rien à retirer : ni geste rapide ni « Fini », seulement sa fiche.
  const swipeable = quantity > 0 && !selecting;
  const x = useMotionValue(0);
  // Les actions restent invisibles tant que la ligne n'a pas bougé : sinon leur rouge déborde aux coins arrondis.
  const actionsOpacity = useTransform(x, [-12, 0], [1, 0]);
  const [revealed, setRevealed] = useState(false);
  const dragged = useRef(false);

  const settle = (_: unknown, info: PanInfo) => {
    const open = info.offset.x < -OPEN_OFFSET_PX || info.velocity.x < -OPEN_VELOCITY;
    setRevealed(open);
    animate(x, open ? -ACTION_WIDTH : 0, spring);
  };
  useEffect(() => {
    // Une ligne ne reste pas ouverte quand ses actions deviennent indisponibles : elle ne pourrait plus se refermer au doigt.
    if ((disabled || !swipeable) && revealed) {
      setRevealed(false);
      animate(x, 0, spring);
    }
  }, [disabled, swipeable, revealed, x]);
  const close = () => {
    setRevealed(false);
    animate(x, 0, spring);
  };
  const act = (action: () => void) => () => {
    close();
    action();
  };

  return (
    <motion.li
      layout
      id={`stock-${id}`}
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ ...spring, opacity: { duration: 0.2 } }}
      className="relative overflow-hidden border-b border-line last:border-0"
    >
      {swipeable && <motion.div className="absolute inset-y-0 right-0 flex" style={{ width: ACTION_WIDTH, opacity: actionsOpacity }} aria-hidden={!revealed}>
        {step && (
          <button
            type="button"
            tabIndex={revealed ? 0 : -1}
            disabled={disabled}
            onClick={act(() => onStep(step))}
            className="flex flex-1 flex-col items-center justify-center gap-0.5 bg-[#e4e4ea] text-k13 font-semibold text-ink"
          >
            <span className="text-k20 font-bold leading-none">{quickStepLabel(step)}</span>
            {step === 'half' ? 'la moitié' : unit}
          </button>
        )}
        <button
          type="button"
          tabIndex={revealed ? 0 : -1}
          disabled={disabled}
          onClick={act(onFinish)}
          className="flex flex-1 flex-col items-center justify-center gap-1 bg-[#ff3b30] text-k13 font-semibold text-white"
        >
          <Emoji name="check" size={22} />
          Fini
        </button>
      </motion.div>}
      <motion.div
        drag={disabled || !swipeable ? false : 'x'}
        dragDirectionLock
        dragConstraints={{ left: -ACTION_WIDTH, right: 0 }}
        dragElastic={{ left: 0.15, right: 0 }}
        onDragStart={() => { dragged.current = true; }}
        onDragEnd={settle}
        style={{ x }}
        className="relative bg-white"
      >
        <button
          type="button"
          aria-label={[`${name}, ${formatNumber(quantity)} ${unitText(quantity, unit)}`, note, freshness.label, pending && 'envoi en cours', failed && 'correction à renvoyer'].filter(Boolean).join(', ')}
          onPointerDown={() => { dragged.current = false; }}
          aria-pressed={selecting ? selected : undefined}
          onClick={() => {
            // Le clic qui termine un glissement ne compte pas ; le drapeau est consommé, pour que le clavier et VoiceOver ouvrent toujours la fiche.
            const wasDrag = dragged.current;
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
                <span className={`grid size-[22px] place-items-center rounded-full border-2 transition-colors ${selected ? 'border-ink bg-ink text-white' : 'border-ink-3/40'}`}>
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
