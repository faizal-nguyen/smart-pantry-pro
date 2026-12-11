import { useId, useState } from 'react';
import { AnimatePresence, motion, type PanInfo } from 'motion/react';
import { ChevronDown } from 'lucide-react';
import type { CookingSessionController } from '@/hooks/useCookingSessionController';
import { portionsText, useStepIngredients } from '@/hooks/useStepIngredients';
import { ingredientAmount } from '@/lib/ingredientAmount';
import type { CookingSession } from '@/services/cookingSessions';
import { DishPhoto } from '../DishPhoto';
import { Emoji } from '../Emoji';
import { emojiForProduct } from '../stock/stockLook';
import { IngredientRow, ServingsStepper } from './CookingParts';
import { NO_STEP_TEXT, stepPosition, swipeStep } from './cookingLook';

const softSpring = { type: 'spring', stiffness: 260, damping: 30 } as const;
const slide = {
  enter: (direction: number) => ({ x: direction * 80, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit: (direction: number) => ({ x: direction * -80, opacity: 0 }),
};

export interface CookingStepViewProps {
  controller: CookingSessionController;
  session: CookingSession;
  photo: string | null;
  /** Le sens du dernier changement d'étape : l'étape suivante arrive de la droite. */
  direction: number;
  onStep: (delta: number) => void;
}

/**
 * Une étape à la fois, en très grand (prototype validé) : « Étape N sur M » (le focus s'y pose à chaque
 * étape), le texte, les ingrédients qu'elle nomme en tuiles. Un glissement horizontal change d'étape, sans
 * jamais terminer la cuisine : la fin passe par le bouton du bas.
 */
export function CookingStepView({ controller: c, session, photo, direction, onStep }: CookingStepViewProps) {
  const { number, total } = stepPosition(session);
  const text = session.steps[session.step] ?? NO_STEP_TEXT;
  const onDragEnd = (_: unknown, info: PanInfo) => {
    const delta = swipeStep(info.offset.x, info.velocity.x, session.step, session.steps.length);
    if (delta) onStep(delta);
  };
  return (
    <>
      <h1 className="sr-only">{session.name}</h1>
      <motion.div drag="x" dragConstraints={{ left: 0, right: 0 }} dragElastic={0.18} dragDirectionLock onDragEnd={onDragEnd}
        className="relative touch-pan-y">
        <AnimatePresence mode="popLayout" custom={direction} initial={false}>
          <motion.div key={session.step} custom={direction} variants={slide} initial="enter" animate="center" exit="exit" transition={softSpring} className="pt-6">
            <div className="flex items-center gap-2.5">
              <span className="relative size-8 shrink-0 overflow-hidden rounded-full"><DishPhoto imageUrl={photo} fallbackSize={20} /></span>
              <h2 ref={c.stepHeading} tabIndex={-1} className="text-k15 font-semibold text-ink-3 outline-none">Étape {number} sur {total}</h2>
            </div>
            <p className="mt-5 whitespace-pre-wrap break-words text-k30 font-bold leading-[1.22] tracking-[-0.025em] text-ink">{text}</p>
            <StepTiles session={session} text={session.steps[session.step] ?? ''} />
          </motion.div>
        </AnimatePresence>
      </motion.div>
    </>
  );
}

/** Les ingrédients que l'étape nomme (mots exacts : rien plutôt qu'une liste fausse), pour toute la recette. */
function StepTiles({ session, text }: { session: CookingSession; text: string }) {
  const id = useId();
  const groups = useStepIngredients(text, session.ingredients, session.servings, session.base_servings);
  if (!groups.length) return null;
  return (
    <section aria-labelledby={id} className="mt-7">
      <h3 id={id} className="text-k14 font-semibold text-ink-3">Dans cette étape</h3>
      <ul aria-labelledby={id} className="mt-2 flex flex-wrap gap-2">
        {groups.map(group => (
          <li key={group.index} className="flex min-h-14 max-w-full items-center gap-2.5 rounded-[18px] bg-canvas py-2 pl-2 pr-4">
            <span className="grid size-10 shrink-0 place-items-center rounded-[13px] bg-elevated" aria-hidden="true">
              <Emoji name={emojiForProduct(group.name)} size={28} />
            </span>
            <span className="min-w-0">
              <span className="block break-words text-k15 font-semibold leading-tight text-ink">{group.name}<span className="sr-only">, </span></span>
              <span className="block text-k14 text-ink-3">{group.amounts.join(' + ')}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-k13 text-ink-3">Quantités pour toute la recette ({portionsText(session.servings)}).</p>
    </section>
  );
}

/** Tous les ingrédients restent à un geste, avec les portions : elles changent les quantités affichées. */
export function AllIngredients({ controller: c, session }: { controller: CookingSessionController; session: CookingSession }) {
  const [open, setOpen] = useState(false);
  return (
    <details open={open} onToggle={event => setOpen(event.currentTarget.open)} className="group mt-8 border-t border-line pt-1">
      <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between text-k17 font-bold text-ink outline-none focus-visible:ring-2 focus-visible:ring-ink/40 [&::-webkit-details-marker]:hidden">
        <span>Tous les ingrédients ({session.ingredients.length})</span>
        <ChevronDown className="size-5 text-ink-3 transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
      </summary>
      {open && (
        <div className="pb-2">
          <ServingsStepper className="mt-1" servings={session.servings} onChange={c.setServings} />
          <ul className="mt-2">
            {session.ingredients.map((ingredient, index) => (
              <IngredientRow key={index} name={ingredient.ingredient_name} amount={ingredientAmount(ingredient, session.servings, session.base_servings)} />
            ))}
          </ul>
        </div>
      )}
    </details>
  );
}
