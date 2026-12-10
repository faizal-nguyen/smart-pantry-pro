import { useId, useMemo, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { ChevronRight, Undo2 } from 'lucide-react';
import { COOKING_STATE_LABELS, type CookingSessionController } from '@/hooks/useCookingSessionController';
import type { UsedRow } from '@/lib/cookingReview';
import { amountText } from '@/lib/cookingReviewText';
import { recipeDetailPath } from '@/lib/recipeLinks';
import type { CookingSession } from '@/services/cookingSessions';
import { Emoji } from '../Emoji';
import { Pressable } from '../Pressable';
import { spring } from '../motion';
import { emojiForProduct } from '../stock/stockLook';
import { CookingAlert } from './CookingParts';
import { CookingFeedback } from './CookingFeedback';
import { COOKING_HEADING_ID, eyebrow, pageTitle } from './cookingLook';

const softSpring = { type: 'spring', stiffness: 260, damping: 30 } as const;
const BURSTS = 14;
const row = 'flex min-h-[52px] w-full items-center gap-3 px-4 text-left text-k16 font-semibold outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ink/40';

export interface CookingDoneProps {
  controller: CookingSessionController;
  session: CookingSession;
  alert: string | null;
  /** Ce que la revue confirmée a retiré, quand elle l'a été sur cet écran ; inconnu après une réouverture. */
  taken: UsedRow[] | null;
  /** La fin vient d'être confirmée ici : elle se fête ; rouverte plus tard, l'écran reste calme. */
  celebrate: boolean;
}

/**
 * Repas enregistré (prototype validé : « Bon appétit ! », éclats, « Ton stock, mis à jour »). La carte du
 * stock ne montre que ce que l'app sait : la revue confirmée sur cet écran, sinon rien. Puis voir le stock,
 * la recette, annuler le repas, et les trois retours de l'écran actuel.
 */
export function CookingDone({ controller: c, session, alert, taken, celebrate }: CookingDoneProps) {
  return (
    <>
      <Celebration live={celebrate} />
      <motion.div initial={celebrate ? { y: 20, opacity: 0 } : false} animate={{ y: 0, opacity: 1 }} transition={{ ...spring, delay: 0.25 }} className="text-center">
        <p role="status" className={eyebrow}>{COOKING_STATE_LABELS[session.state]}</p>
        <h1 id={COOKING_HEADING_ID} tabIndex={-1} className="mt-1 text-ink outline-none">
          <span className="block text-k34 !font-extrabold leading-tight !tracking-[-0.04em]">Bon appétit !</span>
          <span className="mt-1 block break-words text-k18 font-semibold tracking-[-0.01em] text-ink-2">{session.name}</span>
        </h1>
        <p role="status" className="mx-auto mt-2 max-w-[340px] text-k15 leading-snug text-ink-3">Le stock et le journal sont confirmés. Ce repas ne sera pas enregistré une deuxième fois.</p>
      </motion.div>
      <CookingAlert message={alert} />
      {taken && <StockCard rows={taken} animate={celebrate} />}
      <ul className="mt-5 overflow-hidden rounded-[22px] bg-canvas">
        <li className="border-b border-line">
          <Link to="/pantry/inventory" className={`${row} text-ink`}><span className="flex-1">Voir mon stock</span><ChevronRight className="size-5 text-ink-3" aria-hidden="true" /></Link>
        </li>
        <li className="border-b border-line">
          <Link to={recipeDetailPath(session.recipe, session.servings, session.meal?.id)} className={`${row} text-ink`}>
            <span className="flex-1">Mettre la recette en favori</span><ChevronRight className="size-5 text-ink-3" aria-hidden="true" />
          </Link>
        </li>
        <li>
          {/* Le bouton garde le focus pendant l'annulation (aria-disabled) ; annulé, la cuisine passe à « abandonnée ». */}
          <Pressable scale={0.98} aria-disabled={c.busy || undefined} onClick={() => { if (!c.busy) c.undoMeal(); }} className={`${row} text-rose-ink aria-disabled:opacity-50`}>
            <Undo2 className="size-5" aria-hidden="true" /><span className="flex-1">{c.busy ? 'Annulation…' : 'Annuler ce repas'}</span>
          </Pressable>
        </li>
      </ul>
      <CookingFeedback key={`${c.user.id}:${session.id}`} owner={c.user.id} recipe={session.recipe} />
    </>
  );
}

function Celebration({ live }: { live: boolean }) {
  const reduced = useReducedMotion();
  const bursts = useMemo(() => Array.from({ length: BURSTS }, (_, index) => {
    const angle = (index / BURSTS) * Math.PI * 2, distance = 110 + (index % 3) * 30;
    return { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance * 0.8, emoji: ['sparkles', 'party', 'fire'][index % 3], rotate: (index % 2 ? 1 : -1) * 40 };
  }), []);
  return (
    <div className="relative mx-auto mt-6 grid size-[116px] place-items-center" aria-hidden="true">
      {live && !reduced && bursts.map((burst, index) => (
        <motion.span key={index} className="pointer-events-none absolute" initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
          animate={{ x: burst.x, y: burst.y, scale: [0, 1, 0.6], opacity: [1, 1, 0], rotate: burst.rotate }}
          transition={{ duration: 1.3, ease: [0.22, 1, 0.36, 1], delay: 0.15 }}>
          <Emoji name={burst.emoji} size={26} />
        </motion.span>
      ))}
      <motion.div initial={live ? { scale: 0, rotate: -25 } : false} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 13, delay: 0.05 }}>
        <Emoji name="party" size={104} />
      </motion.div>
    </div>
  );
}

/** Ce que la revue confirmée a retiré, lot par lot : avant (barré) → après, dans l'unité du lot. */
function StockCard({ rows, animate }: { rows: UsedRow[]; animate: boolean }) {
  const id = useId();
  const lines = rows.flatMap(item => item.lines.map(line => ({ key: `${item.index}:${line.lot.id}`, line })));
  return (
    <motion.section aria-labelledby={id} initial={animate ? { y: 30, opacity: 0 } : false} animate={{ y: 0, opacity: 1 }} transition={{ ...softSpring, delay: 0.4 }}
      className="mt-6 rounded-[28px] bg-white p-2 text-ink shadow-card ring-1 ring-line">
      <div className="flex items-center justify-between gap-3 px-3 pb-1 pt-2">
        {/* Le serveur ne renvoie pas les quantités : la carte montre ce que la revue confirmée retire, sans prétendre relire le stock. */}
        <h2 id={id} className="text-k15 font-bold">Retiré de ton stock</h2>
      </div>
      {lines.length ? (
        <ul>
          {lines.map(({ key, line }, index) => (
            <motion.li key={key} initial={animate ? { opacity: 0, x: -10 } : false} animate={{ opacity: 1, x: 0 }} transition={{ ...spring, delay: 0.5 + index * 0.06 }}
              className="flex items-center gap-3 rounded-[18px] px-2 py-1.5">
              <span className="grid size-10 shrink-0 place-items-center rounded-[13px] bg-canvas" aria-hidden="true"><Emoji name={emojiForProduct(line.lot.product_name)} size={26} /></span>
              <span className="min-w-0 flex-1 break-words text-k15 font-semibold">{line.lot.product_name}<span className="sr-only">, </span></span>
              <Change before={amountText(line.before, line.lot.unit)} after={line.after > 0 ? amountText(line.after, line.lot.unit) : null} />
            </motion.li>
          ))}
        </ul>
      ) : <p className="px-3 py-2 text-k15 text-ink-2">Rien n’a été retiré de ton stock.</p>}
      <p className="px-3 pb-2 pt-1 text-k12 text-ink-3">D’après ta revue confirmée.</p>
    </motion.section>
  );
}

function Change({ before, after }: { before: string; after: string | null }) {
  return (
    <span className="flex shrink-0 items-baseline gap-1.5 tabular-nums">
      <span className="text-k13 font-medium text-ink-3 line-through decoration-ink/30">{before}</span>
      <span aria-hidden="true" className="text-k13 text-ink-3">→</span>
      {after ? <><span className="sr-only">il reste </span><span className="text-k16 font-bold">{after}</span></> : <span className="text-k16 font-bold text-rose-ink">épuisé</span>}
    </span>
  );
}

/** La confirmation envoyée attend son reçu : le même bouton vérifie, puis reprend la même commande. */
export function CookingPending({ session, alert }: { session: CookingSession; alert: string | null }) {
  return (
    <EndHeader session={session} emoji="receipt" alert={alert}>
      La saisie envoyée est conservée. Le bouton vérifie le reçu puis reprend la même commande si nécessaire.
    </EndHeader>
  );
}

/** Abandonnée (ou repas annulé) : rien de plus à faire ici, la recette reste à un geste. */
export function CookingAbandoned({ session, alert }: { session: CookingSession; alert: string | null }) {
  return <EndHeader session={session} emoji="plate" alert={alert} />;
}

function EndHeader({ session, emoji, alert, children }: { session: CookingSession; emoji: string; alert: string | null; children?: ReactNode }) {
  return (
    <>
      <span className="mt-8 grid size-20 place-items-center rounded-[26px] bg-canvas" aria-hidden="true"><Emoji name={emoji} size={52} /></span>
      <p role="status" className={`mt-5 ${eyebrow}`}>{COOKING_STATE_LABELS[session.state]}</p>
      <h1 id={COOKING_HEADING_ID} tabIndex={-1} className={`mt-1 ${pageTitle}`}>{session.name}</h1>
      {children && <p className="mt-3 text-k16 leading-relaxed text-ink-2">{children}</p>}
      <CookingAlert message={alert} />
    </>
  );
}
