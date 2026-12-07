import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { calendarWeekStart } from '@smart/shared';
import { LoadingSkeleton } from '@/components/ui/skeleton';
import { menuDayPath, upcomingMenuDays } from '@/lib/menuWeek';
import type { MenuMealType } from '@/hooks/useWeeklyMenu';
import type { MenuRead } from '@/components/kitchen/today/TonightBlock';

/** Next week while the home has not read it yet. */
const UNREAD: MenuRead = { isLoading: true, isError: false };

/**
 * The days to come under tonight's meal, on every size (critique of 2026-12-07, P1 « menus sur
 * iPhone »): tomorrow first, each day opening that very day of the menus. `nextMenu`: next week, once
 * the days reach it. A week not read is never shown as empty days; the home says a failure of this
 * week's menus in its single alert (V11-06 E5).
 */
export default function KitchenWeekPreview({ now, mealType, menu, nextMenu }: { now: Date; mealType: MenuMealType; menu: MenuRead; nextMenu?: MenuRead }) {
  const days = upcomingMenuDays(now), thisWeek = calendarWeekStart(now);
  const readOf = (week: string) => (week === thisWeek ? menu : nextMenu ?? UNREAD);
  const reads = [...new Set(days.map(day => day.week))].map(readOf);
  return <aside className="kitchen-week" aria-labelledby="kitchen-week-title">
    <h2 id="kitchen-week-title" className="kitchen-section-title">Les prochains jours</h2>
    {reads.some(read => !read.data && read.isLoading) ? <LoadingSkeleton label="Chargement de tes menus…" className="kitchen-week-status space-y-2" />
      : reads.every(read => !read.data && read.isError) ? <p className="kitchen-week-status">Semaine indisponible pour le moment.</p>
      : <ul className="kitchen-week-days">{days.map(day => {
        const read = readOf(day.week), name = read.data?.entries.find(item => item.day_of_week === day.dayOfWeek && item.meal_type === mealType)?.recipe_name;
        const state = !read.data ? 'unavailable' : name ? 'planned' : 'empty';
        const meal = state === 'unavailable' ? 'Indisponible pour le moment' : name || 'Choisir un repas';
        return <li key={day.date}>
          <Link to={menuDayPath(day)} className="kitchen-week-day" data-state={state} aria-label={`${day.label}, ${meal}`}>
            <span className="kitchen-week-label">{day.label}</span>
            <span className="kitchen-week-meal">{meal}</span>
            <ChevronRight className="kitchen-week-chevron" aria-hidden="true" />
          </Link>
        </li>;
      })}</ul>}
    <Link className="kitchen-week-more" to="/kitchen/meal-planning">Voir mes menus</Link>
  </aside>;
}
