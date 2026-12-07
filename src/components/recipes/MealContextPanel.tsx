import { forwardRef, useRef, useState, type RefObject } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Stepper } from '@/components/ui/stepper';
import { defaultMealContext, type MealContext } from '@/lib/mealContext';

export interface MealDefaults { minutes?: number | null; servings?: number | null }

/** What the ideas are chosen for (`details`, blank fields taking the profile), and with the meal (`summary`). */
function describeMeal(value: MealContext, defaults?: MealDefaults) {
  const minutes=value.minutes || defaults?.minutes,servings=value.servings || defaults?.servings;
  const details = [minutes ? `${minutes} min` : null, servings ? `${servings} ${Number(servings)===1 ? 'personne' : 'personnes'}` : null, value.query || null, value.craving === 'warm' ? 'Chaud' : value.craving === 'fresh' ? 'Frais' : value.craving === 'comfort' ? 'Réconfortant' : null].filter((item): item is string => Boolean(item));
  return { details, summary:[value.occasion === 'lunch' ? 'Ce midi' : value.occasion === 'snack' ? 'Collation' : 'Ce soir', ...details].join(' · ') };
}

/**
 * The line of the home (V10-03B « Choisir et cuisiner », home fix 2026-12-07): what the ideas are chosen
 * for, then « Modifier »; while nothing is chosen, the invitation alone. The meal itself is left to the
 * page title, which follows it. A Button (V11-06 E2b) whose own classes are set back here: a line of
 * text with a tinted action, never a search field. It opens `MealContextSheet`, kept apart so that the
 * sheet stays open when a changed meal moves the line.
 */
export const MealContextPrompt = forwardRef<HTMLButtonElement, { value: MealContext; defaults?: MealDefaults; open: boolean; onOpen: () => void }>(function MealContextPrompt({ value, defaults, open, onOpen }, ref) {
  const { details } = describeMeal(value, defaults);
  return <Button ref={ref} variant="ghost" aria-haspopup="dialog" aria-expanded={open} onClick={onOpen} className="kitchen-meal-context h-auto min-h-11 w-full justify-between gap-3 whitespace-normal rounded-md px-0 py-2 text-left font-normal hover:bg-transparent">
    {details.length ? <><span className="kitchen-meal-context-summary">{details.join(' · ')}</span><span className="sr-only">, </span><span className="kitchen-meal-context-action">Modifier<span className="sr-only"> le repas</span></span></> : <span className="kitchen-meal-context-action">Une envie, une contrainte ?</span>}
  </Button>;
});

const OCCASIONS = [{ value:'lunch', label:'Déjeuner' }, { value:'dinner', label:'Dîner' }, { value:'snack', label:'Collation' }] as const;
type Occasion = typeof OCCASIONS[number]['value'];
const SERVINGS = { min:1, max:12 };
const people = (count: number) => `${count} ${count===1 ? 'personne' : 'personnes'}`;

/**
 * The sheet's form (sheets 2026-12-07): the choices are a draft, applied by « OK » only; « Annuler »,
 * a drag down or Escape leave the meal as it was. Mounted with the sheet, so each opening starts from
 * the meal in use.
 */
function MealContextEditor({ initial, defaults, onCancel, onConfirm }: { initial: MealContext; defaults?: MealDefaults; onCancel: () => void; onConfirm: (value: MealContext) => void }) {
  const [draft, setDraft] = useState<MealContext>(initial);
  const update = (patch: Partial<MealContext>) => setDraft(current => ({ ...current, ...patch }));
  const usual = defaults?.servings ?? null;
  return <>
    <DialogHeader className="sheet-nav-header">
      <div className="sheet-nav">
        <Button variant="ghost" className="sheet-nav-action" onClick={onCancel}>Annuler</Button>
        <DialogTitle className="sheet-nav-title">Ton repas</DialogTitle>
        <Button variant="ghost" className="sheet-nav-action sheet-nav-confirm" onClick={() => onConfirm(draft)}>OK</Button>
      </div>
      <DialogDescription>Ces choix concernent ce repas et restent valables aujourd’hui. Les champs laissés libres reprennent ton profil ou la recette.</DialogDescription>
    </DialogHeader>
    <SegmentedControl<Occasion> legend="Repas" options={OCCASIONS} value={draft.occasion as Occasion} onValueChange={occasion => update({ occasion })} />
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="text-sm">Temps disponible<select className="culinary-select" value={draft.minutes} onChange={e => update({ minutes: e.target.value })}><option value="">Temps du profil</option><option value="15">15 minutes</option><option value="20">20 minutes</option><option value="30">30 minutes</option><option value="60">1 heure</option></select></label>
      <label className="text-sm">Envie<select className="culinary-select" value={draft.query} onChange={e => update({ query: e.target.value })}><option value="">Toutes les envies</option><option value="soupe">Soupe</option><option value="salade">Salade</option><option value="pâtes">Pâtes</option><option value="riz">Riz</option></select></label>
      <label className="text-sm sm:col-span-2">Style de repas<select className="culinary-select" value={draft.craving} onChange={e => update({ craving: e.target.value })}><option value="any">Indifférent</option><option value="warm">Chaud</option><option value="fresh">Frais</option><option value="comfort">Réconfortant</option></select></label>
    </div>
    <Stepper label="Portions pour ce repas" value={draft.servings ? Number(draft.servings) : null} base={usual} min={SERVINGS.min} max={SERVINGS.max}
      onValueChange={count => update({ servings: String(count) })} decreaseLabel="Une personne de moins" increaseLabel="Une personne de plus"
      format={count => count !== null ? people(count) : usual ? `${people(usual)}, selon ton profil` : 'Selon ton profil ou la recette'} />
    <Button variant="ghost" className="h-auto min-h-11 w-full whitespace-normal" onClick={() => setDraft({ ...defaultMealContext })}>Réinitialiser ce repas</Button>
  </>;
}

/**
 * The meal controls in a sheet. Closing gives the focus back to `opener`, wherever the line now is;
 * when a changed meal has put the line out of sight (a closed fold), to `fallbackFocus`, the meal.
 */
export function MealContextSheet({ value, onChange, open, onOpenChange, opener, fallbackFocus, defaults }: { value: MealContext; onChange: (value: MealContext) => void; open: boolean; onOpenChange: (open: boolean) => void; opener: RefObject<HTMLElement>; fallbackFocus?: RefObject<HTMLElement>; defaults?: MealDefaults }) {
  const returnFocus = (event: Event) => {
    const target = opener.current ?? fallbackFocus?.current;
    if (target) { event.preventDefault(); target.focus(); }
  };
  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="routine-dialog" presentation="sheet" closeButton={false} onCloseAutoFocus={returnFocus}>
      <MealContextEditor initial={value} defaults={defaults} onCancel={() => onOpenChange(false)} onConfirm={draft => { onChange(draft); onOpenChange(false); }} />
    </DialogContent>
  </Dialog>;
}

/** The meal settings and their sheet together: the home line (`prompt`), or the summary then « Modifier le repas ». */
export default function MealContextPanel({ value, onChange, defaults, variant='inline' }: { value: MealContext; onChange: (value: MealContext) => void; defaults?: MealDefaults; variant?: 'inline' | 'prompt' }) {
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  return <>
    {variant==='prompt' ? <MealContextPrompt ref={opener} value={value} defaults={defaults} open={open} onOpen={() => setOpen(true)} /> : <div className="flex min-h-11 items-center justify-between gap-3 border-b pb-2">
      <p className="text-sm font-medium break-words" aria-label="Contexte du repas">{describeMeal(value, defaults).summary}</p>
      <Button ref={opener} variant="ghost" className="min-h-11 shrink-0" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>Modifier le repas</Button>
    </div>}
    <MealContextSheet value={value} onChange={onChange} open={open} onOpenChange={setOpen} opener={opener} defaults={defaults} />
  </>;
}
