import { useState } from 'react';
import type { MenuEntryView, MenuMealType } from '@/hooks/useWeeklyMenu';
import { DAY_LABELS, MEALS, MEAL_LABELS, moveButtonText, moveOptions, moveStatus, type MenuSlotRef } from '@/lib/menuEdit';
import { KitchenSheet } from '../KitchenSheet';
import { ConfirmButton, RadioPills, SheetHeading, SheetMessages } from './SheetParts';
import { mealName } from './menusLook';

export interface MoveMealSheetProps {
  open: boolean;
  /** Le repas, gardé à l'écran pendant que la feuille se referme. */
  entry: MenuEntryView | null;
  entries: MenuEntryView[];
  busy: boolean;
  error?: string | null;
  onClose: () => void;
  onCloseAutoFocus: (event: Event) => void;
  /** Résout vrai une fois le déplacement confirmé. */
  onConfirm: (slot: MenuSlotRef, occupant: MenuEntryView | null) => Promise<boolean>;
}

const DAYS = DAY_LABELS.map((label, index) => [index, label] as const);
const MEAL_CHOICES = MEALS.map(meal => [meal, MEAL_LABELS[meal]] as const);
const DESCRIPTION = 'Choisis le jour et le repas. Si le créneau est occupé, les deux repas sont échangés.';

/**
 * V11-01 E3b (D5) — « Déplacer », dans une feuille : un jour de la semaine affichée et un repas, au
 * toucher ou au clavier. Un créneau occupé échange les deux repas ; un créneau qui mettrait un reste
 * avant son repas est expliqué. Même logique que le dialogue actuel.
 */
export function MoveMealSheet({ open, entry, busy, onClose, onCloseAutoFocus, ...form }: MoveMealSheetProps) {
  return (
    <KitchenSheet open={open} onOpenChange={next => { if (!next && !busy) onClose(); }} onCloseAutoFocus={onCloseAutoFocus}
      title={entry ? `Déplacer « ${mealName(entry)} »` : 'Déplacer'} description={DESCRIPTION}>
      {entry && <MoveForm key={entry.id} entry={entry} busy={busy} onClose={onClose} {...form} />}
    </KitchenSheet>
  );
}

function MoveForm({ entry, entries, busy, error, onClose, onConfirm }: Omit<MoveMealSheetProps, 'open' | 'onCloseAutoFocus'> & { entry: MenuEntryView }) {
  const [day, setDay] = useState(entry.day_of_week);
  const [mealType, setMealType] = useState<MenuMealType>(entry.meal_type);
  const options = moveOptions(entry, entries);
  const chosen = options.find(option => option.day_of_week === day && option.meal_type === mealType);
  const confirm = async () => {
    if (busy || !chosen || chosen.blocked) return;
    if (await onConfirm({ day_of_week: chosen.day_of_week, meal_type: chosen.meal_type }, chosen.occupant)) onClose();
  };
  return (
    <div className="overflow-y-auto px-5 pb-8 pt-5">
      <SheetHeading title={`Déplacer «\u00a0${mealName(entry)}\u00a0»`} description={DESCRIPTION} />
      <RadioPills legend="Jour" name="move-day" options={DAYS} value={day} onChange={setDay} disabled={busy} />
      <RadioPills legend="Repas" name="move-meal" options={MEAL_CHOICES} value={mealType} onChange={setMealType} disabled={busy} />
      <SheetMessages status={moveStatus(chosen)} error={error} />
      <ConfirmButton onClick={() => void confirm()} disabled={!chosen || !!chosen.blocked} busy={busy}>{moveButtonText(chosen, busy)}</ConfirmButton>
    </div>
  );
}
