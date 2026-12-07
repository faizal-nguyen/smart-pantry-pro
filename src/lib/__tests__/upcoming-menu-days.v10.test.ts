import { menuDayPath, upcomingMenuDays } from '../menuWeek';

test('the next four days start with tomorrow, named « Demain », then their weekday', () => {
  expect(upcomingMenuDays(new Date('2026-11-25T10:00:00+01:00'))).toEqual([
    { date: '2026-11-26', week: '2026-11-23', dayOfWeek: 3, label: 'Demain' },
    { date: '2026-11-27', week: '2026-11-23', dayOfWeek: 4, label: 'Vendredi' },
    { date: '2026-11-28', week: '2026-11-23', dayOfWeek: 5, label: 'Samedi' },
    { date: '2026-11-29', week: '2026-11-23', dayOfWeek: 6, label: 'Dimanche' },
  ]);
});

test('near the weekend, the days run on into next week, with its Monday', () => {
  expect(upcomingMenuDays(new Date('2026-11-28T18:00:00+01:00')).map(day => [day.label, day.week, day.dayOfWeek])).toEqual([
    ['Demain', '2026-11-23', 6], ['Lundi', '2026-11-30', 0], ['Mardi', '2026-11-30', 1], ['Mercredi', '2026-11-30', 2],
  ]);
});

test('the days follow Paris, even when UTC is still on the day before', () => {
  // Monday 00:30 in Paris: tomorrow is Tuesday.
  expect(upcomingMenuDays(new Date('2026-11-08T23:30:00Z'))[0]).toEqual({ date: '2026-11-10', week: '2026-11-09', dayOfWeek: 1, label: 'Demain' });
});

test('a day of the menus has its own address: its week, and the day to open', () => {
  expect(menuDayPath({ date: '2026-12-01', week: '2026-11-30' })).toBe('/kitchen/meal-planning?week=2026-11-30&day=2026-12-01');
});
