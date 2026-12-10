import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { MessageCircle, X } from 'lucide-react';
import type { CookingSession } from '@/services/cookingSessions';
import { recipeDetailPath } from '@/lib/recipeLinks';
import { openTaskHelp } from '@/lib/taskHelp';
import { Pressable } from '../Pressable';
import { filledSteps, MAX_PROGRESS_SEGMENTS, stepPosition } from './cookingLook';

const roundTop = 'grid size-11 shrink-0 place-items-center rounded-full bg-canvas text-ink outline-none focus-visible:ring-2 focus-visible:ring-ink/40';

export interface CookingFrameProps {
  /** La barre du haut : fermer, progression, aide. */
  top?: ReactNode;
  children: ReactNode;
  /** Ce qui reste en bas, au-dessus du bord de l'écran : la bannière des minuteurs, puis les actions. */
  bottom?: ReactNode;
  timerAlarm?: boolean;
  onClickCapture?: () => void;
}

/**
 * Le mode cuisine prend tout l'écran (prototype validé) : la barre du haut et la barre d'onglets de l'app
 * sont masquées sur cette route (AppNavigation). Le contenu défile entre une barre du haut et des actions
 * fixes en bas, à portée de pouce.
 */
export function CookingFrame({ top, children, bottom, timerAlarm, onClickCapture }: CookingFrameProps) {
  return (
    <div data-timer-alarm={timerAlarm ? 'true' : undefined} onClickCapture={onClickCapture}
      className="fixed inset-0 z-30 flex flex-col bg-white font-kitchen text-ink">
      {top && <div className="shrink-0 px-4 pt-[max(10px,env(safe-area-inset-top))]"><div className="mx-auto w-full max-w-[680px]">{top}</div></div>}
      <div data-cooking-scroll="" className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain">
        <div className="mx-auto w-full max-w-[680px] px-5 pb-10">{children}</div>
      </div>
      {bottom && (
        <div className="shrink-0 px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-2">
          <div className="mx-auto w-full max-w-[680px]">{bottom}</div>
        </div>
      )}
    </div>
  );
}

/** La croix (vers la fiche recette, la progression reste sur l'appareil), la progression par étapes et l'aide. */
export function CookingTopBar({ session }: { session: CookingSession }) {
  return (
    <div className="flex h-14 items-center gap-3">
      <Link to={recipeDetailPath(session.recipe, session.servings, session.meal?.id)} aria-label="Fermer : revenir à la recette" className={roundTop}>
        <X className="size-5" strokeWidth={2.4} aria-hidden="true" />
      </Link>
      <StepProgress session={session} />
      {/* La barre de l'app est masquée : la même aide, avec le même contexte (recette, portions, étape). */}
      <Pressable aria-label="Aide" aria-haspopup="dialog" onClick={event => openTaskHelp(event.currentTarget)} className={roundTop}>
        <MessageCircle className="size-5" strokeWidth={2.2} aria-hidden="true" />
      </Pressable>
    </div>
  );
}

/** Décorative : « Étape N sur M » et l'état sont dits en texte. */
function StepProgress({ session }: { session: CookingSession }) {
  const { total } = stepPosition(session);
  const filled = filledSteps(session);
  const fill = (scale: number) => (
    <motion.div className="h-full origin-left rounded-full bg-ink" initial={false} animate={{ scaleX: scale }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }} />
  );
  if (total > MAX_PROGRESS_SEGMENTS) {
    return <div aria-hidden="true" className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-ink/10">{fill(filled / total)}</div>;
  }
  return (
    <div aria-hidden="true" className="flex min-w-0 flex-1 gap-1.5">
      {Array.from({ length: total }, (_, index) => (
        <div key={index} className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink/10">{fill(index < filled ? 1 : 0)}</div>
      ))}
    </div>
  );
}
