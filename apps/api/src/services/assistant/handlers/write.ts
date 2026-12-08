import { StockCommandError, StockCommandService } from '../../stock/StockCommandService.js';
import { cookingEquivalences, describeCookPlan, findTopUpLot, planCookFromStock, productNameWithBrand, formatNumber, type StockCommandResult, type StockIngredient } from '@smart/shared';
/**
 * PRP-221 J5b — Write handlers (LOW + MEDIUM tiers).
 *
 * 5 LOW :
 *   - add_inventory_items, add_shopping_items
 *   - mark_shopping_items_bought, unmark_shopping_items_bought
 *   - add_recipe_to_meal_plan
 *
 * 3 MEDIUM :
 *   - consume_inventory_items
 *   - update_inventory_item
 *   - remove_shopping_items
 *
 * Every handler returns a `reversibleAction` (when reversibility makes
 * sense) so the orchestrator can record the inverse on the action_log
 * row. Some inverses use the LLM-exposed catalog tools (e.g. the
 * inverse of mark is unmark); others use internal-only handlers
 * (`_remove_inventory_items`, `_restore_*`) registered separately
 * via internal.ts.
 *
 * Each handler is RLS-bound via the user-scoped Supabase client.
 * Failures throw — the orchestrator catches and marks the action_log
 * row as failed.
 */
import type {
  ToolHandler,
  ToolExecutionContext,
  ToolExecutionResult,
  ReversibleAction,
} from './types.js';
import { ToolHandlerRegistry } from './types.js';
import type {
  AddInventoryItemsArgs,
  AddShoppingItemsArgs,
  MarkShoppingItemsBoughtArgs,
  UnmarkShoppingItemsBoughtArgs,
  AddRecipeToMealPlanArgs,
  ConsumeInventoryItemsArgs,
  CookRecipeArgs,
  UpdateInventoryItemArgs,
  RemoveShoppingItemsArgs,
  SetShoppingItemQuantityArgs,
  ItemArg,
} from '../schemas/tools.js';

// ---- Errors ---------------------------------------------------------

export class WriteHandlerError extends Error {
  constructor(
    readonly code:
      | 'PRODUCT_AMBIGUOUS'
      | 'PRODUCT_RESOLVE_FAILED'
      | 'INVENTORY_NOT_FOUND'
      | 'SHOPPING_NOT_FOUND'
      | 'SHOPPING_TOO_MANY'
      | 'RECIPE_NOT_FOUND'
      | 'INSUFFICIENT_QUANTITY'
      | 'EMPTY_UPDATE'
      | 'WEEKLY_PLAN_FAILED',
    message: string,
    readonly details?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'WriteHandlerError';
  }
}

// ---- helpers --------------------------------------------------------

/**
 * Resolve a batch of agent-emitted item names into product_ids.
 * Returns the resolved items + the rejected ones (ambiguous or
 * unresolvable). Resolved items carry their normalized fields.
 */
async function resolveItems(
  ctx: ToolExecutionContext,
  items: ReadonlyArray<ItemArg>
) {
  const resolved: Array<{
    product_id: string;
    product_name: string;
    quantity: number;
    unit: string | null;
    expiry_date: string | null;
    notes: string | null;
    photo_path: string | null;
  }> = [];
  const ambiguous: Array<{
    name: string;
    candidates: Array<{ product_id: string; product_name: string; score: number }>;
  }> = [];

  const results = await ctx.productResolver.resolveBatch(
    ctx.userId,
    items.map((it) => ({ name: productNameWithBrand(it.name, it.brand), category: it.category, unitType: it.unit, brand: it.brand, barcode: it.barcode }))
  );

  for (let i = 0; i < items.length; i++) {
    const r = results[i];
    const item = items[i];
    if (r.kind === 'ambiguous') {
      ambiguous.push({
        name: item.name,
        candidates: r.candidates.map((c) => ({
          product_id: c.product.id,
          product_name: c.product.name,
          score: c.score,
        })),
      });
      continue;
    }
    resolved.push({
      product_id: r.product.id,
      product_name: r.product.name,
      quantity: item.quantity,
      unit: item.unit ?? r.product.unit_type ?? null,
      expiry_date: item.expiry_date ?? null,
      notes: item.notes ?? null,
      photo_path: item.photo_path ?? null,
    });
  }

  return { resolved, ambiguous };
}

/**
 * The photo kept by its owner becomes the photo of each product added (the
 * latest wins). Best-effort: a photo never blocks or undoes an add.
 */
async function keepProductPhotos(
  ctx: ToolExecutionContext,
  resolved: ReadonlyArray<{ product_id: string; photo_path: string | null }>
): Promise<number> {
  const updatedAt = new Date().toISOString();
  const rows = [...new Map(resolved.flatMap((r) => (r.photo_path
    ? [[r.product_id, { user_id: ctx.userId, product_id: r.product_id, photo_path: r.photo_path, updated_at: updatedAt }] as const]
    : []))).values()];
  if (rows.length === 0) return 0;
  const { error } = await ctx.userClient.from('user_product_photos').upsert(rows, { onConflict: 'user_id,product_id' });
  if (error) console.warn('[stock.photos] keeping the photos failed:', error.message);
  return error ? 0 : rows.length;
}

/**
 * PRP-226 PR4 — drop the per-user recommendation cache after any
 * mutation that could change scoring (inventory delta, recipe planned,
 * future recipe CRUD). Best-effort : a cache miss is a real (but
 * harmless) regression vs a stale-but-wrong hit, so we never let a
 * writer error bubble up and break the user-facing write.
 */
export async function invalidateRecoCache(ctx: ToolExecutionContext): Promise<void> {
  if (!ctx.eventWriter) return;
  try {
    await ctx.eventWriter.invalidateUserCache(ctx.userId);
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('[reco.cache] invalidate failed:', err);
  }
}

// ---- LOW : add_inventory_items --------------------------------------

export interface AddInventoryItemsResult {
  /** Confirmed product-photo links; present when photos were requested. */
  photos_linked?: number;
  added: Array<{
    inventory_id: string;
    product_id: string;
    product_name: string;
    quantity: number;
    /** Set when the quantity joined an existing lot: its new total, in its unit. */
    topped_up?: { total: number; unit: string };
  }>;
  ambiguous: Array<{
    name: string;
    candidates: Array<{ product_id: string; product_name: string; score: number }>;
  }>;
}

interface InventoryLot {
  id: string;
  product_id: string;
  quantity: number;
  unit: string | null;
  expiry_date: string | null;
  location: string | null;
  /** V11-05 E4: an opened lot never takes an add. */
  opened_at: string | null;
  stock_version: number;
}

/** The user's lots of these products, oldest first, with the product unit as fallback. */
async function lotsByProduct(ctx: ToolExecutionContext, productIds: string[]): Promise<Map<string, InventoryLot[]>> {
  const { data, error } = await ctx.userClient.from('inventory')
    .select('id, product_id, quantity, unit, expiry_date, location, opened_at, stock_version, product:products(unit_type)')
    .eq('user_id', ctx.userId).in('product_id', [...new Set(productIds)]).order('created_at', { ascending: true });
  if (error) throw error;
  const lots = new Map<string, InventoryLot[]>();
  for (const row of (data ?? []) as Array<InventoryLot & { product?: { unit_type: string | null } | Array<{ unit_type: string | null }> | null }>) {
    const product = Array.isArray(row.product) ? row.product[0] : row.product;
    lots.set(row.product_id, [...(lots.get(row.product_id) ?? []), {
      id: row.id, product_id: row.product_id, quantity: Number(row.quantity), unit: row.unit ?? product?.unit_type ?? null,
      expiry_date: row.expiry_date ?? null, location: row.location ?? null, opened_at: row.opened_at ?? null, stock_version: Number(row.stock_version),
    }]);
  }
  return lots;
}

export class AddInventoryItemsHandler
  implements ToolHandler<AddInventoryItemsArgs, AddInventoryItemsResult>
{
  async execute(
    ctx: ToolExecutionContext,
    args: AddInventoryItemsArgs
  ): Promise<ToolExecutionResult<AddInventoryItemsResult>> {
    const { resolved, ambiguous } = await resolveItems(ctx, args.items);
    if (resolved.length === 0) {
      return {
        result: { added: [], ambiguous },
        reversibleAction: null,
      };
    }

    // An add joins the one matching lot of its product (see findTopUpLot)
    // instead of creating a row; the rest become new rows.
    const lots = await lotsByProduct(ctx, resolved.map((r) => r.product_id));
    const topUps = new Map<string, { lot: InventoryLot; total: number }>();
    const fresh: typeof resolved = [];
    const added: AddInventoryItemsResult['added'] = [];
    for (const item of resolved) {
      const current = (lots.get(item.product_id) ?? []).map((lot) => ({ ...lot, quantity: topUps.get(lot.id)?.total ?? lot.quantity }));
      const hit = findTopUpLot(current, item);
      if (!hit) { fresh.push(item); continue; }
      topUps.set(hit.lot.id, hit);
      added.push({ inventory_id: hit.lot.id, product_id: item.product_id, product_name: item.product_name, quantity: item.quantity,
        topped_up: { total: hit.total, unit: hit.lot.unit ?? '' } });
    }
    const commandId = ctx.commandId;
    if (topUps.size && !commandId) throw new Error('Identité de commande manquante.');

    let inserted: Array<{ id: string; product_id: string; quantity: number }> = [];
    if (fresh.length) {
      const { data, error } = await ctx.userClient
        .from('inventory')
        .insert(fresh.map((r) => ({
          user_id: ctx.userId,
          product_id: r.product_id,
          quantity: r.quantity,
          unit: r.unit,
          expiry_date: r.expiry_date,
        })))
        .select('id, product_id, quantity');
      if (error) throw error;
      inserted = (data ?? []) as typeof inserted;
    }

    let command: StockCommandResult | null = null;
    if (topUps.size && commandId) {
      const service = new StockCommandService(ctx.userClient);
      try {
        command = await service.getResult(ctx.userId, commandId) ?? await service.execute(ctx.userId, {
          command_id: commandId, command_type: 'adjust_inventory', payload_version: 1,
          payload: { items: [...topUps.values()].map(({ lot, total }) => ({ id: lot.id, quantity: total, unit: lot.unit ?? '', expected_version: lot.stock_version })) },
        });
      } catch (err) {
        // A lot changed meanwhile: nothing stays half-added.
        if (inserted.length) await ctx.userClient.from('inventory').delete().eq('user_id', ctx.userId).in('id', inserted.map((r) => r.id));
        throw err;
      }
    }

    added.push(...inserted.map((row, i) => ({
      inventory_id: row.id,
      product_id: row.product_id,
      product_name: fresh[i]?.product_name ?? '',
      quantity: row.quantity,
    })));
    const insertedIds = inserted.map((r) => r.id);
    const reversibleAction: ReversibleAction | null = command
      ? { tool: '_undo_inventory_add', args: { original_command_id: command.command_id, inventory_ids: insertedIds } }
      : insertedIds.length ? { tool: '_remove_inventory_items', args: { inventory_ids: insertedIds } } : null;

    if (added.length > 0) await invalidateRecoCache(ctx);
    const photosLinked = await keepProductPhotos(ctx, resolved);

    return { result: { added, ambiguous, ...(resolved.some(item => item.photo_path) ? { photos_linked: photosLinked } : {}) }, reversibleAction };
  }
}

// ---- LOW : add_shopping_items ---------------------------------------

export interface AddShoppingItemsResult {
  added: Array<{
    shopping_item_id: string;
    /** Absent when a lost reply is replayed from the receipt, without resolving again. */
    product_id?: string;
    product_name: string;
    /** The row's quantity once the add is applied. */
    quantity: number;
    /** An unchecked row of the product in a convertible unit was topped up (D16). */
    topped_up?: { added: number; total: number; unit: string };
  }>;
  ambiguous: AddInventoryItemsResult['ambiguous'];
  /** Products named without a unit and without a catalogue unit: not added, to be asked. */
  missing_unit?: string[];
}

/**
 * V11-05 E2: list tools write through the shopping commands, under the action's identity
 * (ctx.commandId), so a replay returns the receipt and undo_stock takes the write back.
 */
function shoppingCommandService(ctx: ToolExecutionContext): { service: StockCommandService; commandId: string } {
  if (!ctx.commandId) throw new Error('Identité de commande manquante.');
  return { service: new StockCommandService(ctx.userClient), commandId: ctx.commandId };
}
const undoShoppingCommand = (result: StockCommandResult): ReversibleAction =>
  ({ tool: '_undo_stock_command', args: { original_command_id: result.command_id } });

/** The user's rows among ids, with the version each command must expect. */
async function ownedShoppingRows(ctx: ToolExecutionContext, ids: string[]): Promise<Array<{ id: string; expected_version: number }>> {
  const { data, error } = await ctx.userClient.from('shopping_list').select('id, stock_version').eq('user_id', ctx.userId).in('id', ids);
  if (error) throw error;
  return ((data ?? []) as Array<{ id: string; stock_version: number | null }>)
    .map(row => ({ id: row.id, expected_version: Number(row.stock_version ?? 0) }))
    .sort((a, b) => a.id.localeCompare(b.id));
}

export class AddShoppingItemsHandler
  implements ToolHandler<AddShoppingItemsArgs, AddShoppingItemsResult>
{
  async execute(
    ctx: ToolExecutionContext,
    args: AddShoppingItemsArgs
  ): Promise<ToolExecutionResult<AddShoppingItemsResult>> {
    const { service, commandId } = shoppingCommandService(ctx);
    // A replay after a lost reply returns the receipt: no second product resolution.
    const committed = await service.getResult(ctx.userId, commandId);
    if (committed) return { result: { added: describeShoppingAdd(committed), ambiguous: [] }, reversibleAction: undoShoppingCommand(committed) };

    const { resolved, ambiguous } = await resolveItems(ctx, args.items);
    if (resolved.length === 0) {
      return { result: { added: [], ambiguous }, reversibleAction: null };
    }
    // The shopping list only holds an amount with its unit; none is invented. Items without one
    // are named back, the others are added.
    const addable = resolved.flatMap(item => item.unit?.trim() ? [{ ...item, unit: item.unit.trim() }] : []);
    const missingUnit = resolved.filter(item => !item.unit?.trim()).map(item => item.product_name);
    if (!addable.length) throw new StockCommandError('UNIT_UNKNOWN');
    const result = await service.execute(ctx.userId, {
      command_id: commandId, command_type: 'shopping_add', payload_version: 1,
      payload: { items: addable.map(item => ({ product_id: item.product_id, quantity: item.quantity, unit: item.unit, origin: 'assistant' as const })) },
    });
    return {
      result: { added: describeShoppingAdd(result, addable), ambiguous, ...(missingUnit.length ? { missing_unit: missingUnit } : {}) },
      reversibleAction: undoShoppingCommand(result),
    };
  }
}

/** One entry per added item, in order: the database confirms one change per item. */
function describeShoppingAdd(result: StockCommandResult, resolved: Array<{ product_id: string; product_name: string }> = []): AddShoppingItemsResult['added'] {
  return (result.shopping_changes ?? []).map((change, index) => ({
    shopping_item_id: change.id,
    ...(resolved[index] ? { product_id: resolved[index].product_id } : {}),
    product_name: change.name ?? resolved[index]?.product_name ?? '',
    quantity: change.quantity ?? 0,
    ...(change.outcome === 'merged' ? { topped_up: { added: change.added_quantity ?? 0, total: change.quantity ?? 0, unit: change.unit ?? '' } } : {}),
  }));
}

// ---- LOW : mark_shopping_items_bought / unmark ----------------------

async function setShoppingItemsPurchased(
  ctx: ToolExecutionContext,
  ids: string[],
  purchased: boolean
): Promise<ToolExecutionResult<{ updated: number; ids: string[] }>> {
  const { service, commandId } = shoppingCommandService(ctx);
  let result = await service.getResult(ctx.userId, commandId);
  if (!result) {
    // Ids of another account are not the user's rows: only owned ones are checked.
    const rows = await ownedShoppingRows(ctx, ids);
    if (rows.length === 0) throw new WriteHandlerError('SHOPPING_NOT_FOUND', `No shopping_list rows match ${ids.length} ids`);
    result = await service.execute(ctx.userId, {
      command_id: commandId, command_type: 'shopping_check', payload_version: 1,
      payload: { items: rows.map(row => ({ ...row, purchased })) },
    });
  }
  const changes = result.shopping_changes ?? [];
  return {
    result: { updated: changes.filter(change => change.outcome !== 'unchanged').length, ids: changes.map(change => change.id) },
    reversibleAction: undoShoppingCommand(result),
  };
}

export class MarkShoppingItemsBoughtHandler
  implements ToolHandler<MarkShoppingItemsBoughtArgs, { updated: number; ids: string[] }>
{
  async execute(
    ctx: ToolExecutionContext,
    args: MarkShoppingItemsBoughtArgs
  ): Promise<ToolExecutionResult<{ updated: number; ids: string[] }>> {
    return setShoppingItemsPurchased(ctx, args.shopping_item_ids, true);
  }
}

export class UnmarkShoppingItemsBoughtHandler
  implements ToolHandler<UnmarkShoppingItemsBoughtArgs, { updated: number; ids: string[] }>
{
  async execute(
    ctx: ToolExecutionContext,
    args: UnmarkShoppingItemsBoughtArgs
  ): Promise<ToolExecutionResult<{ updated: number; ids: string[] }>> {
    return setShoppingItemsPurchased(ctx, args.shopping_item_ids, false);
  }
}

// ---- LOW : add_recipe_to_meal_plan ----------------------------------

export interface AddRecipeToMealPlanResult {
  entry_id: string;
  weekly_meal_plan_id: string;
  recipe_id: string;
  recipe_name: string;
  date: string;
  day_of_week: number;
  meal_type: string;
  /** The servings written on the menu: the number of people asked, else the recipe's. */
  servings?: number;
  /** The meal the slot held before (the reply names it; undo gives it back). */
  replaced_recipe_name?: string;
  /** Shown under the executed action. */
  summary?: string[];
}

export class AddRecipeToMealPlanHandler
  implements ToolHandler<AddRecipeToMealPlanArgs, AddRecipeToMealPlanResult>
{
  async execute(
    ctx: ToolExecutionContext,
    args: AddRecipeToMealPlanArgs
  ): Promise<ToolExecutionResult<AddRecipeToMealPlanResult>> {
    if (!ctx.commandId) throw new Error('Identité de commande manquante.');
    const service = new StockCommandService(ctx.userClient);
    const date = args.date ?? new Date(Date.parse(`${args.week_start}T12:00:00Z`) + args.day_of_week! * 86400000).toISOString().slice(0, 10);
    let result = await service.getResult(ctx.userId,ctx.commandId);
    let recipeName = '';
    let servings = args.servings;
    let scaled: string[] = [];
    if (!result) {
      const preview = await service.preview(ctx.userId,{ id: args.recipe_id, source: 'auto' }, args.servings);
      recipeName = preview.recipe.name;
      servings = preview.servings;
      scaled = args.servings ? servingsSummary(preview.recipe.ingredients, preview.recipe.servings, preview.servings) : [];
      result = await service.execute(ctx.userId,{
        command_id: ctx.commandId, command_type: 'plan_recipe', payload_version: 1,
        payload: { recipe: { id: args.recipe_id, source: preview.recipe.source }, servings: preview.servings,
          date, meal_type: args.meal_type },
      });
    }
    const replaced = result.replaced_entry?.recipe_name;
    const summary = [...scaled, ...(replaced ? [`Remplace « ${replaced} » dans ton menu.`] : [])];
    return { result: {
      entry_id: result.meal_plan_entry_id!, weekly_meal_plan_id: result.meal_plan_id!,
      recipe_id: args.recipe_id, recipe_name: recipeName, date, day_of_week: (new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7, meal_type: args.meal_type,
      ...(servings ? { servings } : {}),
      ...(replaced ? { replaced_recipe_name: replaced } : {}),
      ...(summary.length ? { summary } : {}),
    // undo_stock gives the slot back the meal it held, or empties it (20261108120000_menu_shopping_commands.sql).
    }, reversibleAction: { tool: '_undo_stock_command', args: { original_command_id: result.command_id } } };
  }
}

const SCALED_INGREDIENTS_SHOWN = 10;

/** A scaled amount as a cook weighs it: to 5 g past 100, to the unit past 10, to the half below. */
function cookingAmount(quantity: number): string {
  const step = quantity >= 100 ? 5 : quantity >= 10 ? 1 : quantity >= 1 ? 0.5 : 0.25;
  const rounded = Math.max(step, Math.round(quantity / step) * step);
  return formatNumber(rounded, { maximumFractionDigits: 2 });
}

/**
 * The servings a menu add was written for and, when they differ from the recipe's, its
 * quantities for them: the reply reads them from the tool result instead of guessing.
 */
function servingsSummary(ingredients: readonly StockIngredient[], base: number, servings: number): string[] {
  if (!base || servings === base) return [`Pour ${servings} personnes.`];
  const amounts = ingredients
    .filter(item => typeof item.quantity === 'number' && item.quantity > 0)
    .slice(0, SCALED_INGREDIENTS_SHOWN)
    .map(item => {
      const amount = cookingAmount(item.quantity! * servings / base);
      return `${item.ingredient_name} (${item.unit ? `${amount} ${item.unit}` : amount})`;
    });
  return [`Pour ${servings} personnes (la fiche est pour ${base}).`,
    ...(amounts.length ? [`Quantités pour ${servings} : ${amounts.join(', ')}.`] : [])];
}

/** « J'ai cuisiné X »: the stock gives what it holds, the rest was cooked outside it. */
export class CookRecipeHandler implements ToolHandler<CookRecipeArgs,StockCommandResult & { summary?: string[] }> {
  private async plan(service: StockCommandService, ctx: ToolExecutionContext, args: CookRecipeArgs) {
    const preview = await service.preview(ctx.userId,{ id: args.recipe_id, source: 'auto' },args.servings);
    return { preview, plan: planCookFromStock(preview.recipe.ingredients,preview.lots,preview.recipe.servings,preview.servings,args.outside_inventory ?? []) };
  }
  async preview(ctx: ToolExecutionContext,args: CookRecipeArgs) {
    return describeCookPlan((await this.plan(new StockCommandService(ctx.userClient),ctx,args)).plan,'planned');
  }
  async execute(ctx: ToolExecutionContext,args: CookRecipeArgs) {
    if (!ctx.commandId) throw new Error('Identité de commande manquante.');
    const service = new StockCommandService(ctx.userClient);
    let result: StockCommandResult & { summary?: string[] } | null = await service.getResult(ctx.userId,ctx.commandId);
    if (!result) {
      const { preview, plan } = await this.plan(service,ctx,args);
      // V11-05 E9: the packagings this plan goes through, declared on the version just read.
      const equivalences = cookingEquivalences(preview.recipe.ingredients,preview.lots,preview.recipe.servings,preview.servings,plan);
      result = { ...await service.execute(ctx.userId,{
        command_id: ctx.commandId, command_type: 'consume_recipe', payload_version: 1,
        payload: { recipe: { id: args.recipe_id, source: preview.recipe.source }, servings: preview.servings,
          recipe_version: preview.recipe.version, outside_inventory: plan.outside_inventory,
          ...(plan.adjustments.length ? { adjustments: plan.adjustments } : {}),
          ...(equivalences.length ? { equivalences } : {}) },
      }), summary: describeCookPlan(plan,'done') };
    }
    return { result, reversibleAction: { tool: '_undo_stock_command', args: { original_command_id: result.command_id } } };
  }
}

// ---- MEDIUM : consume_inventory_items -------------------------------

export interface ConsumeInventoryItemsResult {
  consumed: Array<{ inventory_id: string; new_quantity: number; consumed_quantity: number }>;
  insufficient: Array<{ inventory_id: string; available: number; requested: number }>;
}

export class ConsumeInventoryItemsHandler
  implements ToolHandler<ConsumeInventoryItemsArgs, ConsumeInventoryItemsResult>
{
  async execute(
    ctx: ToolExecutionContext,
    args: ConsumeInventoryItemsArgs
  ): Promise<ToolExecutionResult<ConsumeInventoryItemsResult>> {
    if (!ctx.commandId) throw new Error('Identité de commande manquante.');
    const service = new StockCommandService(ctx.userClient);
    let result = await service.getResult(ctx.userId,ctx.commandId);
    if (!result) {
      const { data, error } = await ctx.userClient.from('inventory').select('id,quantity,unit,stock_version,product:products(unit_type)')
        .eq('user_id',ctx.userId).in('id',args.items.map(item => item.inventory_id));
      if (error) throw error;
      const rows = data as Array<{ id: string; quantity: number; unit: string | null; stock_version: number; product?: { unit_type: string } | { unit_type: string }[] }>;
      result = await service.execute(ctx.userId,{
        command_id: ctx.commandId, command_type: 'consume_inventory', payload_version: 1,
        payload: { items: args.items.map(item => {
          const row = rows.find(lot => lot.id === item.inventory_id);
          if (!row) throw new WriteHandlerError('INVENTORY_NOT_FOUND','Ce lot n’est plus accessible.');
          return { id: row.id, quantity: item.quantity, unit: item.unit ?? row.unit ?? (Array.isArray(row.product) ? row.product[0]?.unit_type : row.product?.unit_type) ?? '', expected_version: Number(row.stock_version) };
        }) },
      });
    }
    return { result: {
      consumed: (result.changes ?? []).map(change => ({ inventory_id: change.id, new_quantity: change.after_quantity,
        consumed_quantity: change.before_quantity - change.after_quantity })), insufficient: [],
    }, reversibleAction: { tool: '_undo_stock_command', args: { original_command_id: result.command_id } } };
  }
}

// ---- MEDIUM : update_inventory_item ---------------------------------

export interface UpdateInventoryItemResult {
  inventory_id: string;
  before: { quantity: number; expiry_date: string | null; location: string | null };
  after: { quantity: number; expiry_date: string | null; location: string | null };
}

export class UpdateInventoryItemHandler
  implements ToolHandler<UpdateInventoryItemArgs, UpdateInventoryItemResult>
{
  async execute(
    ctx: ToolExecutionContext,
    args: UpdateInventoryItemArgs
  ): Promise<ToolExecutionResult<UpdateInventoryItemResult>> {
    if (args.quantity === undefined && args.expiry_date === undefined && args.location === undefined) throw new WriteHandlerError('EMPTY_UPDATE','Aucun champ à modifier.');
    if (!ctx.commandId) throw new Error('Identité de commande manquante.');
    const service = new StockCommandService(ctx.userClient);
    let result = await service.getResult(ctx.userId,ctx.commandId);
    const { data: snapshot, error } = await ctx.userClient.from('inventory').select('id,quantity,unit,stock_version,expiry_date,location,product:products(unit_type)')
      .eq('user_id',ctx.userId).eq('id',args.inventory_id).maybeSingle();
    if (error) throw error;
    if (!snapshot && !result) throw new WriteHandlerError('INVENTORY_NOT_FOUND','Ce lot n’est plus accessible.');
    const row = snapshot as { quantity: number; unit: string | null; stock_version: number; expiry_date: string | null; location: string | null; product?: { unit_type: string } | { unit_type: string }[] };
    if (!result) result = await service.execute(ctx.userId,{
      command_id: ctx.commandId, command_type: 'adjust_inventory', payload_version: 1,
      payload: { items: [{ id: args.inventory_id, quantity: args.quantity ?? row.quantity,
        unit: row.unit ?? (Array.isArray(row.product) ? row.product[0]?.unit_type : row.product?.unit_type) ?? '', expected_version: Number(row.stock_version),
        ...(args.expiry_date !== undefined ? { expiry_date: args.expiry_date } : {}),
        ...(args.location !== undefined ? { location: args.location } : {}),
      }] },
    });
    const change = result.changes?.[0];
    return { result: { inventory_id: args.inventory_id,
      before: { quantity: change?.before_quantity ?? row?.quantity, expiry_date: row?.expiry_date ?? null, location: row?.location ?? null },
      after: { quantity: change?.after_quantity ?? row?.quantity, expiry_date: args.expiry_date ?? row?.expiry_date ?? null, location: args.location ?? row?.location ?? null },
    }, reversibleAction: { tool: '_undo_stock_command', args: { original_command_id: result.command_id } } };
  }
}

// ---- MEDIUM : remove_shopping_items ---------------------------------

export interface RemoveShoppingItemsResult {
  removed: number;
  removed_ids: string[];
}

export class RemoveShoppingItemsHandler
  implements ToolHandler<RemoveShoppingItemsArgs, RemoveShoppingItemsResult>
{
  async execute(
    ctx: ToolExecutionContext,
    args: RemoveShoppingItemsArgs
  ): Promise<ToolExecutionResult<RemoveShoppingItemsResult>> {
    return removeShoppingRows(ctx, args.shopping_item_ids);
  }
}

export interface SetShoppingItemQuantityResult {
  updated: Array<{ shopping_item_id: string; product_name?: string; quantity?: number; unit?: string }>;
}

/**
 * « Non, plutôt 3 »: the row holds the total asked, in one shopping_update at its version.
 * The server sets it, so a correction never adds the difference twice nor goes through a removal
 * to confirm (blind spots 2026-12-08, corrige.01). undo_stock gives the row its quantity back.
 */
export class SetShoppingItemQuantityHandler
  implements ToolHandler<SetShoppingItemQuantityArgs, SetShoppingItemQuantityResult>
{
  async execute(
    ctx: ToolExecutionContext,
    args: SetShoppingItemQuantityArgs
  ): Promise<ToolExecutionResult<SetShoppingItemQuantityResult>> {
    const { service, commandId } = shoppingCommandService(ctx);
    let result = await service.getResult(ctx.userId, commandId);
    if (!result) {
      const [row] = await ownedShoppingRows(ctx, [args.shopping_item_id]);
      if (!row) throw new WriteHandlerError('SHOPPING_NOT_FOUND', 'Cet article n’est plus sur ta liste : relis-la avant de corriger la quantité.');
      result = await service.execute(ctx.userId, {
        command_id: commandId, command_type: 'shopping_update', payload_version: 1,
        payload: { items: [{ ...row, quantity: args.quantity, ...(args.unit ? { unit: args.unit } : {}) }] },
      });
    }
    const updated = (result.shopping_changes ?? []).map(change => ({
      shopping_item_id: change.id, product_name: change.name, quantity: change.quantity, unit: change.unit,
    }));
    return { result: { updated }, reversibleAction: undoShoppingCommand(result) };
  }
}

/** Removes the user's rows among ids in one shopping_remove; undo_stock puts them back as they were. */
export async function removeShoppingRows(ctx: ToolExecutionContext, ids: string[]): Promise<ToolExecutionResult<RemoveShoppingItemsResult>> {
  const { service, commandId } = shoppingCommandService(ctx);
  let result = await service.getResult(ctx.userId, commandId);
  if (!result) {
    const rows = ids.length ? await ownedShoppingRows(ctx, ids) : [];
    if (rows.length === 0) return { result: { removed: 0, removed_ids: [] }, reversibleAction: null };
    if (rows.length > 100) throw new WriteHandlerError('SHOPPING_TOO_MANY', 'Plus de 100 articles : retire-les en plusieurs fois.');
    result = await service.execute(ctx.userId, {
      command_id: commandId, command_type: 'shopping_remove', payload_version: 1, payload: { items: rows },
    });
  }
  const removed = (result.shopping_changes ?? []).map(change => change.id);
  return { result: { removed: removed.length, removed_ids: removed }, reversibleAction: undoShoppingCommand(result) };
}

// ---- registration ---------------------------------------------------

export function registerWriteHandlers(registry: ToolHandlerRegistry): void {
  registry.register('add_inventory_items', new AddInventoryItemsHandler());
  registry.register('add_shopping_items', new AddShoppingItemsHandler());
  registry.register('mark_shopping_items_bought', new MarkShoppingItemsBoughtHandler());
  registry.register('unmark_shopping_items_bought', new UnmarkShoppingItemsBoughtHandler());
  registry.register('add_recipe_to_meal_plan', new AddRecipeToMealPlanHandler());
  registry.register('cook_recipe', new CookRecipeHandler());
  registry.register('consume_inventory_items', new ConsumeInventoryItemsHandler());
  registry.register('update_inventory_item', new UpdateInventoryItemHandler());
  registry.register('remove_shopping_items', new RemoveShoppingItemsHandler());
  registry.register('set_shopping_item_quantity', new SetShoppingItemQuantityHandler());
}
