// Retrait de l'ancienne interface (2026-12-12) : les réglages du repas de l'accueil n'étaient vérifiés qu'à travers
// l'ancien accueil (kitchen-today.v10) ; le nouveau simule le crochet. On le teste seul.
import { act, renderHook } from '@testing-library/react';
import { defaultMealContext, type MealContext } from '@/lib/mealContext';
import { useDayMealContext } from '../useDayMealContext';

const OWNER = '00000000-0000-4000-8000-000000000001';
const NOON = new Date('2026-12-09T12:00:00+01:00');
const LUNCH: MealContext = { ...defaultMealContext, occasion: 'lunch', minutes: '20', servings: '2', craving: 'warm' };

beforeEach(() => localStorage.clear());
afterEach(() => jest.restoreAllMocks());

test('rien de gardé : le repas par défaut', () => {
  const { result } = renderHook(() => useDayMealContext(OWNER, NOON));
  expect(result.current[0]).toEqual(defaultMealContext);
});

test('un choix est gardé pour le compte et le jour de Paris, et revient au retour sur la page', () => {
  const first = renderHook(() => useDayMealContext(OWNER, NOON));
  act(() => first.result.current[1](LUNCH));
  expect(first.result.current[0]).toEqual(LUNCH);
  first.unmount();
  const again = renderHook(() => useDayMealContext(OWNER, NOON));
  expect(again.result.current[0]).toEqual(LUNCH);
  // Un autre compte ne le voit pas.
  const other = renderHook(() => useDayMealContext('00000000-0000-4000-8000-000000000002', NOON));
  expect(other.result.current[0]).toEqual(defaultMealContext);
});

test('à minuit, le choix de la veille laisse la place au repas par défaut', () => {
  const view = renderHook(({ now }) => useDayMealContext(OWNER, now), { initialProps: { now: NOON } });
  act(() => view.result.current[1](LUNCH));
  view.rerender({ now: new Date('2026-12-10T00:05:00+01:00') });
  expect(view.result.current[0]).toEqual(defaultMealContext);
});

test('une valeur gardée illisible donne le repas par défaut ; le choix suivant la remplace', () => {
  localStorage.setItem(`v10-routine:${OWNER}:meal-context`, JSON.stringify({ day: '2026-12-09', value: { occasion: 'brunch' } }));
  const { result } = renderHook(() => useDayMealContext(OWNER, NOON));
  expect(result.current[0]).toEqual(defaultMealContext);
  act(() => result.current[1](LUNCH));
  expect(result.current[0]).toEqual(LUNCH);
});

test('un appareil qui refuse de garder le choix l’applique quand même jusqu’au départ de la page', () => {
  jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('QuotaExceededError'); });
  const view = renderHook(({ now }) => useDayMealContext(OWNER, now), { initialProps: { now: NOON } });
  act(() => view.result.current[1](LUNCH));
  expect(view.result.current[0]).toEqual(LUNCH);
  // Le lendemain, ce choix non gardé ne vaut plus.
  view.rerender({ now: new Date('2026-12-10T08:00:00+01:00') });
  expect(view.result.current[0]).toEqual(defaultMealContext);
});
