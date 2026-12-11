import { useId, useState } from 'react';
import { useWeeklyMenu, type MenuEntryView } from '@/hooks/useWeeklyMenu';
import { copyConflictText, copySummary, copyTargetWeeks, planWeekCopy, type WeekCopyPlan } from '@/lib/menuCopy';
import { menuWeekLabel, shiftMenuWeek } from '@/lib/menuWeek';
import { KitchenSheet } from '../KitchenSheet';
import { Pressable } from '../Pressable';
import { lower } from './menusLook';
import { ConfirmButton, RadioPills, SheetHeading, SheetMessages } from './SheetParts';

export interface CopyWeekSheetProps {
  open: boolean;
  sourceWeek: string;
  /** Les repas de la semaine affichée, tels que lus. */
  entries: MenuEntryView[];
  busy: boolean;
  error?: string | null;
  onClose: () => void;
  onCloseAutoFocus: (event: Event) => void;
  /** Résout vrai une fois la copie confirmée. */
  onConfirm: (targetWeek: string, plan: WeekCopyPlan) => Promise<boolean>;
}

const TITLE = 'Copier ce menu vers une autre semaine';
const KEEP_CHOICES = [['keep', 'Garder les repas déjà prévus'], ['replace', 'Les remplacer']] as const;

/**
 * V11-01 E3c (D4) — « Copier vers… », dans une feuille : les repas de la semaine affichée vont aux mêmes
 * jours et repas d'une autre semaine, en une commande. Les repas déjà prévus là-bas sont listés et gardés
 * sauf s'ils sont remplacés ; les restes ne sont pas copiés. Même logique que le dialogue actuel.
 */
export function CopyWeekSheet({ open, sourceWeek, busy, onClose, onCloseAutoFocus, ...form }: CopyWeekSheetProps) {
  const description = `Les repas de la ${lower(menuWeekLabel(sourceWeek))} vont aux mêmes jours et repas. Rien n’est acheté ni cuisiné.`;
  return (
    <KitchenSheet open={open} onOpenChange={next => { if (!next && !busy) onClose(); }} onCloseAutoFocus={onCloseAutoFocus} title={TITLE} description={description}>
      {/* La feuille fermée démonte son contenu : la semaine cible n'est lue que feuille ouverte, comme avant. */}
      <CopyForm key={sourceWeek} sourceWeek={sourceWeek} description={description} busy={busy} onClose={onClose} {...form} />
    </KitchenSheet>
  );
}

function CopyForm({ sourceWeek, description, entries, busy, error, onClose, onConfirm }:
  Omit<CopyWeekSheetProps, 'open' | 'onCloseAutoFocus'> & { description: string }) {
  const nextWeek = shiftMenuWeek(sourceWeek, 1);
  const [targetWeek, setTargetWeek] = useState(nextWeek);
  const [replace, setReplace] = useState(false);
  const target = useWeeklyMenu(targetWeek);
  const weekId = useId();
  // A failed reread keeps an older reading in memory: the copy waits for a good one.
  const plan = target.data && !target.isLoading && !target.isError ? planWeekCopy(entries, target.data.entries, targetWeek, replace) : null;
  const confirm = async () => {
    if (busy || !plan?.copied) return;
    if (await onConfirm(targetWeek, plan)) onClose();
  };
  return (
    <div className="overflow-y-auto px-5 pb-8 pt-5">
      <SheetHeading title={TITLE} description={description} />
      <label htmlFor={weekId} className="mt-5 block text-k15 font-bold text-ink">Vers</label>
      <select id={weekId} value={targetWeek} disabled={busy} onChange={event => { setTargetWeek(event.target.value); setReplace(false); }}
        className="mt-2 h-12 w-full truncate rounded-[14px] bg-canvas pl-3.5 pr-10 text-k16 text-ink outline-none focus-visible:ring-2 focus-visible:ring-ink disabled:opacity-50">
        {copyTargetWeeks(sourceWeek).map(week => (
          <option key={week} value={week}>{menuWeekLabel(week)}{week === nextWeek ? ' (semaine suivante)' : ''}</option>
        ))}
      </select>

      {target.isError ? (
        <div role="alert" className="mt-5 flex flex-wrap items-center gap-3 rounded-[18px] bg-rose px-4 py-3 text-k14 font-semibold text-rose-ink">
          Cette semaine n’a pas pu être lue.
          <Pressable onClick={() => void target.refetch()} className="min-h-11 rounded-full bg-elevated px-4 text-k14 font-semibold text-ink">Réessayer</Pressable>
        </div>
      ) : plan && plan.conflicts.length > 0 && (
        <>
          <p className="mt-5 text-k15 font-bold text-ink">Déjà prévu cette semaine-là</p>
          <ul aria-label="Déjà prévu cette semaine-là" className="mt-2 space-y-1.5 rounded-[18px] bg-canvas px-4 py-3 text-k14 text-ink-2">
            {plan.conflicts.map(conflict => <li key={conflict.target.id}>{copyConflictText(conflict)}</li>)}
          </ul>
          <RadioPills legend="Repas déjà prévus" name="copy-conflicts" options={KEEP_CHOICES} value={replace ? 'replace' : 'keep'}
            onChange={choice => setReplace(choice === 'replace')} disabled={busy} />
          {replace && <p className="mt-3 text-k14 text-ink-3">Un repas remplacé emporte ses restes, même dans une autre semaine. Un repas déjà cuisiné est toujours gardé.</p>}
        </>
      )}
      <SheetMessages status={target.isError ? '' : plan ? copySummary(plan) : 'Lecture de la semaine…'} error={error} />
      <ConfirmButton onClick={() => void confirm()} disabled={!plan?.copied} busy={busy}>
        {busy ? 'Copie en cours…' : plan ? `Copier ${plan.copied} repas` : 'Copier'}
      </ConfirmButton>
    </div>
  );
}
