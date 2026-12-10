import { AnimatePresence, motion } from 'motion/react';
import { AnimateNumber } from 'motion-plus/react';
import { Minus, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Emoji } from '../Emoji';
import { Pressable } from '../Pressable';
import { spring } from '../motion';
import { EquipmentTile } from '../my-kitchen/EquipmentTile';
import { MAX_PEOPLE, MIN_PEOPLE, ONBOARDING_DEVICES, TASTES, onboardingSummary, toggled, type OnboardingAnswers } from './onboardingModel';

const titleClass = 'text-k32 font-extrabold leading-[1.05] tracking-[-0.035em] text-ink outline-none';
const leadClass = 'mt-2 text-k16 leading-snug text-ink-3';

export interface StepTitleProps {
  id: string;
  children: React.ReactNode;
  className?: string;
}

/** Le titre d'une étape : il reçoit le focus quand l'étape change, pour que VoiceOver la lise. */
export function StepTitle({ id, children, className }: StepTitleProps) {
  return <h1 id={id} tabIndex={-1} data-onboarding-title="" className={cn(titleClass, className)}>{children}</h1>;
}

/** Nuage d'icônes de l'accueil : position (%), taille. */
const CLOUD = [
  { e: 'carrot', x: 12, y: 8, s: 58 }, { e: 'egg', x: 62, y: 2, s: 50 }, { e: 'cheese', x: 80, y: 26, s: 62 },
  { e: 'tomato', x: 4, y: 40, s: 54 }, { e: 'noodles', x: 36, y: 22, s: 84 }, { e: 'fish', x: 70, y: 56, s: 58 },
  { e: 'broccoli', x: 24, y: 62, s: 60 }, { e: 'bread', x: 52, y: 74, s: 50 }, { e: 'lemon', x: 86, y: 78, s: 44 },
  { e: 'milk', x: 2, y: 80, s: 46 },
];

export function WelcomeStep({ titleId }: { titleId: string }) {
  return (
    <>
      <div className="relative mx-auto h-[min(330px,40dvh)] w-full max-w-[420px]" aria-hidden="true">
        {CLOUD.map((item, i) => (
          <motion.div key={item.e} className="absolute" style={{ left: `${item.x}%`, top: `${item.y}%` }}
            initial={{ scale: 0, rotate: -20, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }}
            transition={{ ...spring, delay: 0.08 + i * 0.06 }}>
            <motion.div animate={{ y: [0, -8 - (i % 3) * 3, 0], rotate: [0, i % 2 ? 6 : -6, 0] }}
              transition={{ duration: 3 + (i % 4) * 0.6, repeat: Infinity, ease: 'easeInOut', delay: i * 0.2 }}>
              <Emoji name={item.e} size={item.s} />
            </motion.div>
          </motion.div>
        ))}
      </div>
      <StepTitle id={titleId} className="mt-4 text-k38 leading-[1.02] tracking-[-0.04em]">Ta cuisine,<br />en pilote auto.</StepTitle>
      <p className="mt-3 text-k17 leading-snug text-ink-2">
        Kitchen OS sait ce que tu as, te dit quoi cuisiner ce soir et prépare ta liste de courses.
      </p>
    </>
  );
}

export interface HouseholdStepProps {
  titleId: string;
  people: number;
  onChange: (people: number) => void;
}

export function HouseholdStep({ titleId, people, onChange }: HouseholdStepProps) {
  const round = 'grid size-14 place-items-center rounded-full bg-canvas text-ink transition-opacity aria-disabled:opacity-30';
  // `aria-disabled` plutôt que `disabled` : le bouton garde le focus quand il atteint sa borne.
  const fewer = people <= MIN_PEOPLE, more = people >= MAX_PEOPLE;
  return (
    <>
      <StepTitle id={titleId}>Combien êtes-vous à la maison ?</StepTitle>
      <p className={leadClass}>J’adapte les portions et les quantités à acheter.</p>
      <div className="mt-12 flex items-center justify-center gap-6">
        <Pressable aria-label="Une personne de moins" scale={0.85} aria-disabled={fewer || undefined}
          onClick={() => { if (!fewer) onChange(people - 1); }} className={round}>
          <Minus className="size-6" strokeWidth={2.8} aria-hidden="true" />
        </Pressable>
        <p className="w-[110px] text-center" aria-live="polite">
          <AnimateNumber aria-hidden="true" className="text-[104px] font-extrabold leading-none tracking-[-0.06em] text-ink tabular-nums">{people}</AnimateNumber>
          <span className="sr-only">{people} {people > 1 ? 'personnes' : 'personne'}</span>
        </p>
        <Pressable aria-label="Une personne de plus" scale={0.85} aria-disabled={more || undefined}
          onClick={() => { if (!more) onChange(people + 1); }} className={round}>
          <Plus className="size-6" strokeWidth={2.8} aria-hidden="true" />
        </Pressable>
      </div>
      <motion.div layout aria-hidden="true" className="mx-auto mt-10 flex max-w-[330px] flex-wrap justify-center gap-2.5">
        <AnimatePresence mode="popLayout">
          {Array.from({ length: people }, (_, i) => (
            <motion.div key={i} layout initial={{ scale: 0, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0, opacity: 0 }}
              transition={spring} className="grid size-[76px] place-items-center rounded-[24px] bg-peach">
              <Emoji name="plate" size={52} />
            </motion.div>
          ))}
        </AnimatePresence>
      </motion.div>
    </>
  );
}

export interface ChoiceStepProps {
  titleId: string;
  selected: string[];
  onChange: (selected: string[]) => void;
}

export function TastesStep({ titleId, selected, onChange }: ChoiceStepProps) {
  return (
    <>
      <StepTitle id={titleId}>Qu’est-ce qui te fait envie ?</StepTitle>
      <p className={leadClass}>
        Choisis-en autant que tu veux.{' '}
        <span className="font-semibold text-ink">{selected.length ? `${selected.length} ${selected.length > 1 ? 'choisies' : 'choisie'}` : 'Aucune pour l’instant'}</span>
      </p>
      <ul className="mt-7 grid grid-cols-2 gap-2.5">
        {TASTES.map((taste, i) => {
          const on = selected.includes(taste.id);
          return (
            <li key={taste.id}>
              <Pressable scale={0.95} aria-pressed={on} onClick={() => onChange(toggled(selected, taste.id))}
                initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: i * 0.035 }}
                className={cn('flex min-h-16 w-full items-center gap-2.5 rounded-[20px] border-2 px-3 py-2 text-left text-k15 font-semibold leading-tight transition-colors focus-visible:ring-offset-2',
                  on ? 'border-ink bg-ink text-white' : 'border-transparent bg-canvas text-ink hover:bg-line/60')}>
                <motion.span className="shrink-0" animate={on ? { scale: [1, 1.3, 1], rotate: [0, -12, 0] } : { scale: 1, rotate: 0 }} transition={{ duration: 0.4 }}>
                  <Emoji name={taste.emoji} size={30} />
                </motion.span>
                <span className="[overflow-wrap:anywhere]">{taste.label}</span>
              </Pressable>
            </li>
          );
        })}
      </ul>
    </>
  );
}

export function KitchenStep({ titleId, selected, onChange }: ChoiceStepProps) {
  return (
    <>
      <StepTitle id={titleId}>Qu’est-ce qu’il y a dans ta cuisine ?</StepTitle>
      <p className={leadClass}>Je choisis et j’adapte tes recettes à ton matériel. Four, plaques et poêle sont comptés d’office.</p>
      <ul className="mt-6 grid grid-cols-3 gap-2">
        {ONBOARDING_DEVICES.map(entry => (
          <li key={entry.id} className="flex">
            <EquipmentTile entry={entry} on={selected.includes(entry.id)} onToggle={() => onChange(toggled(selected, entry.id))} />
          </li>
        ))}
      </ul>
      <p className="mt-4 text-k14 text-ink-3">Tu pourras tout compléter plus tard dans Profil, Ma cuisine.</p>
    </>
  );
}

const SUMMARY_EMOJI = ['plate', 'sparkles', 'cooking'];

export interface FirstStockStepProps {
  titleId: string;
  answers: OnboardingAnswers;
  people: number;
}

export function FirstStockStep({ titleId, answers, people }: FirstStockStepProps) {
  return (
    // Sur un écran bas (iPhone SE), l'illustration s'efface et le résumé passe avant l'explication :
    // ce qui est enregistré doit se lire sans défiler, puisque cet écran vaut accord.
    <div className="flex flex-col">
      <div className="relative mx-auto grid size-[200px] place-items-center [@media(max-height:700px)]:hidden" aria-hidden="true">
        <motion.div className="absolute inset-0 rounded-full bg-gradient-to-br from-sky via-lilac to-mint"
          animate={{ scale: [1, 1.05, 1], rotate: [0, 8, 0] }} transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }} />
        <motion.div initial={{ y: 30, rotate: -12, opacity: 0 }} animate={{ y: 0, rotate: -6, opacity: 1 }} transition={{ ...spring, delay: 0.1 }}>
          <Emoji name="receipt" size={110} />
        </motion.div>
      </div>
      <StepTitle id={titleId} className="mt-6 [@media(max-height:700px)]:mt-0">Ton stock en 30 secondes.</StepTitle>
      <p className={cn(leadClass, '[@media(max-height:620px)]:order-last [@media(max-height:620px)]:mt-4')}>
        Prends en photo ton dernier ticket de caisse : je reconnais chaque produit, puis tu le ranges dans ton stock en un geste.
      </p>
      <section aria-labelledby="onboarding-summary" className="mt-6 rounded-[22px] bg-canvas p-4 [@media(max-height:620px)]:mt-4">
        <h2 id="onboarding-summary" className="text-k15 font-bold text-ink">J’enregistre dans ton profil</h2>
        <ul className="mt-2 space-y-2">
          {onboardingSummary({ ...answers, people }).map((line, i) => (
            <li key={line} className="flex items-start gap-2.5 text-k15 leading-snug text-ink-2">
              <Emoji name={SUMMARY_EMOJI[i]} size={22} className="mt-px shrink-0" />
              <span>{line}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-k13 text-ink-3">Tu pourras tout modifier dans Profil.</p>
      </section>
    </div>
  );
}
