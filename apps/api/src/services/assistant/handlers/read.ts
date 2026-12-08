import {recipeNameMatchScore,recipeWordMatches,conservationReviewRequired} from '@smart/shared';
import {ReadRecipeHandler} from './recipeDetail.js';
import {ReadFoodGuidanceHandler} from './foodGuidance.js';
import {SearchWebRecipesHandler} from './webRecipes.js';
import {ProposeWeekPlanHandler} from './weekPlan.js';
import {askedDishKind,onlyDishKind} from '../dishKind.js';
/**
 * PRP-221 J5a — Read tool handlers.
 *
 * Six handlers, all RLS-bound via the user-scoped Supabase client.
 * They never mutate state, so no `reversibleAction` is returned.
 *
 * The shapes returned to the LLM are flat and human-readable :
 * `name`, `category`, `unit`, `quantity` etc. live on the row even
 * when the underlying SQL has them via JOIN on `products`. This
 * matters because the LLM prompts handle the *result* of read tools
 * as user context — flat shapes survive truncation better than
 * nested.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { calendarWeekStart, ingredientNameTokens, planWeekdayOf } from '@smart/shared';

import type {
  ToolHandler,
  ToolExecutionContext,
  ToolExecutionResult,
} from './types.js';
import type {
  ReadInventoryArgs,
  ReadShoppingListArgs,
  ReadRecentRecipesArgs,
  ReadMealPlanArgs,
  FindCookableArgs,
  SearchRecipesArgs,
  FindRecipesUsingIngredientArgs,
  SuggestRecipesForContextArgs,
} from '../schemas/tools.js';

// ---- Flat output shapes ---------------------------------------------

export interface InventoryItemView {
  id: string;
  product_id: string;
  product_name: string;
  category: string;
  unit_type: string;
  image_url: string | null;
  quantity: number;
  unit?: string | null;
  expiry_date: string | null;
  location: string | null;
  /** Days until expiry (negative if past). null when expiry_date is null. */
  days_to_expiry: number | null;
  /** Already past its date: the model says « périmé depuis », not « expire le ». */
  expired: boolean;
  quantity_quality?: string | null;
  date_kind?: string | null;
  notes?: string | null;
  conservation_review_required?: boolean;
}

export interface ShoppingItemView {
  id: string;
  product_id: string;
  product_name: string;
  category: string;
  unit_type: string;
  quantity: number;
  is_purchased: boolean;
  priority: number | null;
  estimated_price: number | null;
  store_section: string | null;
}

export interface RecipeSummaryView {
  id: string;
  name: string;
  description: string | null;
  prep_time: number | null;
  cook_time: number | null;
  servings: number | null;
  image_url: string | null;
  cuisine_category: string | null;
  meal_type: string | null;
  tags: string[] | null;
}

export interface MealPlanEntryView {
  id: string;
  week_start_date: string;
  /** The meal's day and its name: day_of_week alone was read from 1 and shifted a day (angles morts 2026-12-08). */
  date?: string;
  weekday?: string;
  day_of_week: number;
  meal_type: string;
  recipe_id: string | null;
  recipe_reference?: { id: string } | null;
  recipe_name: string | null;
  servings: number | null;
}

export interface CookableRecipeView {
  id: string;
  name: string;
  prep_time: number | null;
  cook_time: number | null;
  image_url: string | null;
  total_essential: number;
  /** Essentials currently linked to inventory_product_id. */
  linked_essential: number;
  /** Essentials we know we lack (in linked subset only). */
  missing_count: number;
  missing_ingredients: string[];
  /**
   * True when at least one essential ingredient is unlinked
   * (`inventory_product_id IS NULL`). Cookability is a best-effort estimate.
   */
  unlinked: boolean;
  /** Count of essentials whose inventory link is missing. */
  unlinked_count: number;
}

// ---- helpers ---------------------------------------------------------

function daysToExpiry(expiryDate: string | null): number | null {
  if (!expiryDate) return null;
  const exp = new Date(expiryDate);
  if (Number.isNaN(exp.getTime())) return null;
  const now = new Date();
  const ms = exp.getTime() - now.getTime();
  return Math.ceil(ms / (1000 * 60 * 60 * 24));
}

interface RawProduct {
  id?: string;
  name?: string;
  category?: string | null;
  unit_type?: string | null;
  image_url?: string | null;
}

interface RawInventoryRow {
  id: string;
  product_id: string;
  quantity: number;
  quantity_quality?: string | null;
  date_kind?: string | null;
  notes?: string | null;
  unit?: string | null;
  expiry_date: string | null;
  location: string | null;
  products: RawProduct | RawProduct[] | null;
}

function flattenProduct(p: RawProduct | RawProduct[] | null | undefined): RawProduct {
  if (!p) return {};
  return Array.isArray(p) ? (p[0] ?? {}) : p;
}

// ---- handlers --------------------------------------------------------

export class ReadInventoryHandler implements ToolHandler<ReadInventoryArgs, { items: InventoryItemView[];complete:boolean }> {
  async execute(
    ctx: ToolExecutionContext,
    args: ReadInventoryArgs
  ): Promise<ToolExecutionResult<{ items: InventoryItemView[];complete:boolean }>> {
    let q = ctx.userClient
      .from('inventory')
      .select(
        'id, product_id, quantity, unit, quantity_quality, date_kind, notes, expiry_date, location, products(id, name, category, unit_type, image_url)'
      )
      .eq('user_id', ctx.userId);

    if (args.category) q = q.eq('products.category', args.category);

    // The search filter runs in memory: look further than the 200 most recent rows.
    const { data, error } = await q.order('updated_at', { ascending: false }).limit(args.search ? 1000 : 200);
    if (error) throw error;
    // Accent-, case- and plural-insensitive, so "pommes de terre" finds "Pomme de terre".
    const search = args.search ? nameKey(args.search) : '';

    const rows = ((data ?? []) as RawInventoryRow[])
      .map((row):InventoryItemView|null => {
        const p = flattenProduct(row.products);
        // PostgREST returns NULL on the joined product when the filter
        // (category / search) excluded it. We drop those rows here so
        // the LLM doesn't see partials.
        if (!p.id) return null;
        return {
          id: row.id,
          product_id: row.product_id,
          product_name: p.name ?? '',
          category: p.category ?? '',
          unit_type: row.unit ?? p.unit_type ?? '',
          image_url: p.image_url ?? null,
          quantity: row.quantity,
          quantity_quality:row.quantity_quality ?? 'unknown',
          date_kind:row.date_kind ?? 'unknown',
          notes:row.notes ?? null,
          conservation_review_required:conservationReviewRequired(row.notes),
          expiry_date: row.expiry_date,
          location: row.location,
          days_to_expiry: daysToExpiry(row.expiry_date),
          expired: (daysToExpiry(row.expiry_date) ?? 0) < 0,
        } satisfies InventoryItemView;
      })
      .filter((x): x is InventoryItemView => x !== null)
      .filter((r) => !search || nameKey(r.product_name).includes(search));

    const filtered =
      args.near_expiry_days !== undefined
        ? rows.filter(
            (r) =>
              // Already past its date is the most urgent « bientôt ».
              r.days_to_expiry !== null &&
              r.days_to_expiry <= args.near_expiry_days!
          )
        : rows;

    return { result: { items: filtered,complete:!args.search && !args.category && args.near_expiry_days===undefined && rows.length===(data?.length ?? 0) && (data?.length ?? 0)<200 } };
  }
}

function nameKey(name: string): string {
  return ingredientNameTokens(name).join(' ');
}

const RECIPE_SEARCH_POOL = 1000;
// Command words say what to do, not which recipe.
const COMMAND_WORDS = new Set(['menu', 'demain', 'soir', 'midi', 'matin', 'cuisine', 'recette', 'ajoute', 'met', 'mets', 'planifie', 'supprime',
  'semaine', 'prochain', 'prochaine', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche', 'dejeuner', 'diner', 'aujourd']);
/** How many of the user's words name this recipe (typos allowed). */
export function recipeWordsMatched(name: string, text: string): number {
  const words = nameKey(name).split(' ');
  return [...new Set(nameKey(text).split(' ').filter(word => word.length >= 3 && !COMMAND_WORDS.has(word)))]
    .filter(wanted => words.some(word => recipeWordMatches(word, wanted))).length;
}

/** Names that contain every query word (typos allowed), the exact phrase first. */
function rankByName<T extends { name: string }>(rows: T[], query: string): T[] {
  return rows
    .map(row=>({row,score:recipeNameMatchScore(row.name,query),length:row.name.length}))
    .filter(entry => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.length - b.length)
    .map(entry => entry.row);
}

interface RawShoppingRow {
  id: string;
  product_id: string;
  quantity: number;
  unit?: string | null;
  is_purchased: boolean;
  priority: number | null;
  estimated_price: number | null;
  store_section: string | null;
  products: RawProduct | RawProduct[] | null;
}

export class ReadShoppingListHandler
  implements ToolHandler<ReadShoppingListArgs, { items: ShoppingItemView[] }>
{
  async execute(
    ctx: ToolExecutionContext,
    args: ReadShoppingListArgs
  ): Promise<ToolExecutionResult<{ items: ShoppingItemView[] }>> {
    let q = ctx.userClient
      .from('shopping_list')
      .select(
        'id, product_id, quantity, unit, is_purchased, priority, estimated_price, store_section, products(id, name, category, unit_type)'
      )
      .eq('user_id', ctx.userId);

    if (args.purchased !== undefined) q = q.eq('is_purchased', args.purchased);

    const { data, error } = await q
      .order('priority', { ascending: false, nullsFirst: false })
      .order('created_at', { ascending: false })
      .limit(200);
    if (error) throw error;

    const search = args.search ? nameKey(args.search) : '';
    const items = ((data ?? []) as RawShoppingRow[]).map((row) => {
      const p = flattenProduct(row.products);
      return {
        id: row.id,
        product_id: row.product_id,
        product_name: p.name ?? '',
        category: p.category ?? '',
        unit_type: row.unit ?? p.unit_type ?? '',
        quantity: row.quantity,
        is_purchased: row.is_purchased,
        priority: row.priority,
        estimated_price: row.estimated_price,
        store_section: row.store_section,
      } satisfies ShoppingItemView;
    }).filter(item => !search || nameKey(item.product_name).includes(search));

    return { result: { items } };
  }
}

interface RawRecipeRow {
  id: string;
  name: string;
  description: string | null;
  prep_time: number | null;
  cook_time: number | null;
  servings: number | null;
  image_url: string | null;
  cuisine_category: string | null;
  meal_type: string | null;
  tags: string[] | null;
  created_at: string;
}

export class ReadRecentRecipesHandler
  implements ToolHandler<ReadRecentRecipesArgs, { recipes: RecipeSummaryView[] }>
{
  async execute(
    ctx: ToolExecutionContext,
    args: ReadRecentRecipesArgs
  ): Promise<ToolExecutionResult<{ recipes: RecipeSummaryView[] }>> {
    const limit = args.limit ?? 10;
    // A search ranks the whole library by name (typos allowed); otherwise the newest.
    const { data, error } = await ctx.userClient
      .from('recipes')
      .select(
        'id, name, description, prep_time, cook_time, servings, image_url, cuisine_category, meal_type, tags, created_at'
      )
      .eq('user_id', ctx.userId)
      .order('created_at', { ascending: false })
      .limit(args.search ? RECIPE_SEARCH_POOL : limit);
    if (error) throw error;

    const rows = (data ?? []) as RawRecipeRow[];
    const recipes = (args.search ? rankByName(rows, args.search).slice(0, limit) : rows).map((r) => ({
      id: r.id,
      name: r.name,
      description: r.description,
      prep_time: r.prep_time,
      cook_time: r.cook_time,
      servings: r.servings,
      image_url: r.image_url,
      cuisine_category: r.cuisine_category,
      meal_type: r.meal_type,
      tags: r.tags,
    }));

    return { result: { recipes } };
  }
}

export class SearchRecipesHandler
  implements ToolHandler<SearchRecipesArgs, { recipes: RecipeSummaryView[] }>
{
  async execute(
    ctx: ToolExecutionContext,
    args: SearchRecipesArgs
  ): Promise<ToolExecutionResult<{ recipes: RecipeSummaryView[] }>> {
    const limit = args.limit ?? 10;
    // An exact ILIKE missed « byriani » and « fired rice » (iPhone 2026-11-07):
    // rank the user's library by name in memory, typos allowed.
    const { data, error } = await ctx.userClient
      .from('recipes')
      .select(
        'id, name, description, prep_time, cook_time, servings, image_url, cuisine_category, meal_type, tags'
      )
      .eq('user_id', ctx.userId)
      .limit(RECIPE_SEARCH_POOL);
    if (error) throw error;
    return { result: { recipes: rankByName((data ?? []) as RecipeSummaryView[], args.query).slice(0, limit) } };
  }
}

export interface RecipeUsingIngredientView extends RecipeSummaryView {
  /** The literal recipe_ingredients.ingredient_name row that matched. */
  matched_ingredient: string;
}

export class FindRecipesUsingIngredientHandler
  implements ToolHandler<FindRecipesUsingIngredientArgs, { recipes: RecipeUsingIngredientView[] }>
{
  async execute(
    ctx: ToolExecutionContext,
    args: FindRecipesUsingIngredientArgs
  ): Promise<ToolExecutionResult<{ recipes: RecipeUsingIngredientView[] }>> {
    const limit = args.limit ?? 12;

    // Path A — ingredient-name ilike (existing behaviour).
    // Path B — PRP-239 PR3: recipe_facets protein_family / protein_cut.
    // When both are present we use Path A (ingredient is more specific)
    // and then post-filter by facets so the LLM gets the intersection.
    if (args.ingredient) {
      const safe = args.ingredient.replace(/[%_]/g, '\\$&');
      const fetchTarget = Math.min(limit * 4, 200);
      const { data, error } = await ctx.userClient
        .from('recipe_ingredients')
        .select(
          'ingredient_name, recipes!inner(id, name, description, prep_time, cook_time, servings, image_url, cuisine_category, meal_type, tags, user_id, recipe_facets)',
        )
        .ilike('ingredient_name', `%${safe}%`)
        .limit(fetchTarget);
      if (error) throw error;

      const seen = new Map<string, RecipeUsingIngredientView>();
      for (const row of (data ?? []) as unknown as Array<{
        ingredient_name: string;
        recipes: {
          id: string;
          name: string;
          description: string | null;
          prep_time: number | null;
          cook_time: number | null;
          servings: number | null;
          image_url: string | null;
          cuisine_category: string | null;
          meal_type: string | null;
          tags: string[] | null;
          user_id: string;
          recipe_facets: Record<string, unknown> | null;
        };
      }>) {
        const r = row.recipes;
        if (!r || r.user_id !== ctx.userId) continue;
        if (seen.has(r.id)) continue;
        if (!matchesFacetFilters(r.recipe_facets, args)) continue;
        seen.set(r.id, {
          id: r.id,
          name: r.name,
          description: r.description,
          prep_time: r.prep_time,
          cook_time: r.cook_time,
          servings: r.servings,
          image_url: r.image_url,
          cuisine_category: r.cuisine_category,
          meal_type: r.meal_type,
          tags: r.tags,
          matched_ingredient: row.ingredient_name,
        });
        if (seen.size >= limit) break;
      }
      return { result: { recipes: Array.from(seen.values()) } };
    }

    // Path B: facet-only lookup. The schema's `.refine` already ensures
    // at least one of ingredient / protein_family is set, so we have a
    // family here. We add cut narrowing in-memory because Supabase REST
    // doesn't support arbitrary jsonb path queries on @> with multiple
    // criteria in a single call.
    const fetchTarget = Math.min(limit * 4, 200);
    const { data: recipes, error: rErr } = await ctx.userClient
      .from('recipes')
      .select('id, name, description, prep_time, cook_time, servings, image_url, cuisine_category, meal_type, tags, recipe_facets')
      .contains('recipe_facets', { protein_families: [args.protein_family] })
      .limit(fetchTarget);
    if (rErr) throw rErr;

    const out: RecipeUsingIngredientView[] = [];
    for (const r of (recipes ?? []) as unknown as Array<{
      id: string;
      name: string;
      description: string | null;
      prep_time: number | null;
      cook_time: number | null;
      servings: number | null;
      image_url: string | null;
      cuisine_category: string | null;
      meal_type: string | null;
      tags: string[] | null;
      recipe_facets: Record<string, unknown> | null;
    }>) {
      if (!matchesFacetFilters(r.recipe_facets, args)) continue;
      out.push({
        id: r.id,
        name: r.name,
        description: r.description,
        prep_time: r.prep_time,
        cook_time: r.cook_time,
        servings: r.servings,
        image_url: r.image_url,
        cuisine_category: r.cuisine_category,
        meal_type: r.meal_type,
        tags: r.tags,
        matched_ingredient: args.protein_family + (args.protein_cut ? `.${args.protein_cut}` : ''),
      });
      if (out.length >= limit) break;
    }
    return { result: { recipes: out } };
  }
}

/**
 * PRP-239 PR3 — check a recipe's recipe_facets against optional family /
 * cut narrowing. Recipes with no facets pass when no filter is set,
 * mirroring the UI's "unclassified recipes don't disappear" behaviour.
 */
function matchesFacetFilters(
  facets: Record<string, unknown> | null | undefined,
  args: { protein_family?: string; protein_cut?: string },
): boolean {
  if (!args.protein_family && !args.protein_cut) return true;
  const f = (facets ?? {}) as {
    protein_families?: unknown;
    protein_cuts?: unknown;
  };
  const fams = Array.isArray(f.protein_families) ? (f.protein_families as string[]) : [];
  const cuts = Array.isArray(f.protein_cuts) ? (f.protein_cuts as string[]) : [];
  if (args.protein_family && !fams.includes(args.protein_family)) return false;
  if (args.protein_cut && !cuts.includes(args.protein_cut)) return false;
  return true;
}

interface RawMealPlanEntry {
  id: string;
  day_of_week: number;
  meal_type: string;
  recipe_id: string | null;
  recipe_reference?: { id: string } | null;
  recipe_name: string | null;
  servings: number | null;
}
interface RawWeeklyMealPlan {
  id: string;
  user_id: string;
  week_start_date: string;
  meal_plan_entries: RawMealPlanEntry[] | null;
}

export class ReadMealPlanHandler
  implements ToolHandler<ReadMealPlanArgs, { entries: MealPlanEntryView[] }>
{
  async execute(
    ctx: ToolExecutionContext,
    args: ReadMealPlanArgs
  ): Promise<ToolExecutionResult<{ entries: MealPlanEntryView[] }>> {
    const { data, error } = await ctx.userClient
      .from('weekly_meal_plans')
      .select('id, user_id, week_start_date, meal_plan_entries(id, day_of_week, meal_type, recipe_id, recipe_reference, recipe_name, servings)')
      .eq('user_id', ctx.userId)
      .eq('week_start_date', args.week_start ?? calendarWeekStart(`${args.date}T12:00:00Z`))
      .maybeSingle();
    if (error) {
      // weekly_meal_plans may not exist in some envs (cf. types.augmented).
      // Surface as empty rather than failing the whole agent turn.
      return { result: { entries: [] } };
    }

    const plan = data as RawWeeklyMealPlan | null;
    const rawEntries = plan?.meal_plan_entries ?? [];
    const entries = rawEntries.map((e) => {
      const date = new Date(Date.parse(`${plan!.week_start_date}T12:00:00Z`) + e.day_of_week * 86_400_000).toISOString().slice(0, 10);
      return {
      id: e.id,
      week_start_date: plan!.week_start_date,
      date,
      weekday: planWeekdayOf(date),
      day_of_week: e.day_of_week,
      meal_type: e.meal_type,
      recipe_id: e.recipe_reference?.id ?? e.recipe_id,
      recipe_name: e.recipe_name,
      servings: e.servings,
    } satisfies MealPlanEntryView;
    });

    return { result: { entries } };
  }
}

export class FindCookableRecipesHandler
  implements ToolHandler<FindCookableArgs, { recipes: CookableRecipeView[] }>
{
  async execute(
    ctx: ToolExecutionContext,
    args: FindCookableArgs
  ): Promise<ToolExecutionResult<{ recipes: CookableRecipeView[] }>> {
    const result = await (ctx.recommendationEngine ?? new RecommendationEngine()).suggestForUser({
      userId: ctx.userId, userClient: ctx.userClient, memoryService: ctx.memoryService, eventWriter: ctx.eventWriter,
    }, { almostThreshold: args.max_missing_ingredients ?? 3, timeLimitMinutes:args.max_prep_time, limitPerBucket:20, includeRecentFallback:false,requestText:ctx.requestText });
    return { result: { recipes: [...result.cookable_now,...result.almost_cookable]
      .slice(0,20) } };
  }
}

// ---- Suggest recipes for context (3-bucket convenience tool) --------

export type SuggestRecipesResult = RecommendationResult & {
  /** The kind of dish the person asked for (« un gâteau »): the lists hold only that kind. */
  dish_type?: string;
};

/**
 * One-shot recipe suggestion. Thin wrapper around the
 * `RecommendationEngine` (PRP-226 PR2) — the engine handles the SQL
 * queries, the scoring + bucketing, and the explainable reasons. This
 * handler just adapts the assistant tool args to a
 * `RecommendationContext` and adapts the engine result back to the
 * legacy `SuggestRecipesResult` shape so the frontend (PRP-224 Sprint
 * 2) keeps working unchanged.
 *
 * PRP-226 PR2 also accepts the new args (`meal_type`, `goal`,
 * `servings`) introduced by PR1. Score parts and reasons are returned
 * as additional fields on each recipe — backward compatible with
 * `CookableRecipeView`.
 */
import { RecommendationEngine } from '../../recommendations/RecommendationEngine.js';
import type {
  RecommendationContext,
  RecommendationResult,
  RecommendedRecipeView,
} from '../../recommendations/types.js';

export class SuggestRecipesForContextHandler
  implements ToolHandler<SuggestRecipesForContextArgs, SuggestRecipesResult>
{
  private readonly engine: RecommendationEngine;

  constructor(engine?: RecommendationEngine) {
    this.engine = engine ?? new RecommendationEngine();
  }

  async execute(
    ctx: ToolExecutionContext,
    args: SuggestRecipesForContextArgs
  ): Promise<ToolExecutionResult<SuggestRecipesResult>> {
    const recommendationContext: RecommendationContext = {
      query: args.query,cuisine:args.cuisine,course:args.course,ingredient:args.ingredient,craving:args.craving,proteinFamily:args.protein_family,proteinCut:args.protein_cut,dietaryFlag:args.dietary_flag,
      mealType: args.meal_type,
      goal: args.goal,
      timeLimitMinutes: args.max_prep_time,
      servings: args.servings,
      almostThreshold: args.almost_threshold,
      limitPerBucket: args.limit_per_bucket,
      excludedIngredients: args.exclude_ingredients,
      // Used for this meal; the writer never stores the raw conversation.
      requestText: ctx.requestText,
    };

    // PRP-226 PR4 — prefer the shared engine + writer from the route
    // ctx so cache + audit run in production. Tests that don't inject
    // them fall back to the local engine and skip the audit log (PR2
    // behaviour preserved).
    const engine = ctx.recommendationEngine ?? this.engine;
    const result = await engine.suggestForUser(
      {
        userId: ctx.userId,
        userClient: ctx.userClient,
        eventWriter: ctx.eventWriter,
        memoryService: ctx.memoryService,
        conversationId: ctx.conversationId,
      },
      recommendationContext,
    );

    // « Un gâteau » is not answered by a mousse: only a dessert lookup keeps the kind asked (semaine.03).
    const kind = args.course === 'main' || args.course === 'starter' ? null : askedDishKind(ctx.requestText);
    return { result: kind ? onlyDishKind(result, kind) : result };
  }
}

// Re-export so callers depending on the engine's wider shape can opt
// into the score + reasons without breaking the legacy contract.
export type { RecommendedRecipeView };

// ---- Convenience registration helper --------------------------------

import { ToolHandlerRegistry } from './types.js';

export function registerReadHandlers(registry: ToolHandlerRegistry): void {
  registry.register('search_web_recipes',new SearchWebRecipesHandler());
  registry.register('read_recipe',new ReadRecipeHandler());
  registry.register('read_food_guidance',new ReadFoodGuidanceHandler());
  registry.register('read_inventory', new ReadInventoryHandler());
  registry.register('read_shopping_list', new ReadShoppingListHandler());
  registry.register('read_recent_recipes', new ReadRecentRecipesHandler());
  registry.register('read_meal_plan', new ReadMealPlanHandler());
  registry.register('search_recipes', new SearchRecipesHandler());
  registry.register('find_recipes_using_ingredient', new FindRecipesUsingIngredientHandler());
  registry.register('find_cookable_recipes', new FindCookableRecipesHandler());
  registry.register('suggest_recipes_for_context', new SuggestRecipesForContextHandler());
  registry.register('propose_week_plan', new ProposeWeekPlanHandler());
}
