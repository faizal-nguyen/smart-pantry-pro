import { AnimatePresence, motion } from 'motion/react';
import { Plus } from 'lucide-react';
import type { MenuEntryView } from '@/hooks/useWeeklyMenu';
import type { MenuSlot as AddSlot } from '@/hooks/useMenuRecipeSearch';
import type { CardDrag } from '@/components/meal-planning/MenuEntryCard';
import type { SlotDrop } from '@/components/meal-planning/useMenuDrag';
import { cn } from '@/lib/utils';
import { Emoji } from '../Emoji';
import { Pressable } from '../Pressable';
import { spring } from '../motion';
import { MenuMealCard } from './MenuMealCard';
import { lower, slotId, type MENU_MEALS, type MenuMealActions, type MenuWeekDay } from './menusLook';

/** Ce que chaque créneau reçoit de la page. */
export interface SlotContext {
  entries: MenuEntryView[];
  actions: MenuMealActions;
  photoOf: (entry: MenuEntryView) => string | null;
  onAdd: (slot: AddSlot) => void;
}

interface MenuSlotProps extends SlotContext {
  day: MenuWeekDay;
  meal: (typeof MENU_MEALS)[number];
  /** La grille d'ordinateur : cartes serrées, glisser-déposer. */
  compact?: boolean;
  drop?: SlotDrop | null;
  cardDrag?: (entry: MenuEntryView) => CardDrag | undefined;
  /** Un repas est saisi : le contenu du créneau laisse passer le glisser jusqu'au créneau. */
  holding?: boolean;
}

const enter = { initial: { opacity: 0, scale: 0.96 }, animate: { opacity: 1, scale: 1 }, exit: { opacity: 0, scale: 0.96 }, transition: spring } as const;

/**
 * Un repas d'un jour (petit-déjeuner, déjeuner, dîner ou collation) : ses recettes prévues, ou de quoi
 * en choisir une. Plusieurs recettes sur un même créneau restent toutes affichées.
 */
export function MenuSlot({ day, meal, entries, actions, photoOf, onAdd, compact = false, drop = null, cardDrag, holding = false }: MenuSlotProps) {
  const planned = entries.filter(entry => entry.day_of_week === day.index && entry.meal_type === meal.value);
  const add = () => onAdd({ day_of_week: day.index, meal_type: meal.value, day_label: day.label, meal_label: meal.label });
  const kind = drop?.shown?.kind;
  return (
    <div id={slotId(day.index, meal.value)} tabIndex={-1} role="group" aria-label={`${day.label} — ${meal.label}`} {...drop?.props}
      className={cn('relative flex flex-col gap-2 rounded-[24px] outline-none transition-shadow focus-visible:ring-2 focus-visible:ring-ink',
        kind === 'blocked' ? 'ring-2 ring-late/70 ring-offset-2' : kind ? 'ring-2 ring-fresh ring-offset-2' : '')}>
      <AnimatePresence initial={false} mode="popLayout">
        {planned.length ? planned.map(entry => (
          <motion.div key={entry.id} {...enter}>
            <MenuMealCard entry={entry} actions={actions} photoUrl={photoOf(entry)} compact={compact} drag={cardDrag?.(entry)} holding={holding} />
          </motion.div>
        )) : (
          <motion.div key="empty" {...enter} className={holding ? 'pointer-events-none' : undefined}>
            <Pressable scale={0.98} onClick={add} aria-label={`Ajouter une recette — ${day.label} ${lower(meal.label)}`}
              className={cn('flex w-full items-center border-2 border-dashed border-ink/10 text-left hover:border-ink/20',
                compact ? 'min-h-11 gap-2 rounded-[16px] px-3 text-k14 font-semibold text-ink-3' : 'min-h-[72px] gap-3.5 rounded-[24px] px-3 py-2')}>
              {compact ? <><Plus className="size-4 shrink-0" strokeWidth={2.6} aria-hidden="true" />{meal.label}</> : (
                <>
                  <span className="grid size-12 shrink-0 place-items-center rounded-[16px] bg-canvas"><Emoji name={meal.emoji} size={30} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-k15 font-bold text-ink">{meal.label}</span>
                    <span className="block text-k13 text-ink-3">Rien de prévu</span>
                  </span>
                  <span aria-hidden="true" className="flex h-9 shrink-0 items-center gap-1 rounded-full bg-ink/[0.06] px-2.5 text-k14 font-semibold text-ink min-[375px]:px-3.5">
                    <Plus className="size-4" strokeWidth={3} /><span className="hidden min-[375px]:inline">Choisir</span>
                  </span>
                </>
              )}
            </Pressable>
          </motion.div>
        )}
      </AnimatePresence>
      {drop?.hint && <p className={cn('px-2 text-k12 font-semibold', kind === 'blocked' ? 'text-rose-ink' : 'text-mint-ink')}>{drop.hint}</p>}
    </div>
  );
}
