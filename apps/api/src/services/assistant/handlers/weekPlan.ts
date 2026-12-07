/**
 * PRP V11-07 E1 — propose_week_plan: the V11-01 week proposal, read for the assistant. One proposal per
 * week the slots fall in; slots already planned or passed are reported, never proposed. Writes nothing.
 */
import { menuSlotKey, type WeekProposal, type WeekProposalRequest, type WeekProposalSlot } from '@smart/shared';
import { WeekPlanService } from '../../menus/WeekPlanService.js';
import { readWeekMenu } from '../../menus/weekMenu.js';
import type { ProposeWeekPlanArgs } from '../schemas/tools.js';
import { parisDay, weekStartOf } from '../weekPlan/weekPlanRequest.js';
import type { ToolExecutionContext, ToolExecutionResult, ToolHandler } from './types.js';

type Slot = ProposeWeekPlanArgs['slots'][number];
/** What the proposal refuses for a whole week: told to the model, the other weeks still proposed. */
const WEEK_REFUSALS = new Set(['MENU_CHANGED', 'INVALID_PROPOSAL', 'PROFILE_UNAVAILABLE', 'MIGRATION_REQUIRED']);

export interface WeekPlanSlotView {
  date: string; meal_type: string; status: WeekProposalSlot['status'];
  recipe?: string; from_library?: true; duration_minutes?: number | null; servings?: number;
  reasons?: string[]; availability?: string; missing?: Array<{ name: string; quantity: number | null; unit: string | null; status: string }>;
  cause?: string;
}
export interface WeekPlanView {
  weeks: Array<{ proposal_id: string; week_start: string; expires_at: string; slots: WeekPlanSlotView[] }>;
  already_planned: Slot[]; passed: Slot[]; unavailable: Array<{ week_start: string; reason: string }>;
}
export interface ProposeWeekPlanOptions {
  service?: (ctx: ToolExecutionContext) => { propose(userId: string, request: WeekProposalRequest): Promise<WeekProposal> };
  plannedSlots?: (ctx: ToolExecutionContext, weekStart: string) => Promise<string[]>;
  today?: () => string;
}

/** The model writes from names, durations and what is missing: no image, no reference, no version. */
function slotView(slot: WeekProposalSlot): WeekPlanSlotView {
  if (slot.status === 'empty') return { date: slot.date, meal_type: slot.meal_type, status: slot.status, cause: slot.cause };
  return { date: slot.date, meal_type: slot.meal_type, status: slot.status, recipe: slot.recipe.name, from_library: true,
    duration_minutes: slot.recipe.duration_minutes, servings: slot.recipe.servings, reasons: slot.reasons, availability: slot.availability,
    missing: slot.missing.map(({ name, quantity, unit, status }) => ({ name, quantity, unit, status })) };
}

export class ProposeWeekPlanHandler implements ToolHandler<ProposeWeekPlanArgs, WeekPlanView> {
  private readonly service: NonNullable<ProposeWeekPlanOptions['service']>;
  private readonly plannedSlots: NonNullable<ProposeWeekPlanOptions['plannedSlots']>;
  private readonly today: () => string;

  constructor(options: ProposeWeekPlanOptions = {}) {
    this.service = options.service ?? (ctx => new WeekPlanService(ctx.userClient, { engine: ctx.recommendationEngine, memoryService: ctx.memoryService }));
    this.plannedSlots = options.plannedSlots ?? (async (ctx, weekStart) => (await readWeekMenu(ctx.userClient, ctx.userId, weekStart)).meals.map(menuSlotKey));
    this.today = options.today ?? (() => parisDay(new Date()));
  }

  async execute(ctx: ToolExecutionContext, args: ProposeWeekPlanArgs): Promise<ToolExecutionResult<WeekPlanView>> {
    const today = this.today();
    const view: WeekPlanView = { weeks: [], already_planned: [], passed: args.slots.filter(slot => slot.date < today), unavailable: [] };
    const byWeek = new Map<string, Slot[]>();
    for (const slot of args.slots.filter(item => item.date >= today)) byWeek.set(weekStartOf(slot.date), [...(byWeek.get(weekStartOf(slot.date)) ?? []), slot]);
    for (const [weekStart, slots] of [...byWeek].sort(([a], [b]) => a.localeCompare(b))) {
      const planned = new Set(await this.plannedSlots(ctx, weekStart));
      view.already_planned.push(...slots.filter(slot => planned.has(menuSlotKey(slot))));
      const free = slots.filter(slot => !planned.has(menuSlotKey(slot)));
      if (!free.length) continue;
      try {
        const proposal = await this.service(ctx).propose(ctx.userId, { week_start: weekStart, slots: free as WeekProposalRequest['slots'], ...(args.servings ? { servings: args.servings } : {}) });
        view.weeks.push({ proposal_id: proposal.proposal_id, week_start: proposal.week_start, expires_at: proposal.expires_at, slots: proposal.slots.map(slotView) });
      } catch (error) {
        const code = String((error as { code?: unknown } | null)?.code ?? '');
        if (!WEEK_REFUSALS.has(code)) throw error;
        view.unavailable.push({ week_start: weekStart, reason: code });
      }
    }
    return { result: view };
  }
}
