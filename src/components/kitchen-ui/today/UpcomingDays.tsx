import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { calendarWeekStart } from '@smart/shared';
import { useRecipeDetails } from '@/hooks/useRecipeDetails';
import type { MenuEntryView, MenuMealType, WeeklyMenuView } from '@/hooks/useWeeklyMenu';
import { menuDayPath, upcomingMenuDays, type MenuDay } from '@/lib/menuWeek';
import { recipeDetailPath } from '@/lib/recipeLinks';
import { cn } from '@/lib/utils';
import { DishPhoto } from '../DishPhoto';
import { Emoji } from '../Emoji';
import { SectionHeader } from '../SectionHeader';
import { minutesLabel } from './todayLook';

export interface MenuRead { data?: WeeklyMenuView; isLoading: boolean; isError: boolean }

export interface UpcomingDaysProps {
  owner: string;
  now: Date;
  mealType: MenuMealType;
  menu: MenuRead;
  /** La semaine suivante, quand les jours l'atteignent. */
  nextMenu?: MenuRead;
}

const UNREAD: MenuRead = { isLoading: true, isError: false };
const card = 'relative flex h-[220px] w-[156px] shrink-0 snap-start overflow-hidden rounded-[28px] outline-none transition-transform duration-150 active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ink motion-reduce:transition-none';

/**
 * « Les prochains jours » (prototype validé) : demain d'abord, un repas par carte. Un jour prévu ouvre sa
 * recette, un jour vide ou illisible ouvre ce jour des menus. Une semaine non lue n'est jamais montrée
 * vide : l'alerte de l'accueil dit l'échec des menus.
 */
export function UpcomingDays({ owner, now, mealType, menu, nextMenu }: UpcomingDaysProps) {
  const days = upcomingMenuDays(now), thisWeek = calendarWeekStart(now);
  const readOf = (week: string) => (week === thisWeek ? menu : nextMenu ?? UNREAD);
  return (
    <section aria-labelledby="today-days" className="mt-9">
      <SectionHeader id="today-days" title="Les prochains jours" action={{ label: 'Menus', to: '/kitchen/meal-planning' }} />
      <ul className="k-no-scrollbar flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-2">
        {days.map(day => {
          const read = readOf(day.week);
          if (!read.data && read.isLoading) {
            return <li key={day.date} className="h-[220px] w-[156px] shrink-0 animate-pulse rounded-[28px] bg-canvas motion-reduce:animate-none" aria-hidden="true" />;
          }
          const entry = read.data?.entries.find(item => item.day_of_week === day.dayOfWeek && item.meal_type === mealType);
          return <li key={day.date} className="shrink-0">{entry ? <PlannedDay owner={owner} day={day} entry={entry} /> : <OpenDay day={day} unread={!read.data} />}</li>;
        })}
        <li aria-hidden="true" className="w-1 shrink-0" />
      </ul>
    </section>
  );
}

function PlannedDay({ owner, day, entry }: { owner: string; day: MenuDay; entry: MenuEntryView }) {
  const reference = !entry.leftover_of ? entry.recipe_reference ?? (entry.recipe_id ? { id: entry.recipe_id, source: 'auto' as const } : null) : null;
  const details = useRecipeDetails(owner, reference ?? undefined);
  const name = entry.recipe_name.trim() || 'Repas sans nom';
  const href = reference ? recipeDetailPath(reference, entry.servings, entry.recipe_reference ? entry.id : null) : menuDayPath(day);
  const minutes = minutesLabel(entry.prep_time + entry.cook_time);
  return (
    <Link to={href} aria-label={`${day.label}, ${name}`} className={cn(card, 'isolate shadow-card')}>
      <DishPhoto imageUrl={details.data?.recipe.image_url} fallbackSize={56} className="-z-10" />
      <span className="absolute inset-0 -z-10 bg-gradient-to-t from-black/80 via-black/5 to-black/25" aria-hidden="true" />
      <span className="absolute left-3 top-3 text-k14 font-bold text-white [text-shadow:0_1px_4px_rgba(0,0,0,.35)]">{day.label}</span>
      <span className="absolute inset-x-3 bottom-3">
        <span className="line-clamp-3 text-k15 font-bold leading-[1.15] text-white">{name}</span>
        {(minutes || entry.leftover_of) && (
          <span className="mt-2 inline-flex h-6 items-center rounded-full bg-elevated/90 px-2 text-k12 font-semibold text-ink">
            {entry.leftover_of ? 'Reste' : minutes}
          </span>
        )}
      </span>
    </Link>
  );
}

function OpenDay({ day, unread }: { day: MenuDay; unread: boolean }) {
  return (
    <Link to={menuDayPath(day)} aria-label={`${day.label}, ${unread ? 'indisponible pour le moment' : 'rien de prévu, choisir un repas'}`}
      className={cn(card, 'flex-col items-center justify-center gap-3 border-2 border-dashed border-ink/15 px-3 text-center')}>
      <Emoji name="plate" size={48} />
      <span>
        <span className="block text-k15 font-semibold text-ink">{day.label}</span>
        <span className="mt-0.5 block text-k13 text-ink-3">{unread ? 'Indisponible' : 'Rien de prévu'}</span>
      </span>
      {!unread && (
        <span className="flex h-9 items-center gap-1 rounded-full bg-ink px-3.5 text-k14 font-semibold text-page" aria-hidden="true">
          <Plus className="size-4" strokeWidth={3} /> Choisir
        </span>
      )}
    </Link>
  );
}
