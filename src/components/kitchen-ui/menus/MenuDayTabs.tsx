import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { motion } from 'motion/react';
import { cn } from '@/lib/utils';
import { spring } from '../motion';
import { MenuSlot, type SlotContext } from './MenuSlot';
import { MENU_MEALS, dayTitleId, meals, type MenuWeekDay } from './menusLook';

interface MenuDayTabsProps extends SlotContext {
  days: MenuWeekDay[];
  /** Aujourd'hui (AAAA-MM-JJ), à Paris. */
  today: string | null;
  /** Le jour touché sur l'accueil (`?day=`) : ouvert, et le focus sur son titre. */
  openDay: string | null;
}

const PANEL_ID = 'menu-day-panel';
const MAX_DOTS = 4;

/**
 * Sur téléphone (prototype validé) : la bande des sept jours, puis les repas du jour choisi. S'ouvre sur
 * le jour demandé, sinon aujourd'hui, sinon le lundi, comme la liste actuelle. Les flèches du clavier
 * passent d'un jour à l'autre.
 */
export function MenuDayTabs({ days, today, openDay, ...slot }: MenuDayTabsProps) {
  const [selected, setSelected] = useState(() => openDay ?? (days.some(day => day.date === today) ? today! : days[0].date));
  const day = days.find(item => item.date === selected) ?? days[0];
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);
  const strip = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  // A day opened from the home (on arrival, or later on the same week): shown, the strip brought into
  // view and focus on the day's title, once that day is the one on screen.
  const focusTitle = useRef(false);
  useEffect(() => {
    if (!openDay) return;
    focusTitle.current = true;
    setSelected(openDay);
  }, [openDay]);
  useEffect(() => {
    if (!focusTitle.current) return;
    focusTitle.current = false;
    strip.current?.scrollIntoView?.({ block: 'start' });
    title.current?.focus({ preventScroll: true });
  }, [selected, openDay]);
  const go = (index: number) => {
    const next = days[(index + days.length) % days.length];
    setSelected(next.date);
    tabs.current[next.index]?.focus();
  };
  const onKey = (event: KeyboardEvent, index: number) => {
    const target = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: days.length - 1 }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    go(target);
  };

  return (
    <>
      <div ref={strip} role="tablist" aria-label="Jours de la semaine" className="mt-5 grid scroll-mt-20 grid-cols-7 px-1.5 min-[375px]:px-4">
        {days.map(item => {
          const count = slot.entries.filter(entry => entry.day_of_week === item.index).length;
          const on = item.date === day.date;
          const past = !!today && item.date < today;
          const isToday = item.date === today;
          return (
            <button key={item.date} ref={element => { tabs.current[item.index] = element; }} type="button" role="tab" id={`menu-day-tab-${item.date}`}
              aria-selected={on} aria-controls={PANEL_ID} tabIndex={on ? 0 : -1} onClick={() => setSelected(item.date)} onKeyDown={event => onKey(event, item.index)}
              aria-label={`${item.label} ${item.long}${isToday ? ', aujourd’hui' : ''}, ${count ? meals(count) : 'rien de prévu'}`}
              className="relative flex h-[76px] min-w-0 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[18px] outline-none focus-visible:ring-2 focus-visible:ring-ink">
              {on && <motion.span layoutId="menu-day" transition={spring} className="absolute inset-0 rounded-[18px] bg-ink" />}
              <span aria-hidden="true" className={cn('relative text-k12 font-semibold', on ? 'text-white/60' : isToday ? 'text-peach-ink' : 'text-ink-3')}>{item.letter}</span>
              <span aria-hidden="true" className={cn('relative text-k19 font-bold tabular-nums', on ? 'text-white' : past ? 'text-ink-3' : 'text-ink')}>{item.number}</span>
              <span aria-hidden="true" className="relative flex h-1.5 items-center gap-[3px]">
                {count ? Array.from({ length: Math.min(count, MAX_DOTS) }, (_, index) => (
                  <span key={index} className={cn('size-1.5 rounded-full', on ? 'bg-white' : past ? 'bg-ink/20' : 'bg-ink')} />
                )) : <span className={cn('size-1.5 rounded-full border-[1.5px] border-dashed', on ? 'border-white/50' : 'border-ink/25')} />}
              </span>
            </button>
          );
        })}
      </div>

      <section id={PANEL_ID} role="tabpanel" aria-labelledby={`menu-day-tab-${day.date}`} className="mt-5 px-4">
        <div className="flex items-center gap-2 px-1 pb-3">
          <h2 id={dayTitleId(day.date)} ref={title} tabIndex={-1} className="scroll-mt-24 rounded-lg text-k22 !font-bold leading-tight !tracking-[-0.02em] text-ink outline-none">
            {day.label} {day.short}
          </h2>
          {day.date === today && <span className="rounded-full bg-peach px-2.5 py-1 text-k12 font-bold text-peach-ink">Aujourd’hui</span>}
        </div>
        <div className="flex flex-col gap-3">
          {MENU_MEALS.map(meal => <MenuSlot key={meal.value} day={day} meal={meal} {...slot} />)}
        </div>
      </section>
    </>
  );
}
