import type { WeekProposal, WeekProposalRequest } from '@smart/shared';
import { ProposeWeekPlanHandler } from '../weekPlan';
import type { ToolExecutionContext } from '../types';

const ctx = { userId: 'user-1', userClient: {}, adminClient: {}, productResolver: {} } as unknown as ToolExecutionContext;

function proposalFor(request: WeekProposalRequest): WeekProposal {
  return {
    proposal_id: 'a'.repeat(32), week_start: request.week_start, calculated_at: '2026-12-07T10:00:00.000Z', expires_at: '2026-12-07T10:30:00.000Z',
    menu_version: 'b'.repeat(32), context_revision: 3, profile_version: 2,
    slots: request.slots.map((slot, index) => index === 0
      ? { status: 'proposed' as const, ...slot, recipe: { reference: { id: 'r1', source: 'user_recipes' as const }, name: 'Palak paneer', image_url: 'https://x/y.jpg', duration_minutes: 35, servings: 2 },
        reasons: ['Utilise le paneer'], availability: 'to_buy' as const, missing: [{ name: 'Ail', quantity: 2, unit: 'gousse', status: 'to_buy' as const }] }
      : { status: 'empty' as const, ...slot, cause: 'POOL_EXHAUSTED' as const }),
  };
}

describe('ProposeWeekPlanHandler', () => {
  test('proposes each week once, without the slots already planned or passed', async () => {
    const propose = jest.fn(async (_userId: string, request: WeekProposalRequest) => proposalFor(request));
    const handler = new ProposeWeekPlanHandler({
      service: () => ({ propose }), today: () => '2026-12-09',
      plannedSlots: async (_ctx, weekStart) => weekStart === '2026-12-07' ? ['2026-12-10:dinner'] : [],
    });

    const { result } = await handler.execute(ctx, { slots: [
      { date: '2026-12-08', meal_type: 'dinner' }, { date: '2026-12-09', meal_type: 'dinner' }, { date: '2026-12-10', meal_type: 'dinner' },
      { date: '2026-12-14', meal_type: 'lunch' },
    ], servings: 2 });

    expect(propose.mock.calls.map(call => call[1])).toEqual([
      { week_start: '2026-12-07', slots: [{ date: '2026-12-09', meal_type: 'dinner' }], servings: 2 },
      { week_start: '2026-12-14', slots: [{ date: '2026-12-14', meal_type: 'lunch' }], servings: 2 },
    ]);
    expect(result.already_planned).toEqual([{ date: '2026-12-10', meal_type: 'dinner' }]);
    expect(result.passed).toEqual([{ date: '2026-12-08', meal_type: 'dinner' }]);
  });

  test('gives the model what it writes from, not the screen fields', async () => {
    const handler = new ProposeWeekPlanHandler({ service: () => ({ propose: async (_userId, request) => proposalFor(request) }), today: () => '2026-12-07', plannedSlots: async () => [] });

    const { result } = await handler.execute(ctx, { slots: [{ date: '2026-12-09', meal_type: 'lunch' }, { date: '2026-12-09', meal_type: 'dinner' }] });

    expect(result.weeks).toEqual([{ proposal_id: 'a'.repeat(32), week_start: '2026-12-07', expires_at: '2026-12-07T10:30:00.000Z', slots: [
      { date: '2026-12-09', meal_type: 'lunch', status: 'proposed', recipe: 'Palak paneer', from_library: true, duration_minutes: 35, servings: 2,
        reasons: ['Utilise le paneer'], availability: 'to_buy', missing: [{ name: 'Ail', quantity: 2, unit: 'gousse', status: 'to_buy' }] },
      { date: '2026-12-09', meal_type: 'dinner', status: 'empty', cause: 'POOL_EXHAUSTED' },
    ] }]);
  });

  test('a week that cannot be proposed is reported, the others still are', async () => {
    const handler = new ProposeWeekPlanHandler({
      service: () => ({ propose: async (_userId, request) => { if (request.week_start === '2026-12-07') throw Object.assign(new Error('MENU_CHANGED'), { code: 'MENU_CHANGED' }); return proposalFor(request); } }),
      today: () => '2026-12-07', plannedSlots: async () => [],
    });

    const { result } = await handler.execute(ctx, { slots: [{ date: '2026-12-09', meal_type: 'dinner' }, { date: '2026-12-15', meal_type: 'dinner' }] });

    expect(result.weeks.map(week => week.week_start)).toEqual(['2026-12-14']);
    expect(result.unavailable).toEqual([{ week_start: '2026-12-07', reason: 'MENU_CHANGED' }]);
  });
});
