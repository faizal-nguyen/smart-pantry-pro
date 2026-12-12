import { useEffect, useId, useRef, type ReactNode } from 'react';
import { AnimateNumber } from 'motion-plus/react';
import { Minus, Plus } from 'lucide-react';
import { APP_LOCALE } from '@smart/shared';
import type { ScreenWakeLock } from '@/hooks/useScreenWakeLock';
import { MAX_SERVINGS, MIN_SERVINGS } from '@/hooks/useCookingSessionController';
import { SCREEN_AWAKE_TEXT } from '@/lib/screenAwakeText';
import { Emoji } from '../Emoji';
import { Pressable } from '../Pressable';
import { emojiForProduct } from '../stock/stockLook';
import { ABANDON_BUTTON_ID } from './cookingLook';

const stepperButton = 'grid size-11 place-items-center rounded-full bg-elevated text-ink shadow-card disabled:opacity-40';

/** Les portions, de 1 à 100, comme le champ de l'ancien écran : changées, elles remettent la revue à zéro. */
export function ServingsStepper({ servings, onChange, className }: { servings: number; onChange: (value: number) => void; className?: string }) {
  const labelId = useId();
  return (
    <div className={`flex items-center justify-between rounded-[22px] bg-canvas p-2 pl-4 ${className ?? ''}`}>
      <span id={labelId} className="text-k16 font-semibold text-ink">Portions</span>
      <div className="flex items-center gap-1" role="group" aria-labelledby={labelId}>
        <Pressable onClick={() => onChange(servings - 1)} disabled={servings - 1 < MIN_SERVINGS} aria-label="Une portion de moins" scale={0.9} className={stepperButton}>
          <Minus className="size-5" strokeWidth={2.6} aria-hidden="true" />
        </Pressable>
        <span className="flex min-w-[4.5rem] items-baseline justify-center gap-1 text-k18 font-extrabold tabular-nums text-ink" aria-live="polite">
          <AnimateNumber locales={APP_LOCALE}>{servings}</AnimateNumber><span className="text-k14 font-semibold text-ink-3">pers.</span>
        </span>
        <Pressable onClick={() => onChange(servings + 1)} disabled={servings + 1 > MAX_SERVINGS} aria-label="Une portion de plus" scale={0.9} className={stepperButton}>
          <Plus className="size-5" strokeWidth={2.6} aria-hidden="true" />
        </Pressable>
      </div>
    </div>
  );
}

/** L'erreur du dernier geste, de la session ou de la revue : lue tout de suite. */
export function CookingAlert({ message }: { message: string | null | undefined }) {
  const ref = useRef<HTMLParagraphElement>(null);
  // Une erreur venue d'en bas (un minuteur, par exemple) ne reste pas hors de l'écran.
  useEffect(() => { if (message) ref.current?.scrollIntoView?.({ block: 'nearest' }); }, [message]);
  if (!message) return null;
  return <p ref={ref} role="alert" className="mt-4 scroll-mt-24 rounded-[18px] bg-rose px-4 py-3 text-k15 font-semibold text-rose-ink">{message}</p>;
}

/** L'écran gardé allumé : une ligne discrète, jamais une alerte ; refusé, un bouton le redemande. */
export function AwakeLine({ wakeLock }: { wakeLock: ScreenWakeLock }) {
  if (wakeLock.state === 'off') return null;
  return (
    <div className="mt-6 rounded-[20px] bg-canvas px-4 py-3">
      <div className="flex items-start gap-3">
        <Emoji name={wakeLock.state === 'active' ? 'sun' : 'moon'} size={22} className="mt-px shrink-0" />
        <p className="min-w-0 flex-1 text-k14 text-ink-2">{SCREEN_AWAKE_TEXT[wakeLock.state]}</p>
      </div>
      {wakeLock.state === 'refused' && (
        <Pressable onClick={wakeLock.retry} className="ml-[34px] mt-2 min-h-11 rounded-full bg-elevated px-4 text-k14 font-semibold text-ink shadow-card">Garder l’écran allumé</Pressable>
      )}
    </div>
  );
}

/** Discret, en fin de page : l'abandon se confirme dans une feuille. */
export function AbandonButton({ onClick }: { onClick: () => void }) {
  return (
    <div className="mt-8 flex justify-center">
      <Pressable id={ABANDON_BUTTON_ID} onClick={onClick} aria-haspopup="dialog" className="min-h-11 rounded-full px-4 text-k15 font-semibold text-ink-3">
        Abandonner cette cuisine
      </Pressable>
    </div>
  );
}

/** Un ingrédient et sa quantité pour les portions choisies : « Lait » · « 0,5 l ». */
export function IngredientRow({ name, amount }: { name: string; amount: ReactNode }) {
  return (
    <li className="flex items-center gap-3.5 border-b border-line py-2.5 last:border-0">
      <span className="grid size-12 shrink-0 place-items-center rounded-[16px] bg-canvas" aria-hidden="true">
        <Emoji name={emojiForProduct(name)} size={30} />
      </span>
      <span className="min-w-0 flex-1 break-words text-k16 font-semibold leading-snug text-ink">{name}<span className="sr-only">, </span></span>
      <span className="shrink-0 text-right text-k15 font-semibold text-ink-2">{amount}</span>
    </li>
  );
}
