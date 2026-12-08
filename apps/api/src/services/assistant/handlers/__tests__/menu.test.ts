import type { MenuShoppingPreview } from '@smart/shared';
import { MoveMealPlanEntryHandler, ReadMenuNeedsHandler, RemoveMealPlanEntryHandler, menuNeedsFromPreview } from '../menu';
import type { ToolExecutionContext } from '../types';

const USER = '11111111-1111-1111-1111-111111111111';
const COMMAND = '33333333-3333-4333-8333-333333333333';
const GRATIN = { id: '88888888-0000-4000-8000-000000000001', version: 4, day_of_week: 3, meal_type: 'dinner', recipe_name: 'Gratin de courgettes' };
const CURRY = { id: '88888888-0000-4000-8000-000000000002', version: 7, day_of_week: 4, meal_type: 'dinner', recipe_name: 'Curry de pois chiches' };

/** A user client answering the two reads: one planned meal, and the week of a target slot. */
function client(week: Array<typeof GRATIN> = []) {
  const calls: Array<[string, string, unknown]> = [];
  return {
    calls,
    from: (table: string) => {
      const chain: Record<string, unknown> = {};
      chain.select = () => chain;
      chain.eq = (column: string, value: unknown) => { calls.push([table, column, value]); return chain; };
      chain.maybeSingle = async () => table === 'meal_plan_entries'
        ? { data: { ...GRATIN, weekly_meal_plans: { user_id: USER, week_start_date: '2026-12-07' } }, error: null }
        : { data: { id: 'w', meal_plan_entries: week }, error: null };
      return chain;
    },
  };
}
const ctxWith = (userClient: unknown, commandId: string | null = COMMAND) =>
  ({ userId: USER, userClient, adminClient: {}, productResolver: {}, ...(commandId ? { commandId } : {}) } as unknown as ToolExecutionContext);
const commands = () => ({ getResult: jest.fn(async () => null), execute: jest.fn(async () => ({ command_id: COMMAND })) });

describe('move_meal_plan_entry (angles morts 2026-12-08: « décale » added a second meal)', () => {
  test('moves the meal against the version read, and can be undone', async () => {
    const service = commands();
    const db = client();

    const { result, reversibleAction } = await new MoveMealPlanEntryHandler(() => service as never)
      .execute(ctxWith(db), { entry_id: GRATIN.id, date: '2026-12-11', meal_type: 'dinner' });

    expect(service.execute).toHaveBeenCalledWith(USER, { command_id: COMMAND, command_type: 'update_menu', payload_version: 1,
      payload: { operations: [{ op: 'move', entry_id: GRATIN.id, expected_version: 4, date: '2026-12-11', meal_type: 'dinner', target_version: null }] } });
    expect(db.calls).toContainEqual(['meal_plan_entries', 'weekly_meal_plans.user_id', USER]);
    expect(result.summary).toEqual(['« Gratin de courgettes » passe au vendredi 11 décembre, dîner.']);
    expect(reversibleAction).toEqual({ tool: '_undo_stock_command', args: { original_command_id: COMMAND } });
  });

  test('a meal already in the target slot is swapped, at its own version', async () => {
    const service = commands();

    const { result } = await new MoveMealPlanEntryHandler(() => service as never)
      .execute(ctxWith(client([CURRY])), { entry_id: GRATIN.id, date: '2026-12-11', meal_type: 'dinner' });

    expect(service.execute).toHaveBeenCalledWith(USER, expect.objectContaining({ payload: { operations: [expect.objectContaining({ target_version: 7 })] } }));
    expect(result.swapped_with).toBe('Curry de pois chiches');
    expect(result.summary[1]).toBe('« Curry de pois chiches » prend sa place, le jeudi 10 décembre, dîner.');
  });

  test('a replayed command returns its first result without running again', async () => {
    const service = { getResult: jest.fn(async () => ({ command_id: COMMAND })), execute: jest.fn() };
    await new MoveMealPlanEntryHandler(() => service as never).execute(ctxWith(client()), { entry_id: GRATIN.id, date: '2026-12-11', meal_type: 'dinner' });
    expect(service.execute).not.toHaveBeenCalled();
  });

  test('without a command identity nothing is written', async () => {
    const service = commands();
    await expect(new MoveMealPlanEntryHandler(() => service as never).execute(ctxWith(client(), null), { entry_id: GRATIN.id, date: '2026-12-11', meal_type: 'dinner' }))
      .rejects.toThrow('Identité de commande manquante.');
    expect(service.execute).not.toHaveBeenCalled();
  });
});

describe('remove_meal_plan_entry', () => {
  test('the confirmation names the meal and its day, then removes it at its version', async () => {
    const service = commands();
    const handler = new RemoveMealPlanEntryHandler(() => service as never);

    expect(await handler.preview(ctxWith(client()), { entry_id: GRATIN.id })).toEqual(['Retirer « Gratin de courgettes » du menu (jeudi 10 décembre, dîner).']);
    const { reversibleAction } = await handler.execute(ctxWith(client()), { entry_id: GRATIN.id });

    expect(service.execute).toHaveBeenCalledWith(USER, expect.objectContaining({ payload: { operations: [{ op: 'remove', entry_id: GRATIN.id, expected_version: 4 }] } }));
    expect(reversibleAction).toEqual({ tool: '_undo_stock_command', args: { original_command_id: COMMAND } });
  });
});

describe('read_menu_needs (angles morts 2026-12-08: « il me manque quoi pour le menu » gave up)', () => {
  const preview = {
    week_start: '2026-12-07', as_of: '2026-12-08T10:00:00Z', menu_version: 'v', context_revision: 'r',
    meals: [{ date: '2026-12-10', meal_type: 'dinner', recipe_name: 'Gratin de courgettes' }],
    lines: [
      { key: 'k1', state: 'to_add', name: 'Courgettes', quantity: 2, unit: null, meals: [{ recipe_name: 'Gratin de courgettes' }, { recipe_name: 'Gratin de courgettes' }] },
      { key: 'k2', state: 'listed', name: 'Crème fraîche', quantity: 20, unit: 'cl', meals: [{ recipe_name: 'Gratin de courgettes' }] },
      { key: 'k3', state: 'purchased_pending', name: 'Gruyère', quantity: 100, unit: 'g', meals: [{ recipe_name: 'Gratin de courgettes' }] },
      { key: 'k4', state: 'verify', name: 'Lait', quantity: 25, unit: 'cl', meals: [{ recipe_name: 'Gratin de courgettes' }] },
      { key: 'k5', state: 'excess', name: 'Sel', quantity: null, unit: null, meals: [] },
    ],
    uncomputable: [{ recipe_name: 'Soupe du chef', reason: 'sans ingrédients' }],
  } as unknown as MenuShoppingPreview;

  test('keeps what to buy, what is already listed or bought, and what to check', () => {
    expect(menuNeedsFromPreview(preview)).toEqual({
      week_start: '2026-12-07',
      meals: [{ date: '2026-12-10', meal_type: 'dinner', recipe_name: 'Gratin de courgettes' }],
      to_buy: [{ name: 'Courgettes', quantity: 2, unit: null, for: ['Gratin de courgettes'] }],
      already_listed: [{ name: 'Crème fraîche', status: 'sur la liste', for: ['Gratin de courgettes'] }, { name: 'Gruyère', status: 'acheté, pas encore rangé', for: ['Gratin de courgettes'] }],
      to_check: [{ name: 'Lait', reason: 'quantité en stock à vérifier', for: ['Gratin de courgettes'] }],
      uncomputable: [{ recipe_name: 'Soupe du chef', reason: 'sans ingrédients' }],
    });
  });

  test('reads the review of the week that contains the date', async () => {
    const previews = { preview: jest.fn(async () => preview) };
    await new ReadMenuNeedsHandler(() => previews as never).execute(ctxWith({}), { date: '2026-12-10' });
    expect(previews.preview).toHaveBeenCalledWith(USER, '2026-12-07');
  });
});
