/**
 * Angles morts, 8 December 2026: the assistant could add a meal to the menu but neither move nor remove one, and wrote
 * « J'ai décalé » after an add; asked what the planned meals lacked, it read one recipe and gave up. These tools go
 * through update_menu (one transaction, against the versions read, undone by undo_stock) and through the shopping
 * review of the Courses screen (MenuShoppingService), so the assistant and the app agree.
 */
import { calendarWeekStart, planWeekdayOf, type MenuShoppingLine, type MenuShoppingPreview } from '@smart/shared';
import { StockCommandService } from '../../stock/StockCommandService.js';
import { MenuShoppingService } from '../../menus/MenuShoppingService.js';
import type { MealPlanEntryArgs, MoveMealPlanEntryArgs, ReadMenuNeedsArgs } from '../schemas/tools.js';
import type { ToolExecutionContext, ToolExecutionResult, ToolHandler, ToolHandlerRegistry } from './types.js';

type MenuCommands = Pick<StockCommandService, 'getResult' | 'execute'>;
interface PlannedEntry { id: string; version: number; day_of_week: number; meal_type: string; recipe_name: string | null }
interface EntryRow extends PlannedEntry { weekly_meal_plans: { week_start_date: string } | Array<{ week_start_date: string }> | null }

const MEAL_LABELS: Record<string, string> = { breakfast: 'petit-déjeuner', lunch: 'déjeuner', dinner: 'dîner', snack: 'goûter' };
const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const DAY_MS = 86_400_000;

const dayOfWeek = (date: string) => (new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7;
const dateOf = (weekStart: string, day: number) => new Date(Date.parse(`${weekStart}T12:00:00Z`) + day * DAY_MS).toISOString().slice(0, 10);
/** « jeudi 10 décembre, dîner ». */
export function slotText(date: string, mealType: string): string {
  const [, month, day] = date.split('-').map(Number);
  return `${planWeekdayOf(date)} ${day} ${MONTHS[month - 1]}, ${MEAL_LABELS[mealType] ?? mealType}`;
}
const dishName = (entry: Pick<PlannedEntry, 'recipe_name'>) => entry.recipe_name ?? 'ce repas';

/** The planned meal, with its version and its day, or an error the reply can explain. */
async function plannedEntry(ctx: ToolExecutionContext, entryId: string): Promise<PlannedEntry & { date: string }> {
  const { data, error } = await ctx.userClient.from('meal_plan_entries')
    .select('id, version, day_of_week, meal_type, recipe_name, weekly_meal_plans!inner(user_id, week_start_date)')
    .eq('id', entryId).eq('weekly_meal_plans.user_id', ctx.userId).maybeSingle();
  if (error) throw error;
  const row = data as EntryRow | null;
  const plan = Array.isArray(row?.weekly_meal_plans) ? row?.weekly_meal_plans[0] : row?.weekly_meal_plans;
  if (!row || !plan) throw new Error('MEAL_NOT_FOUND');
  return { id: row.id, version: row.version, day_of_week: row.day_of_week, meal_type: row.meal_type, recipe_name: row.recipe_name,
    date: dateOf(plan.week_start_date, row.day_of_week) };
}

/** The meal in a slot, if any (a move swaps with it). */
async function slotOccupant(ctx: ToolExecutionContext, date: string, mealType: string): Promise<PlannedEntry | null> {
  const { data, error } = await ctx.userClient.from('weekly_meal_plans')
    .select('id, meal_plan_entries(id, version, day_of_week, meal_type, recipe_name)')
    .eq('user_id', ctx.userId).eq('week_start_date', calendarWeekStart(`${date}T12:00:00Z`)!).maybeSingle();
  if (error) throw error;
  const entries = (data as { meal_plan_entries?: PlannedEntry[] | null } | null)?.meal_plan_entries ?? [];
  return entries.find(entry => entry.day_of_week === dayOfWeek(date) && entry.meal_type === mealType) ?? null;
}

export interface MoveMealResult { command_id: string; recipe_name: string; from: string; to: string; swapped_with?: string; summary: string[] }

export class MoveMealPlanEntryHandler implements ToolHandler<MoveMealPlanEntryArgs, MoveMealResult> {
  constructor(private readonly commands: (ctx: ToolExecutionContext) => MenuCommands = ctx => new StockCommandService(ctx.userClient)) {}

  async execute(ctx: ToolExecutionContext, args: MoveMealPlanEntryArgs): Promise<ToolExecutionResult<MoveMealResult>> {
    if (!ctx.commandId) throw new Error('Identité de commande manquante.');
    const entry = await plannedEntry(ctx, args.entry_id);
    const target = await slotOccupant(ctx, args.date, args.meal_type);
    const service = this.commands(ctx);
    const result = await service.getResult(ctx.userId, ctx.commandId) ?? await service.execute(ctx.userId, {
      command_id: ctx.commandId, command_type: 'update_menu', payload_version: 1,
      payload: { operations: [{ op: 'move', entry_id: entry.id, expected_version: entry.version, date: args.date, meal_type: args.meal_type,
        target_version: target && target.id !== entry.id ? target.version : null }] },
    });
    const swapped = target && target.id !== entry.id ? dishName(target) : undefined;
    const to = slotText(args.date, args.meal_type);
    return {
      result: { command_id: result.command_id, recipe_name: dishName(entry), from: slotText(entry.date, entry.meal_type), to,
        ...(swapped ? { swapped_with: swapped } : {}),
        summary: [`« ${dishName(entry)} » passe au ${to}.`, ...(swapped ? [`« ${swapped} » prend sa place, le ${slotText(entry.date, entry.meal_type)}.`] : [])] },
      reversibleAction: { tool: '_undo_stock_command', args: { original_command_id: result.command_id } },
    };
  }
}

export interface RemoveMealResult { command_id: string; recipe_name: string; slot: string; summary: string[] }

export class RemoveMealPlanEntryHandler implements ToolHandler<MealPlanEntryArgs, RemoveMealResult> {
  constructor(private readonly commands: (ctx: ToolExecutionContext) => MenuCommands = ctx => new StockCommandService(ctx.userClient)) {}

  async preview(ctx: ToolExecutionContext, args: MealPlanEntryArgs): Promise<string[]> {
    const entry = await plannedEntry(ctx, args.entry_id);
    return [`Retirer « ${dishName(entry)} » du menu (${slotText(entry.date, entry.meal_type)}).`];
  }

  async execute(ctx: ToolExecutionContext, args: MealPlanEntryArgs): Promise<ToolExecutionResult<RemoveMealResult>> {
    if (!ctx.commandId) throw new Error('Identité de commande manquante.');
    const entry = await plannedEntry(ctx, args.entry_id);
    const service = this.commands(ctx);
    const result = await service.getResult(ctx.userId, ctx.commandId) ?? await service.execute(ctx.userId, {
      command_id: ctx.commandId, command_type: 'update_menu', payload_version: 1,
      payload: { operations: [{ op: 'remove', entry_id: entry.id, expected_version: entry.version }] },
    });
    const slot = slotText(entry.date, entry.meal_type);
    return {
      result: { command_id: result.command_id, recipe_name: dishName(entry), slot, summary: [`« ${dishName(entry)} » est retiré du menu (${slot}).`] },
      reversibleAction: { tool: '_undo_stock_command', args: { original_command_id: result.command_id } },
    };
  }
}

export interface MenuNeedsResult {
  week_start: string;
  meals: Array<{ date: string; meal_type: string; recipe_name: string }>;
  to_buy: Array<{ name: string; quantity: number | null; unit: string | null; for: string[] }>;
  already_listed: Array<{ name: string; status: 'sur la liste' | 'acheté, pas encore rangé'; for: string[] }>;
  to_check: Array<{ name: string; reason: string; for: string[] }>;
  uncomputable: Array<{ recipe_name: string; reason: string }>;
}

const mealsOf = (line: MenuShoppingLine) => [...new Set(line.meals.map(meal => meal.recipe_name))];

/** What the Courses screen shows for the week, kept to what the reply needs. */
export function menuNeedsFromPreview(preview: MenuShoppingPreview): MenuNeedsResult {
  return {
    week_start: preview.week_start,
    meals: preview.meals.map(meal => ({ date: meal.date, meal_type: meal.meal_type, recipe_name: meal.recipe_name })),
    to_buy: preview.lines.filter(line => line.state === 'to_add').map(line => ({ name: line.name, quantity: line.quantity, unit: line.unit, for: mealsOf(line) })),
    already_listed: preview.lines.filter(line => line.state === 'listed' || line.state === 'purchased_pending')
      .map(line => ({ name: line.name, status: line.state === 'listed' ? 'sur la liste' as const : 'acheté, pas encore rangé' as const, for: mealsOf(line) })),
    to_check: preview.lines.filter(line => line.state === 'verify' || line.state === 'manual')
      .map(line => ({ name: line.name, reason: line.state === 'verify' ? 'quantité en stock à vérifier' : 'quantité non calculable', for: mealsOf(line) })),
    uncomputable: preview.uncomputable.map(meal => ({ recipe_name: meal.recipe_name, reason: meal.reason })),
  };
}

export class ReadMenuNeedsHandler implements ToolHandler<ReadMenuNeedsArgs, MenuNeedsResult> {
  constructor(private readonly previews: (ctx: ToolExecutionContext) => Pick<MenuShoppingService, 'preview'> = ctx => new MenuShoppingService(ctx.userClient)) {}

  async execute(ctx: ToolExecutionContext, args: ReadMenuNeedsArgs): Promise<ToolExecutionResult<MenuNeedsResult>> {
    const preview = await this.previews(ctx).preview(ctx.userId, calendarWeekStart(`${args.date}T12:00:00Z`)!);
    return { result: menuNeedsFromPreview(preview) };
  }
}

export function registerMenuHandlers(registry: ToolHandlerRegistry): void {
  registry.register('read_menu_needs', new ReadMenuNeedsHandler());
  registry.register('move_meal_plan_entry', new MoveMealPlanEntryHandler());
  registry.register('remove_meal_plan_entry', new RemoveMealPlanEntryHandler());
}
