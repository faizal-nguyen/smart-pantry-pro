import { formatNumber } from '@smart/shared';
import type { CookingSessionController } from '@/hooks/useCookingSessionController';
import { COOKING_STATE_LABELS } from '@/hooks/useCookingSessionController';
import { ingredientAmount } from '@/lib/ingredientAmount';
import type { CookingSession } from '@/services/cookingSessions';
import { DishPhoto } from '../DishPhoto';
import { AbandonButton, AwakeLine, CookingAlert, IngredientRow, ServingsStepper } from './CookingParts';
import { COOKING_HEADING_ID, eyebrow, pageTitle } from './cookingLook';

export interface CookingPreparedProps {
  controller: CookingSessionController;
  session: CookingSession;
  photo: string | null;
  alert: string | null;
}

/**
 * Avant de commencer : la photo, le nom, les portions et tous les ingrédients pour ces portions. Rien ne
 * quitte le stock avant la confirmation de fin ; « Commencer les étapes » est en bas.
 */
export function CookingPrepared({ controller: c, session, photo, alert }: CookingPreparedProps) {
  const steps = session.steps.length;
  return (
    <>
      <div className="relative mt-2 h-[min(32vh,260px)] overflow-hidden rounded-[32px]">
        <DishPhoto imageUrl={photo} priority fallbackSize={88} />
      </div>
      <p role="status" className={`mt-5 ${eyebrow}`}>{COOKING_STATE_LABELS[session.state]}</p>
      <h1 id={COOKING_HEADING_ID} tabIndex={-1} className={`mt-1 ${pageTitle}`}>{session.name}</h1>
      <p className="mt-2 text-k15 leading-relaxed text-ink-3">
        {steps ? `${steps} étape${steps > 1 ? 's' : ''}. ` : ''}Progression conservée sur cet appareil. Le stock change seulement après confirmation.
      </p>
      <CookingAlert message={alert} />
      <ServingsStepper className="mt-5" servings={session.servings} onChange={c.setServings} />
      <section aria-labelledby="cooking-ingredients-title" className="mt-7">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="cooking-ingredients-title" className="text-k22 font-bold tracking-[-0.02em] text-ink">Ingrédients</h2>
          <span className="text-k15 font-medium text-ink-3">pour {formatNumber(session.servings, { maximumFractionDigits: 2 })} pers.</span>
        </div>
        {session.ingredients.length
          ? <ul className="mt-2">{session.ingredients.map((ingredient, index) => (
            <IngredientRow key={index} name={ingredient.ingredient_name} amount={ingredientAmount(ingredient, session.servings, session.base_servings)} />
          ))}</ul>
          : <p className="mt-3 rounded-[20px] bg-canvas p-4 text-k15 text-ink-3">Aucun ingrédient enregistré pour cette recette.</p>}
      </section>
      <AwakeLine wakeLock={c.wakeLock} />
      <AbandonButton onClick={() => c.setAbandon(true)} />
    </>
  );
}
