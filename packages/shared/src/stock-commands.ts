import { z } from 'zod';
import { CookingAdjustmentsSchema } from './cooking-adjustments.js';
import { LotDateKindSchema,LotQuantityQualitySchema } from './personalization.js';
import { RECEIPT_MAX_LINES, RECEIPT_PRICE_MAX } from './receipts.js';
import type { StockAllocation, StockIngredient, StockLot, StockMissing, StockPackagingUse } from './quantities.js';

export const RecipeReferenceSchema = z.object({
  id: z.string().uuid(),
  source: z.enum(['auto', 'recipes', 'user_recipes', 'recipes_catalog']).default('auto'),
}).strict();
export type RecipeReference = z.infer<typeof RecipeReferenceSchema>;

const positiveQuantity = z.number().finite().positive().max(1e9);
const version = z.number().int().nonnegative();
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const recipePayload = z.object({ recipe: RecipeReferenceSchema, servings: positiveQuantity.max(100) });
const inventoryItem = z.object({
  id: z.string().uuid(), quantity: positiveQuantity, unit: z.string().trim().min(1).max(40),
  expected_version: version.optional(),
}).strict();
const boundedItems = <T extends z.ZodTypeAny>(schema: T) => z.array(schema).min(1).max(100);
const command = <K extends string, T extends z.ZodTypeAny>(type: K, payload: T) => z.object({
  command_id: z.string().uuid(), command_type: z.literal(type), payload_version: z.literal(1), payload,
}).strict();

/** V11-05 E2: where a shopping_add comes from; the database refuses any other value. */
export const ShoppingOriginSchema = z.enum(['manual', 'stock_row', 'restock', 'frequent', 'assistant']);
export type ShoppingOrigin = z.infer<typeof ShoppingOriginSchema>;
/** The four list commands, accepted once the database declares this capability. */
export const SHOPPING_COMMAND_TYPES = ['shopping_add', 'shopping_check', 'shopping_update', 'shopping_remove'] as const;
export type ShoppingCommandType = typeof SHOPPING_COMMAND_TYPES[number];
export const SHOPPING_COMMANDS_CAPABILITY = 4;
/** V11-01 E1: menu_add_missing and cooking linked to a planned meal. */
export const MENU_COMMANDS_CAPABILITY = 5;
/** V11-01 E3: update_menu (servings, move, remove, leftovers, copy). */
export const MENU_EDIT_CAPABILITY = 6;
/** V11-01 E5a: reconcile_receipt, receipt scans and purchase prices. */
export const RECEIPT_COMMANDS_CAPABILITY = 7;
/** V11-05 E6 (D9): the line price of shopping_update; an older database would ignore the key. */
export const LINE_PRICE_CAPABILITY = 8;
/** The bound of a price on the list, as the database's check. */
export const SHOPPING_PRICE_MAX = 100000;
/** V11-05 E8: review_inventory (the inventory review, and a loss written with its stock). */
export const REVIEW_INVENTORY_CAPABILITY = 9;
/** The lots of one review_inventory, as the database bounds them; the interface sends segments of 20. */
export const REVIEW_INVENTORY_MAX = 100;
/** V11-05 E4: the day a lot was opened (opened_at of adjust_inventory); an older database would ignore the key. */
export const LOT_DATES_CAPABILITY = 10;
/** V11-05 E9: the packagings a cooking preview used (equivalences of consume_recipe), checked on their version. */
export const PACKAGING_CAPABILITY = 11;
/** Stock fix 2026-12-06: remove_inventory (a lot entered by mistake) and the product_name of adjust_inventory. */
export const STOCK_EDIT_CAPABILITY = 12;
/** The reasons of a loss, as food_waste_events checks them. */
export const WasteReasonSchema = z.enum(['expired', 'spoiled', 'leftover', 'other']);
export type WasteReason = z.infer<typeof WasteReasonSchema>;

const shoppingRow = { id: z.string().uuid(), expected_version: version };
/** V11-05 E8: a lot of an inventory segment, on its version; a location only for a lot kept or set. */
const reviewLot = { id: z.string().uuid(), expected_version: version };
const reviewLocation = z.string().max(100).regex(/\S/);
const reviewItem = z.discriminatedUnion('action', [
  z.object({ ...reviewLot, action: z.literal('keep'), location: reviewLocation.optional() }).strict(),
  z.object({ ...reviewLot, action: z.literal('set_quantity'), quantity: z.number().finite().nonnegative().max(1e9),
    unit: z.string().trim().min(1).max(40), location: reviewLocation.optional() }).strict(),
  z.object({ ...reviewLot, action: z.literal('consumed') }).strict(),
  z.object({ ...reviewLot, action: z.literal('waste'), quantity: positiveQuantity.optional(), unit: z.string().trim().min(1).max(40).optional(),
    whole_lot: z.literal(true).optional(), reason: WasteReasonSchema,
    cost: z.number().finite().nonnegative().max(SHOPPING_PRICE_MAX).nullable().optional(), notes: z.string().max(500).nullable().optional() }).strict(),
]);
type ReviewItem = z.infer<typeof reviewItem>;
/** A loss names its amount with its unit, or the whole lot: never both, never neither. */
const wasteAmount = (item: ReviewItem) => item.action !== 'waste'
  || (item.whole_lot === true ? item.quantity === undefined && item.unit === undefined : item.quantity !== undefined && item.unit !== undefined);
/** V11-01 E3: an operation of update_menu, against the version of the meals it touches (null: an empty slot). */
const menuMealType = z.enum(['breakfast', 'lunch', 'dinner', 'snack']);
const menuServings = z.number().int().min(1).max(100);
const menuEntry = { entry_id: z.string().uuid(), expected_version: version };
const menuOperation = z.discriminatedUnion('op', [
  z.object({ op: z.literal('set'), date: isoDate, meal_type: menuMealType, recipe: RecipeReferenceSchema, servings: menuServings, expected_version: version.nullable() }).strict(),
  z.object({ op: z.literal('servings'), ...menuEntry, servings: menuServings }).strict(),
  z.object({ op: z.literal('move'), ...menuEntry, date: isoDate, meal_type: menuMealType, target_version: version.nullable() }).strict(),
  z.object({ op: z.literal('remove'), ...menuEntry }).strict(),
  z.object({ op: z.literal('leftover'), ...menuEntry, date: isoDate, meal_type: menuMealType, servings: menuServings }).strict(),
]);
export type MenuOperation = z.infer<typeof menuOperation>;
/** The longest product name and unit a list command accepts. */
export const SHOPPING_NAME_MAX_LENGTH = 120;
export const SHOPPING_UNIT_MAX_LENGTH = 40;
const shoppingName = z.string().trim().min(1).max(SHOPPING_NAME_MAX_LENGTH);
/** Stock fix 2026-12-06: a product name holds a letter or a digit; « … » or « !!! » names nothing. */
export function namesProduct(name: string): boolean { return /[\p{L}\p{N}]/u.test(name); }
const lotName = shoppingName.refine(namesProduct, { message: 'a letter or a digit' });
const shoppingCategory = z.string().trim().min(1).max(60);
const shoppingUnit = z.string().trim().min(1).max(SHOPPING_UNIT_MAX_LENGTH);
const shoppingSection = z.string().trim().max(60).nullable();
const UPDATABLE = ['name', 'quantity', 'unit', 'estimated_price', 'estimated_line_price', 'store_section'] as const;
const shoppingPrice = z.number().finite().nonnegative().max(SHOPPING_PRICE_MAX).nullable();
/**
 * V11-01 E5a: a reviewed receipt line, by its place in the scan. Its target is a row of the list at its
 * version (checked at this quantity; less leaves the remainder to buy, D14), or null for a purchase the
 * list did not hold. A line left out of the payload is set aside (not food, removed at the review).
 */
const receiptPrice = z.number().finite().nonnegative().max(RECEIPT_PRICE_MAX).nullable();
const receiptLine = z.object({
  line_index: z.number().int().nonnegative().max(RECEIPT_MAX_LINES - 1),
  name: shoppingName, quantity: positiveQuantity, unit: shoppingUnit,
  unit_price: receiptPrice, total_price: receiptPrice,
  target: z.object({ shopping_id: z.string().uuid(), expected_version: version }).strict().nullable(),
}).strict();
const shoppingAddItem = z.object({
  product_id: z.string().uuid().optional(), name: shoppingName.optional(), category: shoppingCategory.optional(),
  quantity: positiveQuantity, unit: shoppingUnit, store_section: shoppingSection.optional(), origin: ShoppingOriginSchema,
  /** A row the screen designates; at another version the add is refused (D16). */
  target: z.object(shoppingRow).strict().optional(),
}).strict().refine(item => (item.product_id === undefined) !== (item.name === undefined), { message: 'product_id or name, not both' });
const shoppingUpdateItem = z.object({
  ...shoppingRow, name: shoppingName.optional(), category: shoppingCategory.optional(),
  quantity: positiveQuantity.optional(), unit: shoppingUnit.optional(),
  estimated_price: shoppingPrice.optional(),
  /** V11-05 D9: the price of the whole line, unknown when null; it clears the « à revoir » mark. */
  estimated_line_price: shoppingPrice.optional(),
  store_section: shoppingSection.optional(),
}).strict().refine(item => UPDATABLE.some(key => key in item), { message: 'nothing to update' });

export const StockCommandSchema = z.discriminatedUnion('command_type', [
  command('transfer_shopping', z.object({ items: boundedItems(z.object({
    id: z.string().uuid(), expected_version: version,
    quantity: positiveQuantity.optional(), unit: z.string().trim().min(1).max(40).optional(),
    location: z.string().max(100).nullable().optional(),
    expiry_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
    date_kind:LotDateKindSchema.optional(),quantity_quality:LotQuantityQualitySchema.optional(),
  }).strict()) }).strict()),
  command('consume_recipe', recipePayload.extend({
    recipe_version: z.string().min(1).max(64),
    outside_inventory: z.array(z.number().int().nonnegative()).max(100).default([]),
    adjustments: CookingAdjustmentsSchema.optional(),
    /** V11-01 E1: the planned meal cooked, at the version shown; it is then cooked once. */
    meal_plan_entry_id: z.string().uuid().optional(),
    entry_version: version.optional(),
    /** V11-05 E9: the packagings the preview used, each product once, on the settings version shown. */
    equivalences: z.array(z.object({ product_id: z.string().uuid(), settings_version: version }).strict()).max(100)
      .refine(items => new Set(items.map(item => item.product_id.toLowerCase())).size === items.length, { message: 'each product once' }).optional(),
  }).strict().refine(payload => (payload.meal_plan_entry_id === undefined) === (payload.entry_version === undefined), { message: 'meal and version together' })),
  command('consume_inventory', z.object({ items: boundedItems(inventoryItem) }).strict()),
  command('adjust_inventory', z.object({ items: boundedItems(inventoryItem.extend({
    quantity: z.number().finite().nonnegative().max(1e9), expected_version: version,
    location: z.string().max(100).nullable().optional(),
    expiry_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
    date_kind:LotDateKindSchema.optional(),quantity_quality:LotQuantityQualitySchema.optional(),
    /** V11-05 E4: the day the lot was opened, or null (not opened); the database refuses a day in the future. */
    opened_at: isoDate.nullable().optional(),
    /** Stock fix 2026-12-06: the lot renamed; the server finds or creates the product of that name. */
    product_name: lotName.optional(),
  }).strict()) }).strict()),
  // Stock fix 2026-12-06: lots entered by mistake, each on its version; nothing counted as eaten or wasted.
  command('remove_inventory', z.object({ items: boundedItems(z.object({ id: z.string().uuid(), expected_version: version }).strict()) }).strict()
    .refine(payload => new Set(payload.items.map(item => item.id.toLowerCase())).size === payload.items.length, { message: 'each lot once' })),
  command('undo_stock', z.object({ original_command_id: z.string().uuid() }).strict()),
  command('review_inventory', z.object({ items: z.array(reviewItem).min(1).max(REVIEW_INVENTORY_MAX) }).strict()
    .refine(payload => payload.items.every(wasteAmount), { message: 'a loss: an amount with its unit, or the whole lot' })
    .refine(payload => new Set(payload.items.map(item => item.id)).size === payload.items.length, { message: 'each lot once' })),
  command('save_recipe', z.object({
    recipe: z.object({
      name: z.string().trim().min(1).max(255), instructions: z.string().max(100000),
      description: z.string().max(10000).nullable().optional(), image_url: z.string().max(2000).nullable().optional(),
      cuisine_category: z.string().max(100).nullable().optional(), meal_type: z.string().max(100).nullable().optional(),
      prep_time: z.number().int().nonnegative().max(10080), cook_time: z.number().int().nonnegative().max(10080),
      rest_time: z.number().int().nonnegative().max(10080).optional(), servings: positiveQuantity.int().max(100),
      difficulty: z.number().int().min(1).max(5), tags: z.array(z.string().max(100)).max(100).default([]),
      is_public: z.boolean().default(false), source_type: z.string().max(100).nullable().optional(),
      source_url: z.string().max(2000).nullable().optional(),
    }).strict(),
    ingredients: boundedItems(z.object({
      ingredient_name: z.string().trim().min(1).max(255), quantity: positiveQuantity.nullable().optional(),
      unit: z.string().max(40).nullable().optional(), is_essential: z.boolean().default(true),
      notes: z.string().max(2000).nullable().optional(), inventory_product_id: z.string().uuid().nullable().optional(),
    }).strict()),
  }).strict()),
  command('add_catalog_recipe', z.object({
    catalog_recipe_id: z.string().uuid(), collections: z.array(z.string().max(100)).max(100).default([]),
    personal_notes: z.string().max(10000).optional(),
  }).strict()),
  command('recipe_add_missing', recipePayload.strict()),
  command('plan_recipe', recipePayload.extend({
    servings: positiveQuantity.int().max(100),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), meal_type: z.enum(['breakfast', 'lunch', 'dinner', 'snack']).default('dinner'),
  }).strict()),
  command('shopping_add', z.object({ items: boundedItems(shoppingAddItem) }).strict()),
  command('shopping_check', z.object({ items: boundedItems(z.object({ ...shoppingRow, purchased: z.boolean() }).strict()) }).strict()),
  command('shopping_update', z.object({ items: boundedItems(shoppingUpdateItem) }).strict()),
  command('shopping_remove', z.object({ items: boundedItems(z.object(shoppingRow).strict()) }).strict()),
  // V11-01 E4a: a proposed week, validated, names the profile and expiry it was computed with: the API
  // refuses it once expired or once the profile changed (PROPOSAL_EXPIRED, PROFILE_CHANGED).
  command('update_menu', z.object({ operations: z.array(menuOperation).min(1).max(30),
    proposal: z.object({ profile_version: z.number().int().nonnegative(), expires_at: z.string().datetime() }).strict().optional() }).strict()),
  command('menu_add_missing', z.object({
    week_start: isoDate, as_of: isoDate,
    menu_version: z.string().regex(/^[0-9a-f]{32}$/), context_revision: z.number().int().nonnegative(),
    adds: z.array(z.object({
      product_id: z.string().uuid().optional(), name: shoppingName.optional(),
      quantity: positiveQuantity, unit: shoppingUnit, target: z.object(shoppingRow).strict().optional(),
    }).strict().refine(item => (item.product_id === undefined) !== (item.name === undefined), { message: 'product_id or name, not both' })).max(100),
    reductions: z.array(z.object({ ...shoppingRow, quantity: positiveQuantity, unit: shoppingUnit }).strict()).max(100),
  }).strict().refine(payload => payload.adds.length + payload.reductions.length > 0, { message: 'nothing to write' })),
  command('reconcile_receipt', z.object({
    receipt_scan_id: z.string().uuid(),
    lines: z.array(receiptLine).min(1).max(RECEIPT_MAX_LINES),
  }).strict().refine(payload => new Set(payload.lines.map(line => line.line_index)).size === payload.lines.length, { message: 'each line once' })),
]);
export type StockCommand = z.infer<typeof StockCommandSchema>;

export interface ResolvedStockRecipe {
  id: string; source: RecipeReference['source']; canonicalId: string; name: string;
  servings: number; version: string; ingredients: StockIngredient[];
}
export interface RecipeStockPreview {
  recipe: ResolvedStockRecipe; servings: number; lots: StockLot[];
  allocations: StockAllocation[]; missing: StockMissing[];
  /** V11-05 E9: the packagings its allocations go through (via_packaging), each product once; absent from an older API. */
  equivalences?: StockPackagingUse[];
}

export type ShoppingChangeOutcome = 'created' | 'merged' | 'checked' | 'unchecked' | 'unchanged' | 'updated' | 'removed' | 'restored' | 'reduced';
/** One shopping row touched by a command, as the database confirmed it. */
export interface ShoppingChange {
  id: string; outcome: ShoppingChangeOutcome; name?: string; quantity?: number; unit?: string; purchased?: boolean;
  /** created or merged: the amount this command put on the row, in the row's unit. */
  added_quantity?: number;
  /**
   * created: why the product was not topped up on a row it already has. reconcile_receipt (V11-01 E5a):
   * a row checked at less than it asked (receipt_partial), the remainder left to buy (receipt_remainder),
   * a purchase the list did not hold (receipt_added).
   */
  note?: 'unit_incompatible' | 'purchased_pending' | 'receipt_partial' | 'receipt_remainder' | 'receipt_added';
  stock_version?: number;
}
export interface StockCommandResult {
  command_id: string; command_type: string; status: 'confirmed';
  affected_tables: string[]; inventory_ids?: string[]; shopping_ids?: string[];
  meal_plan_id?: string; meal_plan_entry_id?: string;
  /** plan_recipe: the meal the slot held before, which undo_stock gives back. */
  replaced_entry?: { recipe_name?: string; servings?: number };
  /** plan_recipe (V11-01 E3): the leftovers of the replaced meal, removed with it. */
  replaced_leftovers?: Array<{ id: string; recipe_name?: string }>;
  /** update_menu (V11-01 E3): the meals it removed, leftovers included, and what stands after. */
  menu_edit?: { removed: Array<{ id: string; recipe_name?: string; leftover_of?: string }>; after: Array<{ id: string; version: number }> };
  changes?: Array<{ id: string; before_quantity: number; after_quantity: number; unit: string; stock_version: number }>;
  /** Shopping commands, recipe_add_missing and their undo. */
  shopping_changes?: ShoppingChange[];
  /** reconcile_receipt (V11-01 E5a): the scan applied. */
  receipt_scan_id?: string;
  /** review_inventory (V11-05 E8): the losses written with it. */
  waste_ids?: string[];
  /** A receipt read again: the undo_stock that took this command back since, if any. */
  reversed_by_command_id?: string;
  recipe_id?: string; journal_id?: string; user_recipe_id?: string;
}
