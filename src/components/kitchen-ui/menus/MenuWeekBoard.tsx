import { useEffect, useRef } from 'react';
import { useMenuDrag } from '@/components/meal-planning/useMenuDrag';
import { cn } from '@/lib/utils';
import { MenuSlot, type SlotContext } from './MenuSlot';
import { MENU_MEALS, dayTitleId, type MenuWeekDay } from './menusLook';

interface MenuWeekBoardProps extends SlotContext {
  weekStart: string;
  days: MenuWeekDay[];
  today: string | null;
  openDay: string | null;
}

/** La place que le titre d'un jour demande en bas de la fenêtre pour compter comme visible. */
const DAY_TITLE_ROOM = 120;

/**
 * Sur ordinateur : toute la semaine d'un coup, en grille, chaque jour avec ses quatre repas. Une carte se
 * saisit au pointeur et se dépose sur un autre créneau, qui dit d'abord ce qui se passera (déplacer,
 * échanger, ou pourquoi c'est impossible) ; « Déplacer… » reste dans la feuille du repas.
 */
export function MenuWeekBoard({ weekStart, days, today, openDay, ...slot }: MenuWeekBoardProps) {
  const { held, slotDrop, cardDrag } = useMenuDrag(weekStart, slot.entries, slot.actions);
  const board = useRef<HTMLDivElement>(null);
  // The day opened from the home: no scroll while its title is in view, as on the current grid.
  useEffect(() => {
    if (!openDay) return;
    const day = board.current?.querySelector<HTMLElement>(`[data-day="${openDay}"]`);
    const top = day?.getBoundingClientRect().top ?? -1;
    day?.focus({ preventScroll: top >= 0 && top < window.innerHeight - DAY_TITLE_ROOM });
  }, [openDay]);
  return (
    <div ref={board} role="group" aria-label="Menus de la semaine" data-holding={held ? 'true' : undefined} className="mt-6 grid grid-cols-4 gap-4 px-4">
      {days.map(day => (
        <section key={day.date} data-day={day.date} tabIndex={day.date === openDay ? -1 : undefined} aria-labelledby={dayTitleId(day.date)}
          className={cn('flex flex-col gap-2 rounded-[28px] bg-canvas p-2.5 outline-none focus-visible:ring-2 focus-visible:ring-ink', day.date === today && 'ring-2 ring-ink')}>
          <header className="flex items-center gap-2 px-2 pb-1 pt-1.5">
            <h2 id={dayTitleId(day.date)} className="text-k17 !font-bold !tracking-[-0.01em] text-ink">{day.label}</h2>
            {day.date === today && <span className="rounded-full bg-peach px-2 py-0.5 text-k12 font-bold text-peach-ink">Aujourd’hui</span>}
            <p className="ml-auto text-k13 font-semibold text-ink-3">{day.short}</p>
          </header>
          {MENU_MEALS.map(meal => (
            <MenuSlot key={meal.value} day={day} meal={meal} {...slot} compact drop={slotDrop({ day_of_week: day.index, meal_type: meal.value })} cardDrag={cardDrag} holding={!!held} />
          ))}
        </section>
      ))}
    </div>
  );
}
