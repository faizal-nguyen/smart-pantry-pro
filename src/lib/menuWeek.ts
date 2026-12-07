import { formatDate, calendarDate, calendarWeekStart } from '@smart/shared';

const DAY_MS = 86_400_000;
/** How many days to come the home shows under tonight's meal. */
export const UPCOMING_MENU_DAYS = 4;

/** A day of the menus: its Paris date, the Monday of its week, its slot (Monday = 0) and its name. */
export interface MenuDay { date: string; week: string; dayOfWeek: number; label: string }

/**
 * The days after today in Paris, « Demain » first, then their weekday (critique of 2026-12-07, P1
 * « menus sur iPhone »). They run on into next week, whose Monday they carry.
 */
export function upcomingMenuDays(now: Date, count = UPCOMING_MENU_DAYS): MenuDay[] {
  const today = Date.parse(`${calendarDate(now)}T12:00:00Z`);
  return Array.from({ length: count }, (_, index) => {
    const day = new Date(today + (index + 1) * DAY_MS), date = day.toISOString().slice(0, 10), weekday = formatDate(date, 'weekday');
    return { date, week: calendarWeekStart(date)!, dayOfWeek: (day.getUTCDay() + 6) % 7, label: index === 0 ? 'Demain' : weekday.charAt(0).toUpperCase() + weekday.slice(1) };
  });
}

/** The menus opened on one day: its week, and the day to open (`?day=`). */
export function menuDayPath(day: Pick<MenuDay, 'date' | 'week'>): string {
  return `/kitchen/meal-planning?week=${day.week}&day=${day.date}`;
}

/** The day to open in the week shown: a day of that week, or nothing. */
export function menuDayFromParam(value: string | null, week: string): string | null {
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) && calendarWeekStart(value) === week ? value : null;
}

/** The Monday of the Paris week holding `now`, as AAAA-MM-JJ. */
export function currentMenuWeek(now: Date): string {
  return calendarWeekStart(now)!;
}

/** D8: the week in an address (`?week=`). Anything but a Monday opens the current week. */
export function menuWeekFromParam(value: string | null, now: Date): string {
  return value && calendarWeekStart(value) === value ? value : currentMenuWeek(now);
}

/** The Monday `weeks` weeks before or after this one. */
export function shiftMenuWeek(week: string, weeks: number): string {
  return new Date(Date.parse(`${week}T12:00:00Z`) + weeks * 7 * DAY_MS).toISOString().slice(0, 10);
}

/** « Semaine du 30 nov. → 6 déc. », or « Semaine du 1 → 7 déc. » within a month. */
export function menuWeekLabel(week: string): string {
  const monday = new Date(`${week}T12:00:00Z`);
  const sunday = new Date(monday.getTime() + 6 * DAY_MS);
  const start = formatDate(monday, monday.getUTCMonth() === sunday.getUTCMonth() ? 'day' : 'dayMonthShort');
  return `Semaine du ${start} → ${formatDate(sunday, 'dayMonthShort')}`;
}
