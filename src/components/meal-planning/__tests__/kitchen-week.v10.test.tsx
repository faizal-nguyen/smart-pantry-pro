import { render,screen,within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import KitchenWeekPreview from '../KitchenWeekPreview';
import type { MenuRead } from '@/components/kitchen/today/TonightBlock';
import type { MenuEntryView } from '@/hooks/useWeeklyMenu';

const entry = (day_of_week: number, recipe_name: string, meal_type: MenuEntryView['meal_type'] = 'dinner'): MenuEntryView =>
  ({ id: `${day_of_week}-${meal_type}`, day_of_week, meal_type, recipe_id: null, recipe_name, servings: 2, prep_time: 0, cook_time: 0, version: 0, cooked_command_id: null, leftover_of: null });
const read = (week: string, entries: MenuEntryView[]): MenuRead => ({ data: { meal_plan_id: 'plan', week_start_date: week, entries }, isLoading: false, isError: false });
const thisWeek = read('2026-11-02', [entry(3, 'Repas de jeudi'), entry(4, 'Mon repas enregistré'), entry(4, 'Midi de vendredi', 'lunch'), entry(6, 'Rôti du dimanche')]);
const renderWeek = (now: string, mealType: 'dinner' | 'lunch' = 'dinner', menu: MenuRead = thisWeek, nextMenu?: MenuRead) =>
  render(<MemoryRouter><KitchenWeekPreview now={new Date(now)} mealType={mealType} menu={menu} nextMenu={nextMenu} /></MemoryRouter>);
/** Each day as VoiceOver reads it: its name, then its meal. */
const rows = () => within(screen.getByRole('list')).getAllByRole('link').map(row => row.getAttribute('aria-label'));

test('the next days start with tomorrow, each planned meal or a genuine empty day, and today is left to the meal above', () => {
  renderWeek('2026-11-04T12:00:00Z'); // Wednesday
  expect(screen.getByRole('heading', { name: 'Les prochains jours' })).toBeInTheDocument();
  expect(rows()).toEqual(['Demain, Repas de jeudi', 'Vendredi, Mon repas enregistré', 'Samedi, Choisir un repas', 'Dimanche, Rôti du dimanche']);
  expect(screen.getByRole('link', { name: 'Voir mes menus' })).toHaveAttribute('href', '/kitchen/meal-planning');
});

test('each day opens that very day in the menus, and an empty day says so', () => {
  renderWeek('2026-11-04T12:00:00Z');
  expect(screen.getByRole('link', { name: 'Demain, Repas de jeudi' })).toHaveAttribute('href', '/kitchen/meal-planning?week=2026-11-02&day=2026-11-05');
  expect(screen.getByRole('link', { name: 'Samedi, Choisir un repas' })).toHaveAttribute('data-state', 'empty');
});

test('the meal shown is the one of the meal type chosen', () => {
  renderWeek('2026-11-04T12:00:00Z', 'lunch');
  expect(screen.getByRole('link', { name: 'Vendredi, Midi de vendredi' })).toBeInTheDocument();
});

test('near the weekend, the days of next week come from its own menus', () => {
  renderWeek('2026-11-07T12:00:00Z', 'dinner', thisWeek, read('2026-11-09', [entry(1, 'Soupe du mardi')])); // Saturday
  expect(rows()).toEqual(['Demain, Rôti du dimanche', 'Lundi, Choisir un repas', 'Mardi, Soupe du mardi', 'Mercredi, Choisir un repas']);
  expect(screen.getByRole('link', { name: 'Lundi, Choisir un repas' })).toHaveAttribute('href', '/kitchen/meal-planning?week=2026-11-09&day=2026-11-09');
});

test('a week that could not be read is never shown as empty days', () => {
  renderWeek('2026-11-07T12:00:00Z', 'dinner', thisWeek, { data: undefined, isError: true, isLoading: false });
  expect(rows()).toEqual(['Demain, Rôti du dimanche', 'Lundi, Indisponible pour le moment', 'Mardi, Indisponible pour le moment', 'Mercredi, Indisponible pour le moment']);
  expect(screen.queryByText('Choisir un repas')).not.toBeInTheDocument();
});

test('when no day can be read, one line says it and the alert belongs to the home', () => {
  renderWeek('2026-11-04T12:00:00Z', 'dinner', { data: undefined, isError: true, isLoading: false });
  expect(screen.getByText('Semaine indisponible pour le moment.')).toBeInTheDocument();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.queryByRole('list')).not.toBeInTheDocument();
});

test('while a week the days need is read, they wait together', () => {
  renderWeek('2026-11-07T12:00:00Z', 'dinner', thisWeek, { data: undefined, isError: false, isLoading: true });
  expect(screen.getByText('Chargement de tes menus…')).toBeInTheDocument();
  expect(screen.queryByRole('list')).not.toBeInTheDocument();
});
