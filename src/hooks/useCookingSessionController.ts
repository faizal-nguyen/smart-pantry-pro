import { useEffect, useRef, useState } from 'react';
import type { RecipeStockPreview } from '@smart/shared';
import { useAuthenticatedUser } from '@/hooks/useAuthenticatedUser';
import { forgetOwnedValue, useOwnedValue } from '@/lib/ownedStorage';
import { buildUsedReview, readUsedChoices, type UsedChoice, type UsedReview } from '@/lib/cookingReview';
import { CookingSessionSchema, patchCookingSession, confirmCookingSession, recoverCookingConfirmation, acknowledgeTimers, timerExpired, type CookingSession, type CookingTimer } from '@/services/cookingSessions';
import { previewRecipeStock, undoStockCommand } from '@/services/stockCommands';
import { ApiError } from '@/lib/api';
import { useScreenWakeLock } from '@/hooks/useScreenWakeLock';
import { useTimerAlarm } from '@/hooks/useTimerAlarm';

const NO_TIMERS: CookingTimer[] = [];
export const COOKING_STATE_LABELS: Record<CookingSession['state'], string> = { prepared:'Prête à commencer',in_progress:'En cours',review:'À confirmer',pending:'Confirmation à vérifier',done:'Repas enregistré',error:'À corriger',abandoned:'Cuisine abandonnée' };
export const MIN_SERVINGS = 1;
export const MAX_SERVINGS = 100;

/**
 * Refonte 2026-12-10 — la logique d'une cuisine, sortie de l'ancien écran (retiré le 2026-12-12) pour le mode cuisine de la
 * nouvelle interface : session lue sur l'appareil, portions, étapes, minuteurs et alarme, écran allumé, revue de ce
 * qui a été utilisé, confirmation, reprise d'une confirmation, annulation du repas et abandon. Sortie telle
 * quelle de `pages/kitchen/CookingSessionPage.tsx` ; les gestes écrits en ligne dans l'ancienne page
 * (portions, recette relue, nouvelle vérification, annulation) y sont nommés, sans changer.
 */
export function useCookingSessionController(sessionId: string | undefined) {
  const user = useAuthenticatedUser();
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

  const choices = session ? readUsedChoices(storedChoices,session.ingredients.length) : {};
  let review:UsedReview|null = null, reviewError:string|null = choicesError;
  try {
    if (session && preview && ['review','error'].includes(session.state)) review = buildUsedReview({ ingredients:session.ingredients,lots:preview.lots,base:session.base_servings,servings:session.servings,choices });
  } catch (value) { reviewError = value instanceof Error ? value.message : 'La revue des ingrédients n’a pas pu être préparée.'; }
  const choose = (index:number,choice:UsedChoice|null) => {
    const next = Object.fromEntries(Object.entries(choices).filter(([key]) => Number(key) !== index));
    try { setChoices(choice ? { ...next,[index]:choice } : next); setError(null); } catch (value) { fail(value); }
  };
  const refreshPreview = (saved:string) => {
    if (!session) return;
    setNotice(saved);
    const request = ++previewRequest.current;
    void previewRecipeStock(session.recipe,session.servings).then(value => { if (request === previewRequest.current) setPreview(value); })
      .catch(value => { if (request === previewRequest.current) fail(value); });
  };
  const confirm = async () => {
    if (!session || busy) return; setBusy(true); setError(null);
    try {
      if (!session.command) {
        if (!review) throw new Error('Le stock n’a pas encore été vérifié.');
        patchCookingSession(user.id,session.id,{ adjustments:review.adjustments,outside_inventory:review.outside_inventory });
      }
      await confirmCookingSession(user.id,session.id,preview ?? undefined);
    } catch (value) { fail(value); }
    finally { setBusy(false); }
  };
  /** Other portions: the choices and amounts set for the previous ones no longer apply. Out of 1 to 100, nothing changes. */
  const setServings = (value:number) => {
    if (!Number.isFinite(value) || value<MIN_SERVINGS || value>MAX_SERVINGS) return;
    try { setChoices({}); change({ servings:value,adjustments:[],outside_inventory:[] }); } catch (failure) { fail(failure); }
  };
  /** The recipe changed since the start: its current ingredients are read again, the review starts over. */
  const rereadRecipe = () => {
    if (!session || !preview) return;
    try { setChoices({}); change({ recipe_version:preview.recipe.version,ingredients:preview.recipe.ingredients,base_servings:preview.recipe.servings,adjustments:[],outside_inventory:[] }); } catch (failure) { fail(failure); }
  };
  const retryPreview = () => {
    if (!session) return;
    setError(null);
    // Comme les autres vérifications : seule la dernière demandée est montrée (une réponse lente ne remplace pas une plus récente).
    const request = ++previewRequest.current;
    void previewRecipeStock(session.recipe,session.servings).then(value => { if (request === previewRequest.current) setPreview(value); })
      .catch(value => { if (request === previewRequest.current) fail(value); });
  };
  /** « Annuler ce repas »: the stock command is undone, then the cooking is abandoned. */
  const undoMeal = () => {
    if (!session?.command) return;
    setBusy(true); void undoStockCommand(session.command.command_id).then(() => change({ state:'abandoned',error:null })).catch(fail).finally(() => setBusy(false));
  };
  const frozen = !!session && (session.state === 'pending' || session.state === 'done' || session.state === 'abandoned');
  // V11-03 E5: the timers follow the cooking up to the meal recorded; there, only those still running or not seen.
  const unseen = !!session && session.timers.some(timer => timerExpired(timer,now) && timer.acknowledged_at == null);
  const showTimers = !!session && (session.state === 'in_progress' || (['review','error','pending'].includes(session.state) && session.timers.length>0)
    || (session.state === 'done' && (unseen || session.timers.some(timer => timer.ends_at != null && timer.ends_at > now))));
  const acknowledge = () => { if (!session) return; timerAlarm.silence(); change({ timers:acknowledgeTimers(session.timers,Date.now()) }); };
  // Nothing taken from the stock: the meal is only recorded.
  const confirmLabel = review && !review.allocations.length ? 'Enregistrer le repas' : 'Retirer du stock';
  const recipeChanged = !!session && !!preview && preview.recipe.version !== session.recipe_version;
  const canConfirm = !busy && !!review && review.missing.length === 0 && !!preview && !recipeChanged;

  return {
    user, session, storageError, choicesError, error, setError, busy, preview, now, abandon, setAbandon,
    stepHeading, packagingNotice, notice, timerAlarm, keepAwake, wakeLock, choices, review, reviewError,
    fail, change, choose, refreshPreview, confirm, setServings, rereadRecipe, retryPreview, undoMeal,
    frozen, unseen, showTimers, acknowledge, confirmLabel, recipeChanged, canConfirm,
  };
}

export type CookingSessionController = ReturnType<typeof useCookingSessionController>;
