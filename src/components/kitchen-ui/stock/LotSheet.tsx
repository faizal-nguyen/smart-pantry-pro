import { useEffect, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AnimateNumber } from 'motion-plus/react';
import { CalendarDays, ChevronRight, Minus, Pencil, Plus } from 'lucide-react';
import { APP_LOCALE, calendarDate, formatNumber } from '@smart/shared';
import type { InventoryItem } from '@/hooks/useInventory';
import type { StockStep } from '@/lib/stockSteps';
import { cn } from '@/lib/utils';
import { Emoji } from '../Emoji';
import { FreshChip } from '../FreshChip';
import { KitchenSheet } from '../KitchenSheet';
import { Pressable } from '../Pressable';
import { spring } from '../motion';
import { dayInDays, shortDate, unitText, type LotFreshness } from './stockLook';

/** Raccourcis de date : plus rapides que le calendrier pour le cas courant. */
const QUICK_DAYS: ReadonlyArray<readonly [number, string]> = [[1, 'Demain'], [3, 'Dans 3 j'], [7, '1 semaine'], [30, '1 mois']];

const DATE_LABEL: Record<NonNullable<InventoryItem['date_kind']>, string> = {
  use_by: 'À consommer jusqu’au',
  best_before: 'De préférence avant',
  unknown: 'Date',
};

export interface LotSheetProps {
  open: boolean;
  /** Le lot montré ; il reste affiché pendant la fermeture, même s'il vient de disparaître du stock. */
  lot: InventoryItem | null;
  /** Le dernier geste envoyé n'a pas de résultat connu : il faut le renvoyer avant d'en faire un autre. */
  failed?: boolean;
  onRetry?: () => void;
  name: string;
  quantity: number;
  unit: string;
  freshness: LotFreshness;
  /** Le repère de conservation en clair, pour un lot sans date écrite. */
  hintText?: string;
  openedText?: string;
  locationLabel: string;
  emoji: string;
  photoUrl?: string;
  steps: StockStep[];
  now: Date;
  disabled?: boolean;
  onClose: () => void;
  onStep: (step: StockStep) => void;
  onFinish: () => void;
  onSetDate: (day: string) => void;
  onMove: () => void;
  onOpened: () => void;
  onShopping: () => void;
  onDiscard: () => void;
  onCorrect: () => void;
  onRemove: () => void;
}

/**
 * La fiche d'un lot dans le nouveau « Mon stock » : ce qui reste, la date, l'emplacement et
 * l'ouverture se modifient sur place ; les actions rares attendent en bas, sans bouton en double.
 */
export function LotSheet(props: LotSheetProps) {
  const { lot, name, quantity, unit, freshness, locationLabel, emoji, photoUrl, steps, disabled, onClose } = props;
  return (
    <KitchenSheet open={props.open} onOpenChange={open => { if (!open) onClose(); }} title={name} description={`Fiche de ${name}`}>
      {lot && (
        <div className="overflow-y-auto px-5 pb-8 pt-5">
          <div className="flex items-center gap-4">
            <span className="grid size-[84px] shrink-0 place-items-center overflow-hidden rounded-[26px] bg-canvas">
              {photoUrl ? <img src={photoUrl} alt="" className="size-full object-cover" /> : <Emoji name={emoji} size={60} />}
            </span>
            <div className="min-w-0">
              <h2 className="text-k26 font-extrabold leading-tight tracking-[-0.03em] text-ink">{name}</h2>
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-k15 text-ink-3">
                <span>{locationLabel || 'À ranger'}</span>
                <FreshChip freshness={freshness} />
              </div>
            </div>
          </div>

          <QuantityCard quantity={quantity} unit={unit} steps={steps} disabled={disabled || props.failed} onStep={props.onStep} onCorrect={props.onCorrect} />
          {props.failed && props.onRetry && (
            <div role="alert" className="mt-3 flex items-center justify-between gap-3 rounded-[18px] bg-rose px-4 py-2.5 text-k14 font-semibold text-rose-ink">
              La dernière quantité n’a pas été confirmée.
              <button type="button" onClick={props.onRetry} className="min-h-11 shrink-0 rounded-full bg-elevated px-4 text-ink outline-none focus-visible:ring-2 focus-visible:ring-ink">Renvoyer</button>
            </div>
          )}

          <ul className="mt-4 divide-y divide-line overflow-hidden rounded-[22px] border border-line">
            <DateRow {...props} />
            <InfoRow label="Rangé dans" value={locationLabel || 'À ranger'} onClick={props.onMove} disabled={disabled} />
            <InfoRow label="Ouverture" value={props.openedText ?? 'Pas encore ouvert'} onClick={props.onOpened} disabled={disabled} />
          </ul>

          {quantity > 0 ? (
            <div className="mt-6 grid grid-cols-2 gap-3">
              <Pressable
                disabled={disabled || props.failed || !steps.some(step => step === 'minus' || step === 'half')}
                onClick={() => props.onStep(steps.includes('minus') ? 'minus' : 'half')}
                className="h-14 rounded-full bg-ink text-k16 font-semibold text-page disabled:opacity-40"
              >
                J’en ai utilisé
              </Pressable>
              <Pressable disabled={disabled} onClick={props.onFinish} className="h-14 rounded-full bg-rose text-k16 font-semibold text-rose-ink">
                C’est fini
              </Pressable>
            </div>
          ) : (
            <Pressable disabled={disabled} onClick={props.onShopping} className="mt-6 h-14 w-full rounded-full bg-ink text-k16 font-semibold text-page">
              Ajouter aux courses
            </Pressable>
          )}

          <ul className="mt-5 divide-y divide-line">
            {quantity > 0 && <MoreRow onClick={props.onShopping} disabled={disabled}>Ajouter aux courses</MoreRow>}
            {quantity > 0 && <MoreRow onClick={props.onDiscard} disabled={disabled}>Jeter et déclarer une perte</MoreRow>}
            <MoreRow onClick={props.onCorrect} disabled={disabled}>Corriger le lot</MoreRow>
            <MoreRow onClick={props.onRemove} disabled={disabled} danger>Supprimer le lot</MoreRow>
          </ul>
        </div>
      )}
    </KitchenSheet>
  );
}

function QuantityCard({ quantity, unit, steps, disabled, onStep, onCorrect }:
  { quantity: number; unit: string; steps: StockStep[]; disabled?: boolean; onStep: (step: StockStep) => void; onCorrect: () => void }) {
  const pieces = steps.includes('minus');
  const side = 'grid size-14 place-items-center rounded-[20px] bg-elevated shadow-card disabled:opacity-40';
  return (
    <div className="mt-6 flex items-center justify-between rounded-[26px] bg-canvas p-2">
      {pieces
        ? <Pressable aria-label="Une de moins" disabled={disabled || quantity <= 0} onClick={() => onStep('minus')} className={side}><Minus className="size-5" strokeWidth={2.6} /></Pressable>
        : <Pressable aria-label="Garder la moitié" disabled={disabled || !steps.includes('half') || quantity <= 0} onClick={() => onStep('half')} className={cn(side, 'text-k20 font-bold')}>½</Pressable>}
      <div className="flex items-baseline gap-1.5">
        <span aria-hidden="true" className="flex items-baseline gap-1.5">
          <AnimateNumber locales={APP_LOCALE} className="text-k40 font-extrabold tracking-[-0.04em] tabular-nums text-ink">{quantity}</AnimateNumber>
          <span className="text-k17 font-semibold text-ink-3">{unitText(quantity, unit)}</span>
        </span>
        {/* La quantité dite une fois, à chaque changement ; les rouleaux de chiffres restent muets. */}
        <span className="sr-only" aria-live="polite">Reste {formatNumber(quantity)} {unitText(quantity, unit)}</span>
      </div>
      {pieces
        ? <Pressable aria-label="Une de plus" disabled={disabled} onClick={() => onStep('plus')} className={side}><Plus className="size-5" strokeWidth={2.6} /></Pressable>
        : <Pressable aria-label="Corriger la quantité" disabled={disabled} onClick={onCorrect} className={side}><Pencil className="size-5" strokeWidth={2.4} /></Pressable>}
    </div>
  );
}

function InfoRow({ label, value, onClick, disabled }: { label: string; value: string; onClick: () => void; disabled?: boolean }) {
  return (
    <li>
      <button type="button" disabled={disabled} onClick={onClick} className="flex min-h-[52px] w-full items-center justify-between gap-3 px-4 py-3 text-left text-k15 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ink">
        <span className="text-ink-3">{label}</span>
        <span className="flex items-center gap-1 font-semibold text-ink">{value}<ChevronRight className="size-4 text-ink-3" aria-hidden="true" /></span>
      </button>
    </li>
  );
}

/** La date se règle sur place : raccourcis en un geste, puis le sélecteur de date de l'iPhone. */
function DateRow({ lot, hintText, now, disabled, onSetDate }: LotSheetProps) {
  const [open, setOpen] = useState(false);
  const written = lot?.expiry_date ? calendarDate(lot.expiry_date) : null;
  const [draft, setDraft] = useState(written ?? '');
  useEffect(() => { setDraft(written ?? ''); }, [written]);
  if (!lot) return null;
  const label = written ? DATE_LABEL[lot.date_kind ?? 'unknown'] : 'Date';
  const shown = written ? shortDate(written) : hintText ? 'Estimée' : 'Ajouter';
  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => setOpen(value => !value)}
        className="flex min-h-[52px] w-full items-center justify-between gap-3 px-4 py-3 text-left text-k15 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ink"
      >
        <span className="text-ink-3">{label}</span>
        <span className={cn('flex items-center gap-1.5 rounded-full px-3 py-1.5 font-semibold transition-colors', open ? 'bg-ink text-page' : 'bg-canvas text-ink')}>
          <CalendarDays className="size-4 opacity-70" strokeWidth={2.4} aria-hidden="true" />
          {shown}
        </span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={spring} className="overflow-hidden">
            <div className="px-4 pb-4">
              {!written && hintText && <p className="pb-2.5 text-k13 font-medium text-ink-3">{hintText}</p>}
              <div className="k-no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-3" role="group" aria-label="Raccourcis de date">
                {QUICK_DAYS.map(([days, text]) => {
                  const day = dayInDays(now, days);
                  return (
                    <Pressable key={days} scale={0.94} aria-pressed={written === day} disabled={disabled} onClick={() => onSetDate(day)}
                      className={cn('h-11 shrink-0 rounded-full px-4 text-k14 font-semibold transition-colors', written === day ? 'bg-ink text-page' : 'bg-canvas text-ink-2')}>
                      {text}
                    </Pressable>
                  );
                })}
              </div>
              <label className="flex items-center justify-between gap-3 text-k15 text-ink-3">
                Autre date
                <input
                  type="date"
                  value={draft}
                  disabled={disabled}
                  // La molette de l'iPhone change la valeur à chaque cran : la date n'est écrite qu'une fois choisie.
                  onChange={event => setDraft(event.target.value)}
                  onBlur={() => { if (calendarDate(draft) && draft !== written) onSetDate(draft); }}
                  className="h-11 rounded-[14px] bg-canvas px-3 text-k16 font-semibold text-ink outline-none focus-visible:ring-2 focus-visible:ring-ink"
                />
              </label>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
}

function MoreRow({ children, onClick, disabled, danger }: { children: ReactNode; onClick: () => void; disabled?: boolean; danger?: boolean }) {
  return (
    <li>
      <button type="button" disabled={disabled} onClick={onClick}
        className={cn('flex min-h-12 w-full items-center justify-between py-3 text-left text-k16 font-medium outline-none focus-visible:ring-2 focus-visible:ring-ink disabled:opacity-40', danger ? 'text-rose-ink' : 'text-ink')}>
        {children}
        <ChevronRight className="size-4 text-ink-3" aria-hidden="true" />
      </button>
    </li>
  );
}
