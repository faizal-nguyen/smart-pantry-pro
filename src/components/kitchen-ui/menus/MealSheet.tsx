import { useEffect, useRef, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { AnimateNumber } from 'motion-plus/react';
import { ArrowRightLeft, Check, ChevronRight, Minus, Plus, Soup, Undo2, X } from 'lucide-react';
import type { CookStatus } from '@/hooks/useCookRecipe';
import type { MenuEntryView } from '@/hooks/useWeeklyMenu';
import { slotLabel } from '@/lib/menuEdit';
import { cn } from '@/lib/utils';
import { DishPhoto } from '../DishPhoto';
import { KitchenSheet } from '../KitchenSheet';
import { Pressable } from '../Pressable';
import { lower, portions } from './menusLook';

export type MealChoice = 'move' | 'leftover' | 'remove';

export interface MealSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCloseAutoFocus: (event: Event) => void;
  entry: MenuEntryView;
  name: string;
  photoUrl: string | null;
  /** Le repas d'où vient un reste (absent : d'une autre semaine). */
  origin: MenuEntryView | null;
  /** La fiche de la recette, quand le repas en a une. */
  path: string | null;
  /** La cuisson du repas ; aucune pour un reste ou un repas sans recette. */
  cooking: { status: CookStatus; cook: () => Promise<void>; undo: () => Promise<void> } | null;
  /** Une modification de ce repas est en cours. */
  busy: boolean;
  /** Une modification du menu est en cours : les autres attendent. */
  locked: boolean;
  error: string | null;
  canLess: boolean;
  canMore: boolean;
  onServings: (servings: number) => void;
  canLeftover: boolean;
  onChoose: (choice: MealChoice) => void;
}

/**
 * La feuille d'un repas : la recette d'abord, puis les portions, la cuisson et les actions plus rares
 * (déplacer, prévoir des restes, retirer), comme la fiche d'un produit du stock. Les commandes sont
 * celles de la carte actuelle ; un refus se lit ici, la notice de la page étant derrière la feuille.
 */
export function MealSheet(props: MealSheetProps) {
  const { entry, name, cooking, locked, error } = props;
  const isLeftover = !!entry.leftover_of;
  return (
    <KitchenSheet open={props.open} onOpenChange={props.onOpenChange} onCloseAutoFocus={props.onCloseAutoFocus} title={name}
      description={`${slotLabel(entry)} : portions, cuisson et autres actions`}>
      <div className="overflow-y-auto px-5 pb-8 pt-5">
        <div className="flex items-center gap-4">
          <span className="relative size-[84px] shrink-0 overflow-hidden rounded-[26px]"><DishPhoto imageUrl={props.photoUrl} fallbackSize={52} /></span>
          <div className="min-w-0">
            <p className="text-k14 font-semibold text-ink-3">{slotLabel(entry)}</p>
            <h2 className="text-k24 font-extrabold leading-tight tracking-[-0.03em] text-ink">{name}</h2>
            {isLeftover && (
              <p className="mt-1 flex items-center gap-1 text-k14 font-medium text-ink-3">
                <Soup className="size-4" aria-hidden="true" />
                {props.origin ? `Reste du ${lower(slotLabel(props.origin))}` : 'Reste d’un repas d’une autre semaine'}
              </p>
            )}
          </div>
        </div>

        <ServingsCard name={name} servings={entry.servings} busy={props.busy} canLess={props.canLess} canMore={props.canMore} onServings={props.onServings} />
        {error && <p role="alert" className="mt-3 rounded-[18px] bg-rose px-4 py-3 text-k14 font-semibold text-rose-ink">{error}</p>}

        {props.path && (
          <Link to={props.path} className="mt-6 flex h-14 w-full items-center justify-center rounded-full bg-ink text-k16 font-semibold text-page outline-none transition-transform active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 motion-reduce:transform-none">
            Voir la recette
          </Link>
        )}
        {cooking && <CookRow name={name} cooking={cooking} busy={props.busy} />}

        <ul className="mt-5 divide-y divide-line">
          <ChoiceRow icon={<ArrowRightLeft className="size-[18px]" aria-hidden="true" />} disabled={locked} onClick={() => props.onChoose('move')}>Déplacer…</ChoiceRow>
          {props.canLeftover && <ChoiceRow icon={<Soup className="size-[18px]" aria-hidden="true" />} disabled={locked} onClick={() => props.onChoose('leftover')}>Prévoir des restes…</ChoiceRow>}
          <ChoiceRow icon={<X className="size-[18px]" aria-hidden="true" />} disabled={locked} danger onClick={() => props.onChoose('remove')}>Retirer du menu</ChoiceRow>
        </ul>
      </div>
    </KitchenSheet>
  );
}

function ServingsCard({ name, servings, busy, canLess, canMore, onServings }:
  { name: string; servings: number; busy: boolean; canLess: boolean; canMore: boolean; onServings: (servings: number) => void }) {
  // aria-disabled, not disabled: a focused button that becomes disabled drops keyboard focus.
  const side = 'grid size-14 place-items-center rounded-[20px] bg-elevated shadow-card aria-disabled:opacity-40';
  return (
    <div role="group" aria-label={`Portions de ${name}`} aria-busy={busy || undefined} className="mt-6 flex items-center justify-between rounded-[26px] bg-canvas p-2">
      <Pressable aria-label={`Une portion de moins pour ${name}`} aria-disabled={!canLess} onClick={() => { if (canLess) onServings(servings - 1); }} className={side}>
        <Minus className="size-5" strokeWidth={2.6} aria-hidden="true" />
      </Pressable>
      <div className="flex items-baseline gap-1.5">
        <span aria-hidden="true" className="flex items-baseline gap-1.5">
          <AnimateNumber className="text-k40 font-extrabold tracking-[-0.04em] tabular-nums text-ink">{servings}</AnimateNumber>
          <span className="text-k17 font-semibold text-ink-3">{servings > 1 ? 'portions' : 'portion'}</span>
        </span>
        {/* La notice de la page est masquée tant que la feuille est ouverte : la valeur s'annonce ici. */}
        <span role="status" className="sr-only">{portions(servings)}</span>
      </div>
      <Pressable aria-label={`Une portion de plus pour ${name}`} aria-disabled={!canMore} onClick={() => { if (canMore) onServings(servings + 1); }} className={side}>
        <Plus className="size-5" strokeWidth={2.6} aria-hidden="true" />
      </Pressable>
    </div>
  );
}

/** Cuisinée une fois : le stock est déduit ; « Annuler » le rend. Le focus passe d'un bouton à l'autre. */
function CookRow({ name, cooking, busy }: { name: string; cooking: NonNullable<MealSheetProps['cooking']>; busy: boolean }) {
  const cooked = cooking.status === 'cooked' || cooking.status === 'undoing';
  const cookButton = useRef<HTMLButtonElement>(null);
  const undoButton = useRef<HTMLButtonElement>(null);
  const handover = useRef(false);
  useEffect(() => {
    if (!handover.current) return;
    handover.current = false;
    (cooked ? undoButton : cookButton).current?.focus();
  }, [cooked]);
  if (cooked) {
    const undoing = cooking.status === 'undoing';
    return (
      <div className="mt-3 flex min-h-14 items-center justify-between gap-3 rounded-[22px] bg-mint py-1.5 pl-4 pr-1.5">
        <p className="flex items-center gap-1.5 text-k15 font-semibold text-mint-ink">
          <Check className="size-4" strokeWidth={3} aria-hidden="true" />
          <span aria-hidden="true">Cuisinée</span><span className="sr-only">{name} est cuisinée</span>
        </p>
        <button ref={undoButton} type="button" aria-disabled={undoing || undefined} aria-label={`Annuler : ${name} n’est pas cuisinée`}
          onClick={() => { if (!undoing) { handover.current = true; void cooking.undo(); } }}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-elevated px-4 text-k14 font-semibold text-ink outline-none focus-visible:ring-2 focus-visible:ring-ink aria-disabled:opacity-50">
          <Undo2 className="size-4" aria-hidden="true" />Annuler
        </button>
      </div>
    );
  }
  const waiting = busy || cooking.status === 'cooking';
  return (
    <button ref={cookButton} type="button" aria-disabled={waiting || undefined} aria-label={`Marquer ${name} comme cuisinée`}
      onClick={() => { if (!waiting) { handover.current = true; void cooking.cook(); } }}
      className="mt-3 flex h-14 w-full items-center justify-center gap-2 rounded-full bg-canvas text-k16 font-semibold text-ink outline-none transition-transform active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ink aria-disabled:opacity-50 motion-reduce:transform-none">
      <Check className="size-5" strokeWidth={2.6} aria-hidden="true" />
      {cooking.status === 'cooking' ? 'Enregistrement…' : 'Marquer comme cuisinée'}
    </button>
  );
}

function ChoiceRow({ children, icon, onClick, disabled, danger }: { children: ReactNode; icon: ReactNode; onClick: () => void; disabled: boolean; danger?: boolean }) {
  return (
    <li>
      <button type="button" aria-disabled={disabled || undefined} onClick={() => { if (!disabled) onClick(); }}
        className={cn('flex min-h-12 w-full items-center gap-3 py-3 text-left text-k16 font-medium outline-none focus-visible:ring-2 focus-visible:ring-ink aria-disabled:opacity-40', danger ? 'text-rose-ink' : 'text-ink')}>
        <span className={danger ? 'text-rose-ink' : 'text-ink-3'}>{icon}</span>
        <span className="flex-1">{children}</span>
        <ChevronRight className="size-4 text-ink-3" aria-hidden="true" />
      </button>
    </li>
  );
}
