import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { ChevronLeft } from 'lucide-react';
import { Emoji } from '../Emoji';
import { Pressable } from '../Pressable';
import { spring } from '../motion';
import { ONBOARDING_STEPS, stepIndex } from './onboardingModel';
import { FirstStockStep, HouseholdStep, KitchenStep, TastesStep, WelcomeStep } from './OnboardingSteps';
import { useFirstLaunch } from './useFirstLaunch';

const primary = 'flex h-[58px] w-full items-center justify-center gap-2 rounded-full bg-ink text-k17 font-bold text-white shadow-float aria-disabled:opacity-50';
const secondary = 'h-12 w-full text-k16 font-semibold text-ink-3 aria-disabled:opacity-50';

/**
 * Le premier lancement de la nouvelle interface (prototype validé, PRP V11-08 D7) : plein écran, une étape à la
 * fois, « Passer » toujours visible. La dernière étape dit ce qui est enregistré dans le profil, puis l'enregistre.
 */
export function OnboardingScreen({ owner }: { owner: string }) {
  const flow = useFirstLaunch(owner);
  const { step, answers } = flow.state;
  const index = stepIndex(step);
  const last = index === ONBOARDING_STEPS.length - 1;
  const [direction, setDirection] = useState<1 | -1>(1);
  const titleId = `onboarding-${step}`;
  const firstRender = useRef(true);

  // Le titre de la nouvelle étape reçoit le focus (pas au premier affichage, qui garde l'ordre naturel).
  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return; }
    document.getElementById(titleId)?.focus();
  }, [titleId]);

  const move = (delta: 1 | -1) => { if (flow.saving) return; setDirection(delta); flow.move(delta); };
  // Pendant l'envoi, rien d'autre ne part ; les boutons gardent le focus (`aria-disabled`).
  const locked = flow.saving || undefined;

  return (
    <MotionConfig reducedMotion="user">
      <section aria-labelledby={titleId} className="fixed inset-0 z-30 flex flex-col overflow-hidden bg-white font-kitchen text-ink">
        <header className="flex shrink-0 items-center gap-3 px-4 pt-[max(12px,env(safe-area-inset-top))]">
          <div className="mx-auto flex w-full max-w-[560px] items-center gap-3">
            <Pressable aria-label="Étape précédente" onClick={() => move(-1)} disabled={index === 0} aria-hidden={index === 0 || undefined}
              aria-disabled={locked} tabIndex={index === 0 ? -1 : undefined}
              className="grid size-11 shrink-0 place-items-center rounded-full bg-canvas disabled:invisible aria-disabled:opacity-50">
              <ChevronLeft className="size-[22px] text-ink" strokeWidth={2.4} aria-hidden="true" />
            </Pressable>
            <div className="flex flex-1 gap-1.5" aria-hidden="true">
              {ONBOARDING_STEPS.map((id, i) => (
                <div key={id} className="h-2 flex-1 overflow-hidden rounded-full bg-ink/10">
                  <motion.div className="h-full rounded-full bg-ink" initial={false} animate={{ width: i <= index ? '100%' : '0%' }} transition={spring} />
                </div>
              ))}
            </div>
            <p className="sr-only" aria-live="polite">Étape {index + 1} sur {ONBOARDING_STEPS.length}</p>
            {/* « Passer » quitte tout l'accueil, sans rien enregistrer : son nom le dit, à côté de « Passer cette étape ». */}
            <button type="button" onClick={flow.skip} aria-label="Passer l’accueil" aria-disabled={locked}
              className="min-h-11 shrink-0 cursor-pointer rounded-full px-2 text-k15 font-semibold text-ink-3 outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-ink/40 aria-disabled:opacity-50">
              Passer
            </button>
          </div>
        </header>

        <div className="relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain">
          <AnimatePresence mode="popLayout" initial={false} custom={direction}>
            <motion.div key={step} custom={direction}
              variants={{
                enter: (d: number) => ({ x: d > 0 ? 80 : -80, opacity: 0 }),
                center: { x: 0, opacity: 1 },
                exit: (d: number) => ({ x: d > 0 ? -80 : 80, opacity: 0 }),
              }}
              initial="enter" animate="center" exit="exit" transition={spring}
              className="mx-auto w-full max-w-[560px] px-6 pb-8 pt-8">
              {step === 'welcome' && <WelcomeStep titleId={titleId} />}
              {step === 'household' && <HouseholdStep titleId={titleId} people={flow.people} onChange={people => flow.answer({ people })} />}
              {step === 'tastes' && <TastesStep titleId={titleId} selected={answers.tastes} onChange={tastes => flow.answer({ tastes })} />}
              {step === 'kitchen' && <KitchenStep titleId={titleId} selected={answers.devices} onChange={devices => flow.answer({ devices })} />}
              {step === 'first-stock' && <FirstStockStep titleId={titleId} answers={answers} people={flow.people} />}
            </motion.div>
          </AnimatePresence>
        </div>

        <footer className="shrink-0 px-6 pb-[max(20px,env(safe-area-inset-bottom))] pt-3">
          <div className="mx-auto flex w-full max-w-[560px] flex-col gap-2">
            {flow.storageNote && <p className="text-k13 text-ink-3">{flow.storageNote}</p>}
            {last && flow.review && (
              <div role="status" className="rounded-2xl bg-amber px-4 py-3 text-k14 text-amber-ink">
                <p>Ton profil contient des préférences à vérifier avant d’y ajouter tes réponses.</p>
                <Link to="/settings?section=cooking" className="mt-1 inline-flex min-h-11 items-center font-semibold underline underline-offset-2">Ouvrir mon profil alimentaire</Link>
              </div>
            )}
            {last && (flow.error || flow.profileError) && (
              <div role="alert" className="rounded-2xl bg-rose px-4 py-3 text-k14 text-rose-ink">
                <p>{flow.error ?? flow.profileError}</p>
                {flow.profileError && !flow.error && (
                  <button type="button" onClick={flow.reloadProfile} className="mt-1 min-h-11 font-semibold underline underline-offset-2">Réessayer</button>
                )}
              </div>
            )}
            {!last ? (
              <Pressable onClick={() => move(1)} className={primary}>
                {step === 'welcome' ? 'C’est parti'
                  : step === 'kitchen'
                    ? answers.devices.length ? `Continuer avec ${answers.devices.length} ${answers.devices.length > 1 ? 'appareils' : 'appareil'}` : 'Passer cette étape'
                    : 'Continuer'}
              </Pressable>
            ) : (
              <>
                <Pressable onClick={() => { if (flow.canSave) void flow.finish(true); }} aria-disabled={!flow.canSave || undefined} aria-busy={flow.saving || undefined} className={primary}>
                  <Emoji name="receipt" size={24} />
                  {/* Sous 390 px, la fin du texte s'efface pour garder le bouton sur une ligne. */}
                  {flow.saving ? 'Enregistrement…' : <span>Enregistrer et scanner<span className="max-[389px]:hidden"> mon ticket</span></span>}
                </Pressable>
                <Pressable onClick={() => { if (flow.canSave) void flow.finish(false); }} aria-disabled={!flow.canSave || undefined} className={secondary}>
                  Enregistrer, je scannerai plus tard
                </Pressable>
              </>
            )}
          </div>
        </footer>
      </section>
    </MotionConfig>
  );
}
