import { lazy, Suspense } from 'react';
import { Link, useParams } from 'react-router-dom';
import { formatNumber } from '@smart/shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import AfterCookingFeedback from '@/components/recipes/AfterCookingFeedback';
import UsedReview from '@/components/kitchen/used/UsedReview';
import ScreenAwakeNotice from '@/components/kitchen/ScreenAwakeNotice';
import CookingTimers from '@/components/kitchen/CookingTimers';
import StepIngredients, { IngredientLine } from '@/components/kitchen/StepIngredients';
import { ingredientAmount } from '@/lib/ingredientAmount';
import { kitchenAlarm } from '@/lib/kitchenAlarm';
import { recipeDetailPath } from '@/lib/recipeLinks';
import { useUiV2 } from '@/hooks/useUiVersion';
import { COOKING_STATE_LABELS as stateLabels, useCookingSessionController } from '@/hooks/useCookingSessionController';

// Refonte 2026-12-10 : le mode cuisine de la nouvelle interface se charge seulement quand elle est active.
const CookingScreen = lazy(() => import('@/components/kitchen-ui/cooking/CookingScreen'));

export default function CookingSessionPage() {
  const { sessionId } = useParams();
  const isUiV2 = useUiV2();
  // La clé : passer d'une cuisine à une autre sur la même route repart de zéro. Les barres de l'app sont déjà
  // masquées pendant le chargement, d'où le lien vers Aujourd'hui.
  if (isUiV2) return <Suspense fallback={<CookingLoading />}><CookingScreen key={sessionId} sessionId={sessionId} /></Suspense>;
  return <CookingSessionContent sessionId={sessionId} />;
}

function CookingLoading() {
  return (
    <div className="px-5 pt-6">
      <p role="status" className="text-k15 text-ink-3">Chargement de la cuisine…</p>
      <Link to="/kitchen" className="mt-4 inline-flex min-h-11 items-center text-k15 font-semibold text-ink underline underline-offset-4">Aujourd’hui</Link>
    </div>
  );
}

function CookingSessionContent({ sessionId }: { sessionId?: string }) {
  const {
    user, session, storageError, error, setError, busy, preview, now, abandon, setAbandon, stepHeading, packagingNotice, notice,
    wakeLock, review, reviewError, change, choose, refreshPreview, confirm, setServings, rereadRecipe, retryPreview, undoMeal,
    frozen, unseen, showTimers, acknowledge,
  } = useCookingSessionController(sessionId);
  if (!session || storageError) return <div className="p-4 space-y-4"><h1 className="text-xl font-semibold">Session indisponible</h1><p role="alert">{storageError || 'Cette progression n’est pas accessible sur cet appareil et ce compte.'}</p><Button asChild><Link to="/kitchen">Aujourd’hui</Link></Button></div>;
  return <div className="culinary-page mx-auto max-w-2xl p-4 space-y-5" data-timer-alarm={showTimers && unseen ? 'true' : undefined} onClickCapture={session.timers.length ? kitchenAlarm.prime : undefined}>
    <Link className="inline-flex min-h-11 items-center underline" to={recipeDetailPath(session.recipe,session.servings,session.meal?.id)}>Voir la recette</Link>
    <header><p className="text-sm text-muted-foreground" role="status">{stateLabels[session.state]}</p><h1 className="text-2xl font-semibold break-words">{session.name}</h1><p className="text-sm text-muted-foreground">Progression conservée sur cet appareil. Le stock change seulement après confirmation.</p><ScreenAwakeNotice wakeLock={wakeLock}/></header>
    {(error || session.error || reviewError) && <p role="alert" className="rounded-lg border border-destructive p-3 text-destructive">{error || session.error || reviewError}</p>}
    {!frozen && <label className="flex items-center gap-3">Portions<Input aria-label="Nombre de portions" type="number" min="1" max="100" className="w-24 h-11" value={session.servings} onChange={e => setServings(Number(e.target.value))} /></label>}
    {session.state === 'prepared' && <><ul className="space-y-2">{session.ingredients.map((ingredient,index) => <IngredientLine key={index} name={ingredient.ingredient_name} amounts={[ingredientAmount(ingredient,session.servings,session.base_servings)]} />)}</ul><Button className="min-h-11 w-full" onClick={() => change({ state:'in_progress' })}>Commencer les étapes</Button></>}
    {session.state === 'in_progress' && <>
      <Card><CardContent className="p-5 space-y-4"><h2 ref={stepHeading} tabIndex={-1} className="text-lg font-semibold">Étape {Math.min(session.step+1,session.steps.length || 1)} sur {session.steps.length || 1}</h2><p className="whitespace-pre-wrap text-lg">{session.steps[session.step] ?? 'Prépare le repas puis vérifie les ingrédients réellement utilisés.'}</p><StepIngredients step={session.steps[session.step] ?? ''} ingredients={session.ingredients} servings={session.servings} baseServings={session.base_servings} /><div className="flex flex-wrap gap-2"><Button className="min-h-11" variant="outline" disabled={session.step === 0} onClick={() => change({ step:session.step-1 })}>Précédente</Button>{session.step < session.steps.length-1 ? <Button className="min-h-11" onClick={() => change({ step:session.step+1 })}>Suivante</Button> : <Button className="min-h-11 h-auto whitespace-normal py-3" onClick={() => change({ state:'review' })}>J’ai terminé : vérifier les ingrédients</Button>}</div></CardContent></Card>
    </>}
    {showTimers && <CookingTimers timers={session.timers} step={session.step} stepText={session.steps[session.step] ?? ''} canStart={session.state === 'in_progress'} now={now} sound={kitchenAlarm.sound()}
      onChange={timers => change({ timers })} onAcknowledge={acknowledge} onPrime={kitchenAlarm.prime} onError={setError} />}
    {['review','error'].includes(session.state) && <section className="kitchen-used" aria-labelledby="used-title"><h2 id="used-title" className="text-xl font-semibold">Ce que tu as utilisé</h2>
      <p className="text-sm text-muted-foreground">Pour le repas entier, {formatNumber(session.servings,{ maximumFractionDigits:2 })} {session.servings > 1 ? 'portions' : 'portion'}. Corrige seulement ce qui diffère.</p>
      {notice && <p ref={packagingNotice} tabIndex={-1} role="status" className="rounded-lg border p-3 text-sm">{notice}</p>}
      {!preview && !error && <p role="status" className="text-sm text-muted-foreground">Je vérifie ton stock…</p>}
      {review && preview && <UsedReview review={review} ingredients={session.ingredients} lots={preview.lots} onChoice={choose} onPackagingSaved={refreshPreview} />}
      {preview && preview.recipe.version !== session.recipe_version && <><p role="alert">La recette a changé depuis le début de cette cuisine.</p><Button variant="outline" onClick={rereadRecipe}>Relire les ingrédients actuels</Button></>}
      {!preview && error && <Button className="min-h-11 h-auto whitespace-normal py-3" variant="outline" onClick={retryPreview}>Réessayer la vérification du stock</Button>}
      <div className="kitchen-used-actions">
        <Button className="kitchen-used-confirm" disabled={busy || !review || review.missing.length > 0 || !preview || preview.recipe.version !== session.recipe_version} onClick={() => void confirm()}>{review && !review.allocations.length ? 'Enregistrer le repas' : 'Retirer du stock'}</Button>
        <div className="kitchen-used-actions-row"><Button className="min-h-11 px-0" variant="link" onClick={() => change({ state:'in_progress' })}>Revenir aux étapes</Button><span>Annulable juste après</span></div>
      </div>
    </section>}
    {session.state === 'pending' && <><p>La saisie envoyée est conservée. Le bouton vérifie le reçu puis reprend la même commande si nécessaire.</p><Button className="min-h-11" disabled={busy} onClick={() => void confirm()}>Vérifier la confirmation</Button></>}
    {session.state === 'done' && <><p role="status">Le stock et le journal sont confirmés. Ce repas ne sera pas enregistré une deuxième fois.</p><Button className="min-h-11" asChild><Link to="/pantry/inventory">Voir mon stock</Link></Button><Button className="min-h-11" variant="outline" disabled={busy} onClick={undoMeal}>Annuler ce repas</Button><Button className="min-h-11" variant="ghost" asChild><Link to={recipeDetailPath(session.recipe,session.servings,session.meal?.id)}>Mettre la recette en favori</Link></Button><AfterCookingFeedback key={user.id+':'+session.id} owner={user.id} recipe={session.recipe}/></>}
    {!frozen && <>{!abandon ? <Button className="min-h-11" variant="ghost" onClick={() => setAbandon(true)}>Abandonner cette cuisine</Button> : <div className="rounded-lg border p-3 space-y-2"><p>Aucun ingrédient ne sera déduit.</p><Button className="min-h-11" variant="outline" onClick={() => change({ state:'abandoned' })}>Confirmer l’abandon</Button><Button className="min-h-11" variant="ghost" onClick={() => setAbandon(false)}>Continuer la cuisine</Button></div>}</>}
  </div>;
}
