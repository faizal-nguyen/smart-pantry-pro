import { ApplyWeekPlanInternalHandler } from '../weekPlan';
import type { ToolExecutionContext } from '../types';

// The handler reads command_id only: a minimal receipt stands for a StockCommandResult.
type Commands = ConstructorParameters<typeof ApplyWeekPlanInternalHandler>[0];
const commands = (value: { getResult: jest.Mock; execute: jest.Mock }) => (() => value) as unknown as Commands;

const ctx = { userId: 'user-1', commandId: '33333333-3333-4333-8333-333333333333', userClient: {}, adminClient: {}, productResolver: {} } as unknown as ToolExecutionContext;
const args = {
  week_start: '2026-12-07', proposal: { profile_version: 2, expires_at: '2026-12-07T10:30:00.000Z' },
  meals: [
    { date: '2026-12-09', meal_type: 'lunch' as const, name: 'Palak paneer', recipe: { id: 'aaaaaaaa-0000-4000-8000-000000000001', source: 'user_recipes' as const }, servings: 2 },
    { date: '2026-12-10', meal_type: 'dinner' as const, name: 'Merlu à la tomate', recipe: { id: 'aaaaaaaa-0000-4000-8000-000000000003', source: 'recipes' as const }, servings: 2 },
  ],
};

describe('ApplyWeekPlanInternalHandler', () => {
  test('shows each meal it will put on the menu', async () => {
    const handler = new ApplyWeekPlanInternalHandler(commands({ getResult: jest.fn(), execute: jest.fn() }));

    await expect(handler.preview(ctx, args)).resolves.toEqual(['Mercredi déjeuner : Palak paneer (2 pers.)', 'Jeudi dîner : Merlu à la tomate (2 pers.)']);
  });

  test('sets the meals in empty slots with one update_menu bound to the proposal, undoable', async () => {
    const execute = jest.fn(async () => ({ command_id: ctx.commandId }));
    const handler = new ApplyWeekPlanInternalHandler(commands({ getResult: jest.fn(async () => null), execute }));

    const result = await handler.execute(ctx, args);

    expect(execute).toHaveBeenCalledWith('user-1', { command_id: ctx.commandId, command_type: 'update_menu', payload_version: 1, payload: {
      operations: [
        { op: 'set', date: '2026-12-09', meal_type: 'lunch', recipe: { id: 'aaaaaaaa-0000-4000-8000-000000000001', source: 'user_recipes' }, servings: 2, expected_version: null },
        { op: 'set', date: '2026-12-10', meal_type: 'dinner', recipe: { id: 'aaaaaaaa-0000-4000-8000-000000000003', source: 'recipes' }, servings: 2, expected_version: null },
      ],
      proposal: { profile_version: 2, expires_at: '2026-12-07T10:30:00.000Z' },
    } });
    expect(result.reversibleAction).toEqual({ tool: '_undo_stock_command', args: { original_command_id: ctx.commandId } });
    expect((result.result as { summary: string[] }).summary).toEqual(['Mercredi déjeuner : Palak paneer (2 pers.)', 'Jeudi dîner : Merlu à la tomate (2 pers.)']);
  });

  test('a retry after a lost answer reads the receipt instead of writing again', async () => {
    const execute = jest.fn();
    const handler = new ApplyWeekPlanInternalHandler(commands({ getResult: jest.fn(async () => ({ command_id: ctx.commandId })), execute }));

    await handler.execute(ctx, args);

    expect(execute).not.toHaveBeenCalled();
  });

  test('refuses arguments it did not prepare', async () => {
    const handler = new ApplyWeekPlanInternalHandler(commands({ getResult: jest.fn(async () => null), execute: jest.fn() }));

    await expect(handler.execute(ctx, { ...args, meals: [] } as never)).rejects.toThrow();
  });
});
