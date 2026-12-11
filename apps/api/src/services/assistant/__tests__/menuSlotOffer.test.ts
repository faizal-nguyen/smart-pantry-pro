import { asksForMenu, librarySlotOffer, namesDish, requestedLibraryDish, slotAhead, slotFree, type SlotOfferInput } from '../menuSlotOffer';
import type { UpcomingMeal } from '../upcomingMenu';

const TODAY = '2026-12-08'; // a Tuesday
const RAMEN_ID = '22222222-0000-4000-8000-000000000005';
const SHOYU_ID = '22222222-0000-4000-8000-000000000006';
const RAMEN = { id: RAMEN_ID, reference: { id: RAMEN_ID, source: 'recipes' }, name: 'Chicken Katsu Ramen', requested_dish: true };
const DISH = { recipe_id: RAMEN_ID, name: 'Chicken Katsu Ramen' };
const THURSDAY_DINNER = { date: '2026-12-10', meal_type: 'dinner' as const };
const lookup = (result: Record<string, unknown>) => [{ tool: 'suggest_recipes_for_context', result }];
const meal = (date: string, meal_type: string, recipe_name: string): UpcomingMeal => ({ entry_id: 'e', date, meal_type, recipe_name, servings: 2 });
const base: SlotOfferInput = { transcript: 'Pour jeudi soir, j’ai envie de ramen', executed: lookup({ recent_suggestions: [RAMEN] }),
  upcoming: [], today: TODAY, now: new Date('2026-12-08T10:00:00Z'), servings: null };

describe('the library dish asked for', () => {
  test('is the one recipe the lookup marked, from the user’s own recipes', () => {
    expect(requestedLibraryDish(lookup({ almost_cookable: [RAMEN], recent_suggestions: [RAMEN] }))).toEqual(DISH);
  });

  test('two marked recipes, a saved catalogue recipe or no mark give none', () => {
    const shoyu = { ...RAMEN, id: SHOYU_ID, reference: { id: SHOYU_ID, source: 'recipes' }, name: 'Shoyu Ramen' };
    expect(requestedLibraryDish(lookup({ recent_suggestions: [RAMEN, shoyu] }))).toBeNull();
    expect(requestedLibraryDish(lookup({ recent_suggestions: [{ ...RAMEN, reference: { id: RAMEN_ID, source: 'user_recipes' } }] }))).toBeNull();
    expect(requestedLibraryDish(lookup({ recent_suggestions: [{ ...RAMEN, requested_dish: undefined }] }))).toBeNull();
    expect(requestedLibraryDish([])).toBeNull();
  });
});

describe('the slot', () => {
  test('today’s meal is ahead until 14 h for lunch and 21 h for dinner, in Paris, summer time included', () => {
    expect(slotAhead({ date: TODAY, meal_type: 'lunch' }, TODAY, new Date('2026-12-08T12:59:00Z'))).toBe(true);
    expect(slotAhead({ date: TODAY, meal_type: 'lunch' }, TODAY, new Date('2026-12-08T13:00:00Z'))).toBe(false);
    expect(slotAhead({ date: '2026-07-08', meal_type: 'dinner' }, '2026-07-08', new Date('2026-07-08T18:59:00Z'))).toBe(true);
    expect(slotAhead({ date: '2026-07-08', meal_type: 'dinner' }, '2026-07-08', new Date('2026-07-08T19:00:00Z'))).toBe(false);
    expect(slotAhead(THURSDAY_DINNER, TODAY, new Date('2026-12-08T22:00:00Z'))).toBe(true);
  });

  test('is free when nothing is planned in it and the dish is planned on no other day', () => {
    expect(slotFree(THURSDAY_DINNER, DISH, [meal('2026-12-10', 'lunch', 'Dahl')], TODAY)).toBe(true);
    expect(slotFree(THURSDAY_DINNER, DISH, [meal('2026-12-10', 'dinner', 'Gratin de courgettes')], TODAY)).toBe(false);
    expect(slotFree(THURSDAY_DINNER, DISH, [meal('2026-12-12', 'dinner', 'chicken katsu ramen')], TODAY)).toBe(false);
  });

  test('is not known free when the menu was not read or the day is beyond the days read', () => {
    expect(slotFree(THURSDAY_DINNER, DISH, null, TODAY)).toBe(false);
    expect(slotFree({ date: '2026-12-15', meal_type: 'dinner' }, DISH, [], TODAY)).toBe(false);
  });
});

describe('the offer', () => {
  test('is the menu button of the dish for the slot, with the people asked', () => {
    expect(librarySlotOffer(base)?.proposal.choice).toEqual({ label: 'Mettre au menu jeudi soir', reply: 'Mets Chicken Katsu Ramen au menu jeudi soir',
      action: { tool: 'add_recipe_to_meal_plan', args: { recipe_id: RAMEN_ID, date: '2026-12-10', meal_type: 'dinner' } } });
    expect(librarySlotOffer({ ...base, servings: 6 })?.proposal.choice.action.args).toEqual(expect.objectContaining({ servings: 6 }));
  });

  test('needs a single slot named, ahead and free', () => {
    expect(librarySlotOffer({ ...base, transcript: 'J’ai envie de ramen' })).toBeNull();
    expect(librarySlotOffer({ ...base, transcript: 'Ce soir, j’ai envie de ramen', now: new Date('2026-12-08T20:00:00Z') })).toBeNull();
    expect(librarySlotOffer({ ...base, upcoming: null })).toBeNull();
  });

  test('stays only under a reply that names the dish', () => {
    expect(namesDish('Pour jeudi soir, **Chicken Katsu Ramen** est mon choix.', DISH)).toBe(true);
    expect(namesDish('Pour jeudi soir, un ramen au poulet pané.', DISH)).toBe(false);
  });
});

describe('a question of the chef about the menu', () => {
  const asked = (question: string, options: string[] = []) => ({ tool: 'ask_clarification', result: { question, options } });

  test('asks what the button offers (iPhone 2026-12-11, 14 h 47)', () => {
    expect(asksForMenu(asked('Tu veux que je le mette au menu jeudi soir ?', ['Oui, mets-le au menu', 'Non, je voulais juste une idée']))).toBe(true);
    expect(asksForMenu(asked('Je l’ajoute ?', ['Oui, au MENU de jeudi', 'Non']))).toBe(true);
  });

  test('another question, or another tool, does not', () => {
    expect(asksForMenu(asked('Tu as du bouillon de volaille ?', ['Oui', 'Non']))).toBe(false);
    expect(asksForMenu(asked('Tomate cerise ou tomate ronde ?'))).toBe(false);
    expect(asksForMenu({ tool: 'add_recipe_to_meal_plan', result: { recipe_name: 'Chicken Katsu Ramen', note: 'menu' } })).toBe(false);
    expect(asksForMenu({ tool: 'ask_clarification', result: null })).toBe(false);
  });
});
