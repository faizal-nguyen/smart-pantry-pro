/**
 * PRP V11-07 E1 — propose_week_plan: the V11-01 week proposal, read for the assistant. One proposal per
 * week the slots fall in; slots already planned or passed are reported, never proposed. Writes nothing.
 */
import { menuSlotKey, RecipeReferenceSchema, type WeekProposal, type WeekProposalRequest, type WeekProposalSlot } from '@smart/shared';
import { z } from 'zod';
import { WeekPlanService } from '../../menus/WeekPlanService.js';
import { readWeekMenu } from '../../menus/weekMenu.js';
import { StockCommandService } from '../../stock/StockCommandService.js';
import type { ProposeWeekPlanArgs } from '../schemas/tools.js';
import { mealLine, type WeekPlanApply } from '../weekPlan/weekPlanApply.js';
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
  /** What a confirmation may put on the menu, kept by the server: never shown to the model (weekPlanModelResult). */
  apply: WeekPlanApply[];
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
    const view: WeekPlanView = { weeks: [], already_planned: [], passed: args.slots.filter(slot => slot.date < today), unavailable: [], apply: [] };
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
        view.apply.push({ week_start: proposal.week_start, proposal: { profile_version: proposal.profile_version, expires_at: proposal.expires_at },
          meals: proposal.slots.flatMap(slot => slot.status === 'proposed'
            ? [{ date: slot.date, meal_type: slot.meal_type, name: slot.recipe.name, recipe: slot.recipe.reference, servings: slot.recipe.servings }] : []) });
      } catch (error) {
        const code = String((error as { code?: unknown } | null)?.code ?? '');
        if (!WEEK_REFUSALS.has(code)) throw error;
        view.unavailable.push({ week_start: weekStart, reason: code });
      }
    }
    return { result: view };
  }
}

/** The result as the model may read it: without what a confirmation would write. */
export function weekPlanModelResult(value: unknown): unknown {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
  const { apply: _apply, ...rest } = value as Record<string, unknown>;
  return 'result' in rest ? { ...rest, result: weekPlanModelResult(rest.result) } : rest;
}

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
/** Prepared by the server from its own proposal (VoiceAgentService), stored in the action log, checked again here. */
export const ApplyWeekPlanArgsSchema = z.object({
  week_start: isoDate,
  proposal: z.object({ profile_version: z.number().int().nonnegative(), expires_at: z.string().datetime() }).strict(),
  meals: z.array(z.object({ date: isoDate, meal_type: z.enum(['breakfast', 'lunch', 'dinner', 'snack']), name: z.string().min(1).max(300),
    recipe: RecipeReferenceSchema, servings: z.number().int().min(1).max(100) }).strict()).min(1).max(28),
}).strict();
export type ApplyWeekPlanArgs = z.infer<typeof ApplyWeekPlanArgsSchema>;
type MenuCommands = Pick<StockCommandService, 'getResult' | 'execute'>;

/**
 * _apply_week_plan (internal, never offered to the model): the library meals of a written week plan go
 * into their empty slots with one update_menu, refused once the proposal expired, its profile changed or
 * a slot was taken since. Undone by undo_stock, like any menu command.
 */
export class ApplyWeekPlanInternalHandler implements ToolHandler<ApplyWeekPlanArgs, { command_id: string; summary: string[] }> {
  constructor(private readonly commands: (ctx: ToolExecutionContext) => MenuCommands = ctx => new StockCommandService(ctx.userClient)) {}

  async preview(_ctx: ToolExecutionContext, args: ApplyWeekPlanArgs): Promise<string[]> {
    return ApplyWeekPlanArgsSchema.parse(args).meals.map(meal => mealLine(meal as WeekPlanApply['meals'][number]));
  }

  async execute(ctx: ToolExecutionContext, args: ApplyWeekPlanArgs): Promise<ToolExecutionResult<{ command_id: string; summary: string[] }>> {
    const plan = ApplyWeekPlanArgsSchema.parse(args);
    if (!ctx.commandId) throw new Error('Identité de commande manquante.');
    const service = this.commands(ctx);
    const result = await service.getResult(ctx.userId, ctx.commandId) ?? await service.execute(ctx.userId, {
      command_id: ctx.commandId, command_type: 'update_menu', payload_version: 1,
      payload: { operations: plan.meals.map(meal => ({ op: 'set' as const, date: meal.date, meal_type: meal.meal_type, recipe: meal.recipe,
        servings: meal.servings, expected_version: null })), proposal: plan.proposal },
    });
    return { result: { command_id: result.command_id, summary: plan.meals.map(meal => mealLine(meal as WeekPlanApply['meals'][number])) },
      reversibleAction: { tool: '_undo_stock_command', args: { original_command_id: result.command_id } } };
  }
}
