import { useEffect, useState, useRef } from 'react';
import { Link, useParams } from 'react-router-dom';
import { formatNumber, type RecipeStockPreview } from '@smart/shared';
import { useAuthenticatedUser } from '@/hooks/useAuthenticatedUser';
import { forgetOwnedValue, useOwnedValue } from '@/lib/ownedStorage';
import { buildUsedReview, readUsedChoices, type UsedChoice, type UsedReview as UsedReviewModel } from '@/lib/cookingReview';
import { CookingSessionSchema, patchCookingSession, confirmCookingSession, recoverCookingConfirmation, acknowledgeTimers, timerExpired, type CookingSession, type CookingTimer } from '@/services/cookingSessions';
import { previewRecipeStock, undoStockCommand } from '@/services/stockCommands';
import { ApiError } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import AfterCookingFeedback from '@/components/recipes/AfterCookingFeedback';
import UsedReview from '@/components/kitchen/used/UsedReview';
import ScreenAwakeNotice from '@/components/kitchen/ScreenAwakeNotice';
import CookingTimers from '@/components/kitchen/CookingTimers';
import StepIngredients, { IngredientLine } from '@/components/kitchen/StepIngredients';
import { ingredientAmount } from '@/lib/ingredientAmount';
import { useScreenWakeLock } from '@/hooks/useScreenWakeLock';
import { useTimerAlarm } from '@/hooks/useTimerAlarm';
import { kitchenAlarm } from '@/lib/kitchenAlarm';
import { recipeDetailPath } from '@/lib/recipeLinks';
const NO_TIMERS: CookingTimer[] = [];
const stateLabels: Record<CookingSession['state'],string> = { prepared:'Prête à commencer',in_progress:'En cours',review:'À confirmer',pending:'Confirmation à vérifier',done:'Repas enregistré',error:'À corriger',abandoned:'Cuisine abandonnée' };
export default function CookingSessionPage() {
  const user = useAuthenticatedUser(), { sessionId } = useParams();
  const [sessions,,storageError] = useOwnedValue<CookingSession[]>(user.id,'cooking-sessions',[]);
  // V11-03 E5b: one choice per ingredient corrected, kept on this device until the meal is recorded.
  const [storedChoices,setChoices,choicesError] = useOwnedValue<unknown>(user.id,`cooking-review:${sessionId}`,{});
  const parsed = CookingSessionSchema.safeParse((Array.isArray(sessions) ? sessions : []).find(item => item.id === sessionId));
  const session = parsed.success && parsed.data.owner === user.id ? parsed.data : null;
  const [error,setError] = useState<string|null>(null), [busy,setBusy] = useState(false), [preview,setPreview] = useState<RecipeStockPreview|null>(null);
  const [now,setNow] = useState(Date.now()), [abandon,setAbandon] = useState(false);
  const stepHeading = useRef<HTMLHeadingElement>(null);
  // V11-05 E9: only the last stock check asked is shown; a packaging saved is said, and focused.
  const previewRequest = useRef(0), packagingNotice = useRef<HTMLParagraphElement>(null);
  const [notice,setNotice] = useState<string|null>(null);
  useEffect(() => { if (notice) packagingNotice.current?.focus(); },[notice]);
  useEffect(() => { if (session?.state==='in_progress') stepHeading.current?.focus(); },[session?.state,session?.step]);
  useEffect(() => { if (session?.state==='done') { setError(null); forgetOwnedValue(user.id,`cooking-review:${session.id}`); } },[user.id,session?.id,session?.state]);
  // The fields typed before V11-03 E5b are not read any more.
  useEffect(() => { forgetOwnedValue(user.id,`cooking-fields:${sessionId}`); },[user.id,sessionId]);
  const fail = (value:unknown) => setError(value instanceof Error ? value.message : 'Action non confirmée.');
  const change = (patch:Partial<CookingSession>) => { if (!session) return; try { patchCookingSession(user.id,session.id,patch); setError(null); } catch (value) { fail(value); } };
  useEffect(() => { const ticker = window.setInterval(() => setNow(Date.now()),1000); return () => window.clearInterval(ticker); },[]);
  // V11-03 E5: a sound on an end seen live (D9). The screen stays on during the steps, and while a timer
  // runs or rings (in the review too, the oven still on).
  const timerAlarm = useTimerAlarm(session?.timers ?? NO_TIMERS,now,!!session && session.state !== 'abandoned');
  const keepAwake = !!session && (session.state === 'in_progress' || (session.state !== 'abandoned' && (timerAlarm.ringing || session.timers.some(timer => timer.ends_at != null && timer.ends_at > now))));
  const wakeLock = useScreenWakeLock(keepAwake);
  useEffect(() => {
    if (!session || !['review','error'].includes(session.state)) return;
    let active = true; setPreview(null);
    const request = ++previewRequest.current;
    void previewRecipeStock(session.recipe,session.servings).then(value => { if (active && request === previewRequest.current) setPreview(value); })
      .catch(value => { if (active && request === previewRequest.current) fail(value); });
    return () => { active=false; };
    // Identity/scalars intentionally avoid re-fetching on each review-field edit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[session?.id,session?.state,session?.servings,session?.recipe_version]);
  useEffect(() => {
    if (!session?.command || session.state !== 'pending') return;
    let active = true;
    void recoverCookingConfirmation(user.id,session.id).catch(value => {
      if (active) setError(value instanceof ApiError && value.status === 404 ? 'Le serveur n’a pas encore confirmé ce repas. Réessaie la même confirmation.' : value instanceof Error ? value.message : 'Résultat à vérifier.');
    });
    return () => { active=false; };
    // One receipt check per persisted command/state transition.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[user.id,session?.id,session?.command?.command_id,session?.state]);
  if (!session || storageError) return <div className="p-4 space-y-4"><h1 className="text-xl font-semibold">Session indisponible</h1><p role="alert">{storageError || 'Cette progression n’est pas accessible sur cet appareil et ce compte.'}</p><Button asChild><Link to="/kitchen">Aujourd’hui</Link></Button></div>;
  const choices = readUsedChoices(storedChoices,session.ingredients.length);
  let review:UsedReviewModel|null = null, reviewError:string|null = choicesError;
  try {
    if (preview && ['review','error'].includes(session.state)) review = buildUsedReview({ ingredients:session.ingredients,lots:preview.lots,base:session.base_servings,servings:session.servings,choices });
  } catch (value) { reviewError = value instanceof Error ? value.message : 'La revue des ingrédients n’a pas pu être préparée.'; }
  const choose = (index:number,choice:UsedChoice|null) => {
    const next = Object.fromEntries(Object.entries(choices).filter(([key]) => Number(key) !== index));
    try { setChoices(choice ? { ...next,[index]:choice } : next); setError(null); } catch (value) { fail(value); }
  };
  const refreshPreview = (saved:string) => {
    setNotice(saved);
    const request = ++previewRequest.current;
    void previewRecipeStock(session.recipe,session.servings).then(value => { if (request === previewRequest.current) setPreview(value); })
      .catch(value => { if (request === previewRequest.current) fail(value); });
  };
  const confirm = async () => {
    if (busy) return; setBusy(true); setError(null);
    try {
      if (!session.command) {
        if (!review) throw new Error('Le stock n’a pas encore été vérifié.');
        patchCookingSession(user.id,session.id,{ adjustments:review.adjustments,outside_inventory:review.outside_inventory });
      }
      await confirmCookingSession(user.id,session.id,preview ?? undefined);
    } catch (value) { fail(value); }
    finally { setBusy(false); }
  };
  const frozen = session.state === 'pending' || session.state === 'done' || session.state === 'abandoned';
  // V11-03 E5: the timers follow the cooking up to the meal recorded; there, only those still running or not seen.
  const unseen = session.timers.some(timer => timerExpired(timer,now) && timer.acknowledged_at == null);
  const showTimers = session.state === 'in_progress' || (['review','error','pending'].includes(session.state) && session.timers.length>0)
    || (session.state === 'done' && (unseen || session.timers.some(timer => timer.ends_at != null && timer.ends_at > now)));
  const acknowledge = () => { timerAlarm.silence(); change({ timers:acknowledgeTimers(session.timers,Date.now()) }); };
  return <div className="culinary-page mx-auto max-w-2xl p-4 space-y-5" data-timer-alarm={showTimers && unseen ? 'true' : undefined} onClickCapture={session.timers.length ? kitchenAlarm.prime : undefined}>
    <Link className="inline-flex min-h-11 items-center underline" to={recipeDetailPath(session.recipe,session.servings,session.meal?.id)}>Voir la recette</Link>
    <header><p className="text-sm text-muted-foreground" role="status">{stateLabels[session.state]}</p><h1 className="text-2xl font-semibold break-words">{session.name}</h1><p className="text-sm text-muted-foreground">Progression conservée sur cet appareil. Le stock change seulement après confirmation.</p><ScreenAwakeNotice wakeLock={wakeLock}/></header>
    {(error || session.error || reviewError) && <p role="alert" className="rounded-lg border border-destructive p-3 text-destructive">{error || session.error || reviewError}</p>}
    {!frozen && <label className="flex items-center gap-3">Portions<Input aria-label="Nombre de portions" type="number" min="1" max="100" className="w-24 h-11" value={session.servings} onChange={e => {
      const value = Number(e.target.value); if (!Number.isFinite(value) || value<1 || value>100) return;
      try { setChoices({}); change({ servings:value,adjustments:[],outside_inventory:[] }); } catch (failure) { fail(failure); }
    }} /></label>}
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
      {preview && preview.recipe.version !== session.recipe_version && <><p role="alert">La recette a changé depuis le début de cette cuisine.</p><Button variant="outline" onClick={() => { try { setChoices({}); change({ recipe_version:preview.recipe.version,ingredients:preview.recipe.ingredients,base_servings:preview.recipe.servings,adjustments:[],outside_inventory:[] }); } catch (failure) { fail(failure); } }}>Relire les ingrédients actuels</Button></>}
      {!preview && error && <Button className="min-h-11 h-auto whitespace-normal py-3" variant="outline" onClick={() => { setError(null); void previewRecipeStock(session.recipe,session.servings).then(setPreview).catch(fail); }}>Réessayer la vérification du stock</Button>}
      <div className="kitchen-used-actions">
        <Button className="kitchen-used-confirm" disabled={busy || !review || review.missing.length > 0 || !preview || preview.recipe.version !== session.recipe_version} onClick={() => void confirm()}>{review && !review.allocations.length ? 'Enregistrer le repas' : 'Retirer du stock'}</Button>
        <div className="kitchen-used-actions-row"><Button className="min-h-11 px-0" variant="link" onClick={() => change({ state:'in_progress' })}>Revenir aux étapes</Button><span>Annulable juste après</span></div>
      </div>
    </section>}
    {session.state === 'pending' && <><p>La saisie envoyée est conservée. Le bouton vérifie le reçu puis reprend la même commande si nécessaire.</p><Button className="min-h-11" disabled={busy} onClick={() => void confirm()}>Vérifier la confirmation</Button></>}
    {session.state === 'done' && <><p role="status">Le stock et le journal sont confirmés. Ce repas ne sera pas enregistré une deuxième fois.</p><Button className="min-h-11" asChild><Link to="/pantry/inventory">Voir mon stock</Link></Button><Button className="min-h-11" variant="outline" disabled={busy} onClick={() => { if (!session.command) return; setBusy(true); void undoStockCommand(session.command.command_id).then(() => change({ state:'abandoned',error:null })).catch(fail).finally(() => setBusy(false)); }}>Annuler ce repas</Button><Button className="min-h-11" variant="ghost" asChild><Link to={recipeDetailPath(session.recipe,session.servings,session.meal?.id)}>Mettre la recette en favori</Link></Button><AfterCookingFeedback key={user.id+':'+session.id} owner={user.id} recipe={session.recipe}/></>}
    {!frozen && <>{!abandon ? <Button className="min-h-11" variant="ghost" onClick={() => setAbandon(true)}>Abandonner cette cuisine</Button> : <div className="rounded-lg border p-3 space-y-2"><p>Aucun ingrédient ne sera déduit.</p><Button className="min-h-11" variant="outline" onClick={() => change({ state:'abandoned' })}>Confirmer l’abandon</Button><Button className="min-h-11" variant="ghost" onClick={() => setAbandon(false)}>Continuer la cuisine</Button></div>}</>}
  </div>;
}
