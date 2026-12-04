import { useEffect, useState, useRef } from 'react';
import { Link, useParams } from 'react-router-dom';
import { allocateCookingStock, describeUnit, formatNumber, ingredientMatchRank, isPackagingUnit, samePackagingUnit, type CookingAdjustment, type RecipeStockPreview, type StockLot, type StockMissing } from '@smart/shared';
import { useAuthenticatedUser } from '@/hooks/useAuthenticatedUser';
import { useOwnedValue } from '@/lib/ownedStorage';
import { CookingSessionSchema, patchCookingSession, confirmCookingSession, recoverCookingConfirmation, acknowledgeTimers, timerExpired, type CookingSession, type CookingTimer } from '@/services/cookingSessions';
import { previewRecipeStock, undoStockCommand } from '@/services/stockCommands';
import { ApiError } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { pantryDateLabel } from '@smart/shared';
import AfterCookingFeedback from '@/components/recipes/AfterCookingFeedback';
import PackagingPrompt from '@/components/kitchen/PackagingPrompt';
import ScreenAwakeNotice from '@/components/kitchen/ScreenAwakeNotice';
import CookingTimers from '@/components/kitchen/CookingTimers';
import StepIngredients, { IngredientLine } from '@/components/kitchen/StepIngredients';
import { ingredientAmount } from '@/lib/ingredientAmount';
import { useScreenWakeLock } from '@/hooks/useScreenWakeLock';
import { useTimerAlarm } from '@/hooks/useTimerAlarm';
import { kitchenAlarm } from '@/lib/kitchenAlarm';
import { recipeDetailPath } from '@/lib/recipeLinks';
type Fields = Record<number,{ quantity:string; unit:string; lot:string; outside:boolean }>;
const NO_TIMERS: CookingTimer[] = [];
/** Phone tests (4 December 2026): what blocks an ingredient is said case by case, with the way out. */
const MISSING_TEXT: Record<StockMissing['reason'],string> = {
  NOT_IN_STOCK:'Rien de disponible dans ton stock pour cet ingrédient : choisis un lot dans « Lot ou substitution », ou coche « Utilisé hors de mon stock suivi ».',
  INSUFFICIENT_QUANTITY:'Ton stock n’en a pas assez pour cette quantité : baisse-la, choisis un autre lot, ou coche « Utilisé hors de mon stock suivi ».',
  QUANTITY_UNKNOWN:'Indique la quantité utilisée.',
  UNIT_UNKNOWN:'Unité à vérifier : écris par exemple g, ml ou pièce, ou choisis un autre lot. Si c’est l’unité du lot, corrige-la dans « Mon stock ».',
  UNIT_INCOMPATIBLE:'Ton lot est compté autrement (en pièces, en poids ou en volume) : change l’unité, choisis un autre lot, ou coche « Utilisé hors de mon stock suivi ».',
};
const stateLabels: Record<CookingSession['state'],string> = { prepared:'Prête à commencer',in_progress:'En cours',review:'À confirmer',pending:'Confirmation à vérifier',done:'Repas enregistré',error:'À corriger',abandoned:'Cuisine abandonnée' };
export default function CookingSessionPage() {
  const user = useAuthenticatedUser(), { sessionId } = useParams();
  const [sessions,,storageError] = useOwnedValue<CookingSession[]>(user.id,'cooking-sessions',[]);
  const [fields,setFields,fieldsError] = useOwnedValue<Fields>(user.id,`cooking-fields:${sessionId}`,{});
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
  useEffect(() => { if (session?.state==='done') setError(null); },[session?.state]);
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
  const field = (index:number) => fields[index] ?? { quantity:session.ingredients[index].quantity == null ? '' : String(Number((session.ingredients[index].quantity! * session.servings/session.base_servings).toFixed(9))),unit:session.ingredients[index].unit ?? '',lot:'',outside:session.outside_inventory.includes(index) };
  const updateField = (index:number,patch:Partial<Fields[number]>) => { try { setFields({ ...fields,[index]:{ ...field(index),...patch } }); } catch (value) { fail(value); } };
  const adjustments: CookingAdjustment[] = [], outside:number[] = [];
  let reviewError:string|null = fieldsError;
  try {
    session.ingredients.forEach((ingredient,index) => {
      const item = field(index);
      if (item.outside) { outside.push(index); return; }
      const quantity = Number(item.quantity.replace(',','.'));
      if (!item.quantity.trim() || !Number.isFinite(quantity) || quantity < 0 || quantity>1e9 || !item.unit.trim()) throw new Error(`Vérifie la quantité et l’unité de ${ingredient.ingredient_name}.`);
      const lot = item.lot ? preview?.lots.find(row => row.id === item.lot) : undefined;
      if (item.lot && !lot) throw new Error(`Le lot choisi pour ${ingredient.ingredient_name} n’est plus accessible.`);
      adjustments.push({ ingredient_index:index,quantity,unit:item.unit,...(lot ? { inventory_id:lot.id,inventory_product_id:lot.product_id } : {}) });
    });
  } catch (value) { reviewError = (value as Error).message; }
  const allocation = preview && !reviewError ? allocateCookingStock(session.ingredients,preview.lots,session.base_servings,session.servings,adjustments,outside) : null;
  // V11-05 E9: a lot in a packaging that has none in its unit, met by an ingredient in grams or litres:
  // the lot chosen in « Lot ou substitution », else the first one of the ingredient (review 2026-12-02).
  const packagingLot = (index:number,unit:string,chosen:string):StockLot|undefined => {
    const ingredient = session.ingredients[index], dimension = describeUnit(unit)?.dimension;
    if (dimension !== 'mass' && dimension !== 'volume') return undefined;
    const open = (lot:StockLot) => lot.quantity>0 && isPackagingUnit(lot.unit) && !samePackagingUnit(lot.packaging?.count_unit,lot.unit);
    if (chosen) { const lot = preview?.lots.find(row => row.id === chosen); return lot && open(lot) ? lot : undefined; }
    return preview?.lots.find(lot => open(lot) && (ingredient.inventory_product_id === lot.product_id || ingredientMatchRank(ingredient.ingredient_name,lot.product_name)>0));
  };
  const refreshPreview = (saved:string) => {
    setNotice(saved);
    const request = ++previewRequest.current;
    void previewRecipeStock(session.recipe,session.servings).then(value => { if (request === previewRequest.current) setPreview(value); })
      .catch(value => { if (request === previewRequest.current) fail(value); });
  };
  const number = (value:number) => formatNumber(value,{ maximumFractionDigits:3 });
  const conversion = (lot:StockLot|undefined) => lot?.packaging ? ` · 1 ${lot.packaging.count_unit} = ${number(lot.packaging.quantity)} ${lot.packaging.unit}, ton conditionnement` : '';
  const confirm = async () => {
    if (busy) return; setBusy(true); setError(null);
    try {
      if (!session.command) patchCookingSession(user.id,session.id,{ adjustments,outside_inventory:outside });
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
    {(error || session.error || fieldsError) && <p role="alert" className="rounded-lg border border-destructive p-3 text-destructive">{error || session.error || fieldsError}</p>}
    {!frozen && <label className="flex items-center gap-3">Portions<Input aria-label="Nombre de portions" type="number" min="1" max="100" className="w-24 h-11" value={session.servings} onChange={e => {
      const value = Number(e.target.value); if (!Number.isFinite(value) || value<1 || value>100) return;
      try { setFields({}); change({ servings:value,adjustments:[],outside_inventory:[] }); } catch (failure) { fail(failure); }
    }} /></label>}
    {session.state === 'prepared' && <><ul className="space-y-2">{session.ingredients.map((ingredient,index) => <IngredientLine key={index} name={ingredient.ingredient_name} amounts={[ingredientAmount(ingredient,session.servings,session.base_servings)]} />)}</ul><Button className="min-h-11 w-full" onClick={() => change({ state:'in_progress' })}>Commencer les étapes</Button></>}
    {session.state === 'in_progress' && <>
      <Card><CardContent className="p-5 space-y-4"><h2 ref={stepHeading} tabIndex={-1} className="text-lg font-semibold">Étape {Math.min(session.step+1,session.steps.length || 1)} sur {session.steps.length || 1}</h2><p className="whitespace-pre-wrap text-lg">{session.steps[session.step] ?? 'Prépare le repas puis vérifie les ingrédients réellement utilisés.'}</p><StepIngredients step={session.steps[session.step] ?? ''} ingredients={session.ingredients} servings={session.servings} baseServings={session.base_servings} /><div className="flex flex-wrap gap-2"><Button className="min-h-11" variant="outline" disabled={session.step === 0} onClick={() => change({ step:session.step-1 })}>Précédente</Button>{session.step < session.steps.length-1 ? <Button className="min-h-11" onClick={() => change({ step:session.step+1 })}>Suivante</Button> : <Button className="min-h-11 h-auto whitespace-normal py-3" onClick={() => change({ state:'review' })}>J’ai terminé : vérifier les ingrédients</Button>}</div></CardContent></Card>
    </>}
    {showTimers && <CookingTimers timers={session.timers} step={session.step} stepText={session.steps[session.step] ?? ''} canStart={session.state === 'in_progress'} now={now} sound={kitchenAlarm.sound()}
      onChange={timers => change({ timers })} onAcknowledge={acknowledge} onPrime={kitchenAlarm.prime} onError={setError} />}
    {['review','error'].includes(session.state) && <section className="space-y-4" aria-label="Ingrédients réellement utilisés"><h2 className="text-xl font-semibold">Ce que tu as utilisé</h2>
      {notice && <p ref={packagingNotice} tabIndex={-1} role="status" className="rounded-lg border p-3 text-sm">{notice}</p>}<p className="text-sm text-muted-foreground">Les quantités concernent le repas entier. Choisis un autre lot pour déclarer une substitution, 0 pour un ingrédient non utilisé, ou « hors stock ».</p>
      {session.ingredients.map((ingredient,index) => { const item = field(index), missing = allocation?.missing.find(row => row.ingredient_index === index); return <fieldset key={index} className="rounded-xl border p-3 space-y-3"><legend className="px-1 font-medium">{ingredient.ingredient_name}</legend>
        <label className="flex min-h-11 items-center gap-3"><input type="checkbox" className="h-5 w-5" checked={item.outside} onChange={e => updateField(index,{ outside:e.target.checked })} />Utilisé hors de mon stock suivi</label>
        {!item.outside && <><div className="grid grid-cols-2 gap-2"><label className="text-sm">Quantité utilisée<Input inputMode="decimal" aria-label={`Quantité utilisée de ${ingredient.ingredient_name}`} value={item.quantity} onChange={e => updateField(index,{ quantity:e.target.value })} /></label><label className="text-sm">Unité<Input aria-label={`Unité utilisée de ${ingredient.ingredient_name}`} value={item.unit} onChange={e => updateField(index,{ unit:e.target.value })} /></label></div>
        <label className="block text-sm">Lot ou substitution<select className="mt-1 w-full h-11 rounded-md border bg-background px-2" aria-label={`Lot pour ${ingredient.ingredient_name}`} value={item.lot} onChange={e => updateField(index,{ lot:e.target.value })}><option value="">Lots correspondants, dates les plus proches en premier</option>{preview?.lots.filter(lot => lot.quantity>0).map(lot => <option key={lot.id} value={lot.id}>{lot.product_name} · {lot.quantity} {lot.unit} · {pantryDateLabel(lot.expiry_date)}</option>)}</select></label>
        {missing ? (() => { const lot = ['UNIT_UNKNOWN','UNIT_INCOMPATIBLE'].includes(missing.reason) ? packagingLot(index,item.unit,item.lot) : undefined;
            // V11-05 E9: the prompt says what is to settle; no warning is repeated above it.
            const said = <p role="status" className="text-destructive">{MISSING_TEXT[missing.reason]}</p>;
            // V11-03 E5: a product setting that cannot be read leaves the reason said, never an empty line.
            return lot ? <PackagingPrompt key={`${lot.id}:${describeUnit(item.unit)?.dimension}`} lot={lot} ingredientUnit={item.unit} onSaved={refreshPreview} fallback={said} /> : said; })()
          : allocation?.allocations.filter(row => row.ingredient_index === index).map(row => { const lot = preview?.lots.find(entry => entry.id===row.inventory_id);
            return <p className="text-sm text-muted-foreground" key={row.inventory_id}>Lot {lot?.product_name} : retirer {number(row.quantity)} {row.unit} · {pantryDateLabel(lot?.expiry_date)}{row.via_packaging ? conversion(lot) : ''}</p>; })}</>}
      </fieldset>; })}
      {reviewError && <p role="alert" className="text-destructive">{reviewError}</p>}
      {preview && preview.recipe.version !== session.recipe_version && <><p role="alert">La recette a changé depuis le début de cette cuisine.</p><Button variant="outline" onClick={() => { try { setFields({}); change({ recipe_version:preview.recipe.version,ingredients:preview.recipe.ingredients,base_servings:preview.recipe.servings,adjustments:[],outside_inventory:[] }); } catch (failure) { fail(failure); } }}>Relire les ingrédients actuels</Button></>}
      {!preview && error && <Button className="min-h-11 h-auto whitespace-normal py-3" variant="outline" onClick={() => { setError(null); void previewRecipeStock(session.recipe,session.servings).then(setPreview).catch(fail); }}>Réessayer la vérification du stock</Button>}
      <div className="flex flex-col gap-2"><Button className="min-h-11 whitespace-normal h-auto py-3" disabled={busy || !preview || !!reviewError || !!allocation?.missing.length || preview.recipe.version !== session.recipe_version} onClick={() => void confirm()}>Confirmer et mettre à jour le stock</Button><Button className="min-h-11" variant="outline" onClick={() => change({ state:'in_progress' })}>Revenir aux étapes</Button></div>
    </section>}
    {session.state === 'pending' && <><p>La saisie envoyée est conservée. Le bouton vérifie le reçu puis reprend la même commande si nécessaire.</p><Button className="min-h-11" disabled={busy} onClick={() => void confirm()}>Vérifier la confirmation</Button></>}
    {session.state === 'done' && <><p role="status">Le stock et le journal sont confirmés. Ce repas ne sera pas enregistré une deuxième fois.</p><Button className="min-h-11" asChild><Link to="/pantry/inventory">Voir mon stock</Link></Button><Button className="min-h-11" variant="outline" disabled={busy} onClick={() => { if (!session.command) return; setBusy(true); void undoStockCommand(session.command.command_id).then(() => change({ state:'abandoned',error:null })).catch(fail).finally(() => setBusy(false)); }}>Annuler ce repas</Button><Button className="min-h-11" variant="ghost" asChild><Link to={recipeDetailPath(session.recipe,session.servings,session.meal?.id)}>Mettre la recette en favori</Link></Button><AfterCookingFeedback key={user.id+':'+session.id} owner={user.id} recipe={session.recipe}/></>}
    {!frozen && <>{!abandon ? <Button className="min-h-11" variant="ghost" onClick={() => setAbandon(true)}>Abandonner cette cuisine</Button> : <div className="rounded-lg border p-3 space-y-2"><p>Aucun ingrédient ne sera déduit.</p><Button className="min-h-11" variant="outline" onClick={() => change({ state:'abandoned' })}>Confirmer l’abandon</Button><Button className="min-h-11" variant="ghost" onClick={() => setAbandon(false)}>Continuer la cuisine</Button></div>}</>}
  </div>;
}
