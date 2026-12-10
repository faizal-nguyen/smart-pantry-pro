import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { ChevronLeft } from 'lucide-react';
import { useCookingSessionController, type CookingSessionController } from '@/hooks/useCookingSessionController';
import type { UsedRow } from '@/lib/cookingReview';
import { timerExpired } from '@/lib/cookingTimers';
import { kitchenAlarm } from '@/lib/kitchenAlarm';
import { recipeDetailPath } from '@/lib/recipeLinks';
import type { CookingSession } from '@/services/cookingSessions';
import { Emoji } from '../Emoji';
import { Pressable } from '../Pressable';
import { AbandonSheet } from './AbandonSheet';
import { CookingFrame, CookingTopBar } from './CookingFrame';
import { AbandonButton, AwakeLine, CookingAlert } from './CookingParts';
import { CookingPrepared } from './CookingPrepared';
import { CookingReview } from './CookingReview';
import { AllIngredients, CookingStepView } from './CookingStepView';
import { CookingTimerPanel, TimerAlarmBanner } from './CookingTimerPanel';
import { CookingAbandoned, CookingDone, CookingPending } from './CookingEnd';
import { COOKING_HEADING_ID, pageTitle, primaryAction, roundAction, TIMERS_TITLE_ID } from './cookingLook';
import { useCookingPhoto } from './useCookingPhoto';

/** Le temps pendant lequel « Terminer », tout juste apparu, ignore un appui (double appui sur « Étape suivante »). */
const FINISH_GUARD_MS = 450;

type View = 'prepared' | 'steps' | 'review' | 'pending' | 'done' | 'abandoned';
const VIEW: Record<CookingSession['state'], View> = { prepared: 'prepared', in_progress: 'steps', review: 'review', error: 'review', pending: 'pending', done: 'done', abandoned: 'abandoned' };

/**
 * Refonte 2026-12-10 — le mode cuisine de la nouvelle interface (prototype validé) : plein écran, une étape à
 * la fois en très grand, minuteurs en cartes, puis « Ce que tu as utilisé » et la fin du repas. Toutes les
 * règles viennent du même contrôleur que l'écran actuel (useCookingSessionController).
 */
export default function CookingScreen({ sessionId }: { sessionId?: string }) {
  const controller = useCookingSessionController(sessionId);
  return (
    // « Réduire les animations » d'iOS : les glissements, éclats et barres changent sans mouvement.
    <MotionConfig reducedMotion="user">
      {!controller.session || controller.storageError
        ? <Unavailable message={controller.storageError} />
        : <CookingSessionView controller={controller} session={controller.session} />}
    </MotionConfig>
  );
}

function Unavailable({ message }: { message: string | null }) {
  return (
    <CookingFrame>
      <div className="flex flex-col items-center pt-20 text-center">
        <Emoji name="cooking" size={72} />
        <h1 className={`mt-5 ${pageTitle}`}>Session indisponible</h1>
        <p role="alert" className="mt-2 max-w-[340px] text-k16 text-ink-2">{message || 'Cette progression n’est pas accessible sur cet appareil et ce compte.'}</p>
        <Link to="/kitchen" className="mt-6 inline-flex h-12 items-center rounded-full bg-ink px-6 text-k16 font-bold text-white">Aujourd’hui</Link>
      </div>
    </CookingFrame>
  );
}

function CookingSessionView({ controller: c, session }: { controller: CookingSessionController; session: CookingSession }) {
  const photo = useCookingPhoto(c.user.id, session.recipe);
  const [direction, setDirection] = useState(1);
  // Ce que la revue retire, gardé au moment de confirmer : la carte « Retiré de ton stock » le montre.
  const [taken, setTaken] = useState<UsedRow[] | null>(null);
  // Ouverte déjà terminée, la cuisine ne se fête pas une deuxième fois.
  const [openedAs] = useState(session.state);
  const view = VIEW[session.state];
  const shownView = useRef(view);
  useEffect(() => {
    if (shownView.current === view) return;
    shownView.current = view;
    // Les étapes posent le focus sur « Étape N sur M » (contrôleur) ; les autres vues, sur leur titre.
    if (view !== 'steps') document.getElementById(COOKING_HEADING_ID)?.focus();
  }, [view]);

  const alert = c.error || session.error || c.reviewError;
  const due = c.showTimers ? session.timers.filter(timer => timerExpired(timer, c.now) && timer.acknowledged_at == null) : [];
  const go = (delta: number) => { setDirection(delta); c.change({ step: session.step + delta }); };
  const confirm = () => {
    // Tout ce que la revue retire, jauges comprises : les lignes « avant → après » qu'elle a montrées.
    if (c.review && !session.command) setTaken(c.review.rows.filter(row => row.lines.length > 0));
    void c.confirm();
  };
  // « J'ai vu » disparaît avec la bannière : le focus passe au titre des minuteurs.
  const acknowledge = () => { c.acknowledge(); document.getElementById(TIMERS_TITLE_ID)?.focus(); };
  const timers = c.showTimers && (
    <CookingTimerPanel timers={session.timers} step={session.step} stepText={session.steps[session.step] ?? ''} canStart={session.state === 'in_progress'}
      now={c.now} sound={kitchenAlarm.sound()} onChange={next => c.change({ timers: next })} onPrime={kitchenAlarm.prime} onError={c.setError} />
  );
  const abandon = !c.frozen && <AbandonButton onClick={() => c.setAbandon(true)} />;

  let content: ReactNode, actions: ReactNode;
  switch (view) {
    case 'prepared':
      content = <CookingPrepared controller={c} session={session} photo={photo} alert={alert} />;
      actions = <Pressable onClick={() => c.change({ state: 'in_progress' })} className={`${primaryAction} w-full`}>Commencer les étapes</Pressable>;
      break;
    case 'steps':
      content = <>
        <CookingAlert message={alert} />
        <CookingStepView controller={c} session={session} photo={photo} direction={direction} onStep={go} />
        {timers}
        {session.ingredients.length > 0 && <AllIngredients controller={c} session={session} />}
        <AwakeLine wakeLock={c.wakeLock} />
        {abandon}
      </>;
      actions = <StepActions session={session} onStep={go} onFinish={() => c.change({ state: 'review' })} />;
      break;
    case 'review':
      content = <><CookingReview controller={c} session={session} alert={alert} />{timers}<AwakeLine wakeLock={c.wakeLock} />{abandon}</>;
      actions = <ReviewActions controller={c} onBack={() => c.change({ state: 'in_progress' })} onConfirm={confirm} />;
      break;
    case 'pending':
      content = <><CookingPending session={session} alert={alert} />{timers}<AwakeLine wakeLock={c.wakeLock} /></>;
      actions = (
        <Pressable aria-disabled={c.busy || undefined} onClick={() => void c.confirm()} className={`${primaryAction} w-full aria-disabled:opacity-60`}>
          {c.busy ? 'Vérification…' : 'Vérifier la confirmation'}
        </Pressable>
      );
      break;
    case 'done':
      content = <><CookingDone controller={c} session={session} alert={alert} taken={taken} celebrate={openedAs !== 'done'} />{timers}<AwakeLine wakeLock={c.wakeLock} /></>;
      actions = <Link to="/kitchen" aria-label="Terminer : revenir à Aujourd’hui" className={`${primaryAction} w-full`}>Terminer</Link>;
      break;
    case 'abandoned':
      content = <CookingAbandoned session={session} alert={alert} />;
      actions = <Link to={recipeDetailPath(session.recipe, session.servings, session.meal?.id)} className={`${primaryAction} w-full`}>Voir la recette</Link>;
      break;
  }

  return (
    <CookingFrame top={<CookingTopBar session={session} />} timerAlarm={c.showTimers && c.unseen}
      onClickCapture={session.timers.length ? kitchenAlarm.prime : undefined}
      bottom={<><TimerAlarmBanner due={due} onAcknowledge={acknowledge} />{actions}</>}>
      {content}
      <AbandonSheet open={c.abandon && !c.frozen} onOpenChange={c.setAbandon} onConfirm={() => { c.setAbandon(false); c.change({ state: 'abandoned' }); }} />
    </CookingFrame>
  );
}

/** ‹ et « Étape suivante » ; à la dernière, « Terminer » mène à la vérification des ingrédients. */
function StepActions({ session, onStep, onFinish }: { session: CookingSession; onStep: (delta: number) => void; onFinish: () => void }) {
  const last = session.step >= session.steps.length - 1;
  // « Terminer » prend la place d'« Étape suivante » : un double appui ne doit pas sauter la dernière étape.
  const shownAt = useRef(0);
  useEffect(() => { shownAt.current = Date.now(); }, [session.step]);
  const finish = () => { if (Date.now() - shownAt.current >= FINISH_GUARD_MS) onFinish(); };
  return (
    <div className="flex items-center gap-3">
      <Pressable aria-label="Étape précédente" disabled={session.step === 0} onClick={() => onStep(-1)} className={roundAction}>
        <ChevronLeft className="size-6" strokeWidth={2.4} aria-hidden="true" />
      </Pressable>
      {last
        ? <Pressable onClick={finish} className={primaryAction}>Terminer<span className="sr-only"> : vérifier les ingrédients</span></Pressable>
        : <Pressable onClick={() => onStep(1)} className={primaryAction}>Étape suivante</Pressable>}
    </div>
  );
}

/** Retirer du stock (ou seulement enregistrer le repas), annulable juste après ; ‹ revient aux étapes. */
function ReviewActions({ controller: c, onBack, onConfirm }: { controller: CookingSessionController; onBack: () => void; onConfirm: () => void }) {
  return (
    <>
      <p className="pb-2 text-center text-k13 font-medium text-ink-3">Annulable juste après</p>
      <div className="flex items-center gap-3">
        <Pressable aria-label="Revenir aux étapes" onClick={onBack} className={roundAction}>
          <ChevronLeft className="size-6" strokeWidth={2.4} aria-hidden="true" />
        </Pressable>
        {/* Pendant l'envoi, le bouton garde le focus (aria-disabled) ; le contrôleur ignore un deuxième appui. */}
        <Pressable disabled={!c.canConfirm && !c.busy} aria-disabled={c.busy || undefined} onClick={onConfirm} className={`${primaryAction} aria-disabled:opacity-60`}>
          {c.busy ? 'Envoi…' : c.confirmLabel}
        </Pressable>
      </div>
    </>
  );
}
