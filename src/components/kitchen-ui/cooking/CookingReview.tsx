import { formatNumber } from '@smart/shared';
import { COOKING_STATE_LABELS, type CookingSessionController } from '@/hooks/useCookingSessionController';
import type { CookingSession } from '@/services/cookingSessions';
import { Emoji } from '../Emoji';
import { Pressable } from '../Pressable';
import { CookingAlert, ServingsStepper } from './CookingParts';
import { COOKING_HEADING_ID, eyebrow } from './cookingLook';
import { ReviewList } from './ReviewList';

export interface CookingReviewProps {
  controller: CookingSessionController;
  session: CookingSession;
  alert: string | null;
}

/**
 * La fin de la cuisine : « Ce que tu as utilisé », déjà rempli d'après le stock, corrigé seulement là où
 * c'est différent. La recette changée depuis le début et une vérification du stock refusée se disent ici ;
 * la confirmation est dans la barre du bas.
 */
export function CookingReview({ controller: c, session, alert }: CookingReviewProps) {
  const portions = `${formatNumber(session.servings, { maximumFractionDigits: 2 })} ${session.servings > 1 ? 'portions' : 'portion'}`;
  return (
    <>
      <div className="flex items-center gap-3 pt-4">
        <span className="grid size-12 shrink-0 place-items-center rounded-[16px] bg-canvas" aria-hidden="true"><Emoji name="check" size={30} /></span>
        <div className="min-w-0">
          <p role="status" className={eyebrow}>{COOKING_STATE_LABELS[session.state]}</p>
          <h1 className="break-words text-k17 !font-bold !tracking-[-0.01em] text-ink">{session.name}</h1>
        </div>
      </div>
      <CookingAlert message={alert} />
      <section aria-labelledby={COOKING_HEADING_ID} className="mt-5">
        <h2 id={COOKING_HEADING_ID} tabIndex={-1} className="text-k30 font-extrabold leading-[1.1] tracking-[-0.035em] text-ink outline-none">Ce que tu as utilisé</h2>
        <p className="mt-2 text-k15 leading-relaxed text-ink-3">Pour le repas entier, {portions}. Corrige seulement ce qui diffère.</p>
        <ServingsStepper className="mt-4" servings={session.servings} onChange={c.setServings} />
        {c.notice && <p ref={c.packagingNotice} tabIndex={-1} role="status" className="mt-4 rounded-[18px] bg-mint px-4 py-3 text-k14 font-semibold text-mint-ink outline-none">{c.notice}</p>}
        {!c.preview && !c.error && (
          <p role="status" className="mt-5 flex items-center gap-2 text-k15 text-ink-3">
            <span aria-hidden="true" className="size-2 animate-pulse rounded-full bg-ink-3 motion-reduce:animate-none" />Je vérifie ton stock…
          </p>
        )}
        {c.review && c.preview && <ReviewList review={c.review} ingredients={session.ingredients} lots={c.preview.lots} onChoice={c.choose} onPackagingSaved={c.refreshPreview} />}
        {c.recipeChanged && (
          <div className="mt-4 space-y-3 rounded-[22px] bg-amber/60 p-4">
            <p role="alert" className="text-k15 font-semibold text-amber-ink">La recette a changé depuis le début de cette cuisine.</p>
            <Pressable onClick={c.rereadRecipe} className="min-h-11 rounded-full bg-elevated px-4 text-k15 font-semibold text-ink shadow-card">Relire les ingrédients actuels</Pressable>
          </div>
        )}
        {!c.preview && c.error && (
          <Pressable onClick={c.retryPreview} className="mt-4 min-h-11 rounded-full bg-canvas px-5 py-2 text-k15 font-semibold text-ink">Réessayer la vérification du stock</Pressable>
        )}
      </section>
    </>
  );
}
