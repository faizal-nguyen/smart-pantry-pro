/**
 * Read-handler tests. Each handler is a thin wrapper around supabase-js
 * — we mock the builder to assert the right query shape and that the
 * flat output mirrors the SQL JOIN.
 */
import {
  ReadInventoryHandler,
  ReadShoppingListHandler,
  ReadRecentRecipesHandler,
  ReadMealPlanHandler,
  SearchRecipesHandler,
  FindRecipesUsingIngredientHandler,
  FindCookableRecipesHandler,
  SuggestRecipesForContextHandler,
} from '../read.js';
import type { ToolExecutionContext } from '../types.js';
import type { RecommendationEngine } from '../../../recommendations/RecommendationEngine.js';

const USER = '11111111-1111-1111-1111-111111111111';

interface QueryCall {
  table: string;
  columns: string;
  filters: Array<{ kind: string; col?: string; val?: unknown }>;
  orders: Array<{ col: string; ascending?: boolean }>;
  limit?: number;
}

function makeClient(plan: {
  routes: Record<
    string,
    { data?: unknown; error?: { message: string } | null; maybeSingle?: boolean }
  >;
}) {
  const calls: QueryCall[] = [];

  const builder = (table: string) => {
    let columns = '';
    const filters: QueryCall['filters'] = [];
    const orders: QueryCall['orders'] = [];
    let limitVal: number | undefined;

    const buildResolvedRoute = () => {
      const route=plan.routes[table];
      if (!Array.isArray(route?.data)) return route;
      if (table==='recipes') return { ...route,data:route.data.map((row:Record<string,unknown>)=>({ servings:2,...row })) };
      if (table==='inventory') return { ...route,data:route.data.map((row:Record<string,unknown>)=>({ expiry_date:'2099-01-01',date_kind:'best_before',quantity_quality:'measured',...row })) };
      return route;
    };

    const finalize = (asMaybeSingle = false) => {
      const route = buildResolvedRoute();
      calls.push({ table, columns, filters, orders, limit: limitVal });
      if (asMaybeSingle) {
        return Promise.resolve({
          data: Array.isArray(route?.data) ? (route.data[0] ?? null) : route?.data ?? null,
          error: route?.error ?? null,
        });
      }
      return Promise.resolve({ data: route?.data ?? [], error: route?.error ?? null });
    };

    const chain: any = {
      select(cols: string) {
        columns = cols;
        return chain;
      },
      eq(col: string, val: unknown) {
        filters.push({ kind: 'eq', col, val });
        return chain;
      },
      ilike(col: string, val: unknown) {
        filters.push({ kind: 'ilike', col, val });
        return chain;
      },
      gte(col: string, val: unknown) {
        filters.push({ kind: 'gte', col, val });
        return chain;
      },
      in(col: string, val: unknown) { filters.push({ kind: 'in', col, val }); return chain; },
      is(col: string, val: unknown) { filters.push({ kind: 'is', col, val }); return chain; },
      order(col: string, opts?: { ascending?: boolean; nullsFirst?: boolean }) {
        orders.push({ col, ascending: opts?.ascending });
        return chain;
      },
      limit(n: number) {
        limitVal = n;
        return chain;
      },
      maybeSingle() {
        return finalize(true);
      },
      // The handlers don't always end with a terminal — sometimes they
      // await the chain directly. Make the chain thenable so `await q`
      // resolves with finalize().
      then(resolve: (v: unknown) => unknown, reject?: (v: unknown) => unknown) {
        return finalize().then(resolve, reject);
      },
    };
    return chain;
  };

  return {
    client: {
      from: (table: string) => builder(table),
    },
    calls,
  };
}

function makeCtx(client: any): ToolExecutionContext {
  return {
    userId: USER,
    userClient: client,
    adminClient: {} as any,
    productResolver: {} as any,
  };
}

describe('ReadInventoryHandler', () => {
  it('returns flat inventory items joined with products', async () => {
    const { client, calls } = makeClient({
      routes: {
        inventory: {
          data: [
            {
              id: 'inv1',
              product_id: 'p1',
              quantity: 2,
              expiry_date: '2030-01-01',
              location: 'frigo',
              products: {
                id: 'p1',
                name: 'Tomate',
                category: 'fruits-legumes',
                unit_type: 'unit',
                image_url: null,
              },
            },
          ],
        },
      },
    });

    const handler = new ReadInventoryHandler();
    const result = await handler.execute(makeCtx(client), {});
    expect(result.result.items).toHaveLength(1);
    expect(result.result.items[0]).toMatchObject({
      id: 'inv1',
      product_name: 'Tomate',
      category: 'fruits-legumes',
      unit_type: 'unit',
      quantity: 2,
    });
    expect(calls[0].filters).toContainEqual({ kind: 'eq', col: 'user_id', val: USER });
  });

  it('matches search regardless of accents, case and plural', async () => {
    const row = (id: string, name: string) => ({ id, product_id: id, quantity: 1, expiry_date: null, location: null,
      products: { id, name, category: 'legumes', unit_type: 'kg', image_url: null } });
    const { client } = makeClient({ routes: { inventory: { data: [
      row('p1', 'Pomme de terre'), row('p2', 'Pommes de terre grenaille'), row('p3', 'Pomme'), row('p4', 'Tomate'),
    ] } } });
    const handler = new ReadInventoryHandler();
    const potatoes = await handler.execute(makeCtx(client), { search: 'pommes de terre' });
    expect(potatoes.result.items.map(i => i.id)).toEqual(['p1', 'p2']);
    const partial = await handler.execute(makeCtx(client), { search: 'TOM' });
    expect(partial.result.items.map(i => i.id)).toEqual(['p4']);
  });

  it('drops rows with NULL joined product (PostgREST filter exclusion)', async () => {
    const { client } = makeClient({
      routes: {
        inventory: {
          data: [
            {
              id: 'inv1',
              product_id: 'p1',
              quantity: 1,
              expiry_date: null,
              location: null,
              products: null,
            },
          ],
        },
      },
    });
    const result = await new ReadInventoryHandler().execute(makeCtx(client), {});
    expect(result.result.items).toHaveLength(0);
  });

  it('filters near_expiry_days client-side', async () => {
    const inDays = (n: number) => {
      const d = new Date();
      d.setUTCHours(0, 0, 0, 0);
      d.setUTCDate(d.getUTCDate() + n);
      return d.toISOString().slice(0, 10);
    };
    const { client } = makeClient({
      routes: {
        inventory: {
          data: [
            {
              id: 'a',
              product_id: 'p',
              quantity: 1,
              expiry_date: inDays(3),
              location: null,
              products: { id: 'p', name: 'soon', category: 'c', unit_type: 'u', image_url: null },
            },
            {
              id: 'b',
              product_id: 'p',
              quantity: 1,
              expiry_date: inDays(40),
              location: null,
              products: { id: 'p', name: 'late', category: 'c', unit_type: 'u', image_url: null },
            },
          ],
        },
      },
    });
    const result = await new ReadInventoryHandler().execute(makeCtx(client), {
      near_expiry_days: 7,
    });
    expect(result.result.items.map((i) => i.id)).toEqual(['a']);
  });
});

describe('ReadShoppingListHandler', () => {
  it('returns flat shopping items, filters by purchased', async () => {
    const { client, calls } = makeClient({
      routes: {
        shopping_list: {
          data: [
            {
              id: 's1',
              product_id: 'p',
              quantity: 1,
              is_purchased: false,
              priority: 1,
              estimated_price: null,
              store_section: null,
              products: { id: 'p', name: 'Lait', category: 'laitier', unit_type: 'L' },
            },
          ],
        },
      },
    });

    const result = await new ReadShoppingListHandler().execute(makeCtx(client), {
      purchased: false,
    });
    expect(result.result.items).toHaveLength(1);
    expect(result.result.items[0].product_name).toBe('Lait');
    expect(calls[0].filters).toContainEqual({
      kind: 'eq',
      col: 'is_purchased',
      val: false,
    });
  });
});

describe('ReadInventoryHandler (audit 2026-11-07)', () => {
  it('preserves uncertainty and conservation notes, and marks filtered inventories incomplete',async()=>{
    const {client}=makeClient({routes:{inventory:{data:[{id:'lot',product_id:'p',quantity:1,unit:'bouteille',expiry_date:null,location:'frigo',quantity_quality:'unknown',date_kind:'unknown',notes:'Conservation à vérifier : ouvert depuis une semaine.',products:{id:'p',name:'Lait concentré',unit_type:'ml'}}]}}});
    const all=await new ReadInventoryHandler().execute(makeCtx(client),{});
    expect(all.result.complete).toBe(true);
    expect(all.result.items[0]).toMatchObject({quantity_quality:'unknown',date_kind:'unknown',notes:'Conservation à vérifier : ouvert depuis une semaine.',unit_type:'bouteille'});
    expect((await new ReadInventoryHandler().execute(makeCtx(client),{search:'lait'})).result.complete).toBe(false);
  });
  it('flags rows already past their date, so « expire le 1er février » is not said in November', async () => {
    const day = (offset: number) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
    const row = (id: string, name: string, expiry: string) => ({ id, product_id: 'p-' + id, quantity: 1, unit: 'kg', expiry_date: expiry,
      location: null, products: { id: 'p-' + id, name, category: 'frais', unit_type: 'kg', image_url: null } });
    const { client } = makeClient({ routes: { inventory: { data: [row('a', 'Bouchée à garnir', day(-280)), row('b', 'Lait', day(2))] } } });
    const items = (await new ReadInventoryHandler().execute(makeCtx(client), { near_expiry_days: 7 })).result.items;
    expect(items.map(i => [i.product_name, i.expired])).toEqual(expect.arrayContaining([['Bouchée à garnir', true], ['Lait', false]]));
  });
  const lot = (id: string, name: string, expiry: string | null) => ({ id, product_id: 'p-' + id, quantity: 1, unit: 'kg', expiry_date: expiry,
    location: null, products: { id: 'p-' + id, name, category: 'frais', unit_type: 'kg', image_url: null } });
  it('« qu’est-ce qui périme bientôt ? » also names what is already past its date', async () => {
    const day = (offset: number) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
    const { client } = makeClient({ routes: { inventory: { data: [lot('a', 'Yaourt', day(-2)), lot('b', 'Lait', day(2)), lot('c', 'Riz', day(30))] } } });
    const result = await new ReadInventoryHandler().execute(makeCtx(client), { near_expiry_days: 3 });
    expect(result.result.items.map(i => i.product_name).sort()).toEqual(['Lait', 'Yaourt']);
  });
  it('a search looks beyond the 200 most recent rows', async () => {
    const { client, calls } = makeClient({ routes: { inventory: { data: [lot('a', 'Riz', null)] } } });
    await new ReadInventoryHandler().execute(makeCtx(client), { search: 'riz' });
    expect(JSON.stringify(calls)).toContain('1000');
  });
});

describe('ReadShoppingListHandler search', () => {
  it('« retire le lait »: search keeps the matching rows, accents and plurals aside', async () => {
    const row = (id: string, name: string) => ({ id, product_id: 'p-' + id, quantity: 1, is_purchased: false, priority: 1,
      estimated_price: null, store_section: null, products: { id: 'p-' + id, name, category: 'laitier', unit_type: 'L' } });
    const { client } = makeClient({ routes: { shopping_list: { data: [row('s1', 'Lait demi-écrémé'), row('s2', 'Pâtes'), row('s3', 'Laits de coco')] } } });
    const result = await new ReadShoppingListHandler().execute(makeCtx(client), { search: 'lait' });
    expect(result.result.items.map(i => i.id)).toEqual(['s1', 's3']);
    expect((await new ReadShoppingListHandler().execute(makeCtx(client), { search: 'pates' })).result.items.map(i => i.id)).toEqual(['s2']);
  });
});

describe('ReadRecentRecipesHandler', () => {
  it('orders by created_at DESC, applies limit', async () => {
    const { client, calls } = makeClient({
      routes: {
        recipes: {
          data: [
            {
              id: 'r1',
              name: 'Pasta',
              description: null,
              prep_time: 10,
              cook_time: 15,
              servings: 4,
              image_url: null,
              cuisine_category: 'italienne',
              meal_type: 'dinner',
              tags: [],
              created_at: '2026-05-08',
            },
          ],
        },
      },
    });
    const result = await new ReadRecentRecipesHandler().execute(makeCtx(client), { limit: 5 });
    expect(result.result.recipes[0].name).toBe('Pasta');
    expect(calls[0].limit).toBe(5);
    expect(calls[0].orders).toContainEqual({ col: 'created_at', ascending: false });
  });
});

describe('SearchRecipesHandler', () => {
  const recipe = (id: string, name: string) => ({ id, name, description: null, prep_time: 10, cook_time: 20, servings: 2, image_url: null,
    cuisine_category: null, meal_type: 'dinner', tags: [] });
  const book = [recipe('a', 'Lamb (Mutton) Biryani'), recipe('b', 'Kimchi Fried Rice'), recipe('c', 'Hibachi Fried Rice'),
    recipe('d', 'Pâtes carbonara'), recipe('e', 'Bœuf bourguignon'), recipe('f', 'Risotto aux champignons'), recipe('g', '50% Off Salad'),recipe('h','Soupe à l’oignon gratinée')];
  const search = async (query: string) => {
    const { client } = makeClient({ routes: { recipes: { data: book } } });
    return (await new SearchRecipesHandler().execute(makeCtx(client), { query })).result.recipes.map(r => r.name);
  };
  it('tolerates typos (iPhone 2026-11-07: « byriani », « fired rice »)', async () => {
    expect(await search('byriani')).toEqual(['Lamb (Mutton) Biryani']);
    expect((await search('fired rice')).sort()).toEqual(['Hibachi Fried Rice', 'Kimchi Fried Rice']);
  });
  it('ignores accents, case and œ, and keeps short words exact', async () => {
    expect(await search('boeuf')).toEqual(['Bœuf bourguignon']);
    expect(await search('CARBONARA')).toEqual(['Pâtes carbonara']);
    expect(await search('riz')).toEqual([]);
  });
  it('finds soupe aux oignons despite connecting words and plural inflections',async()=>{expect(await search('soupe aux oignons')).toEqual(['Soupe à l’oignon gratinée']);});
  it('treats % and _ as plain text', async () => {
    expect(await search('50% off')).toEqual(['50% Off Salad']);
  });
});

describe('FindRecipesUsingIngredientHandler', () => {
  it('targets recipe_ingredients with an ILIKE on the ingredient name', async () => {
    const { client, calls } = makeClient({ routes: { recipe_ingredients: { data: [] } } });
    await new FindRecipesUsingIngredientHandler().execute(makeCtx(client), {
      ingredient: 'cuisses de poulet',
    });
    expect(calls[0].table).toBe('recipe_ingredients');
    expect(calls[0].filters).toContainEqual({
      kind: 'ilike',
      col: 'ingredient_name',
      val: '%cuisses de poulet%',
    });
  });

  it('escapes ILIKE wildcards in the ingredient string', async () => {
    const { client, calls } = makeClient({ routes: { recipe_ingredients: { data: [] } } });
    await new FindRecipesUsingIngredientHandler().execute(makeCtx(client), {
      ingredient: '50%_garlic',
    });
    expect(calls[0].filters).toContainEqual({
      kind: 'ilike',
      col: 'ingredient_name',
      val: '%50\\%\\_garlic%',
    });
  });

  it('dedupes recipes that match via multiple ingredients and only keeps the calling user', async () => {
    const { client } = makeClient({
      routes: {
        recipe_ingredients: {
          data: [
            { ingredient_name: 'cuisses de poulet', recipes: { id: 'r1', name: 'Karaage', description: null, prep_time: 10, cook_time: 20, servings: 4, image_url: null, cuisine_category: 'Japonaise', meal_type: 'dinner', tags: [], user_id: USER } },
            // same recipe, second matching ingredient — should dedupe
            { ingredient_name: 'cuisses de poulet désossées', recipes: { id: 'r1', name: 'Karaage', description: null, prep_time: 10, cook_time: 20, servings: 4, image_url: null, cuisine_category: 'Japonaise', meal_type: 'dinner', tags: [], user_id: USER } },
            // different user — must be filtered out
            { ingredient_name: 'cuisses de poulet', recipes: { id: 'r2', name: 'Other user recipe', description: null, prep_time: 10, cook_time: 20, servings: 4, image_url: null, cuisine_category: null, meal_type: null, tags: [], user_id: 'other-user' } },
            { ingredient_name: 'cuisses de poulet', recipes: { id: 'r3', name: 'Coq au vin', description: null, prep_time: 30, cook_time: 60, servings: 4, image_url: null, cuisine_category: 'Française', meal_type: 'dinner', tags: [], user_id: USER } },
          ],
        },
      },
    });
    const result = await new FindRecipesUsingIngredientHandler().execute(makeCtx(client), {
      ingredient: 'cuisses de poulet',
    });
    expect(result.result.recipes).toHaveLength(2);
    expect(result.result.recipes.map((r) => r.id)).toEqual(['r1', 'r3']);
    expect(result.result.recipes[0].matched_ingredient).toBe('cuisses de poulet');
  });

  it('caps the output at the requested limit', async () => {
    const rows = Array.from({ length: 30 }, (_, i) => ({
      ingredient_name: 'tomate',
      recipes: { id: `r${i}`, name: `Recipe ${i}`, description: null, prep_time: 0, cook_time: 0, servings: 0, image_url: null, cuisine_category: null, meal_type: null, tags: [], user_id: USER },
    }));
    const { client } = makeClient({ routes: { recipe_ingredients: { data: rows } } });
    const result = await new FindRecipesUsingIngredientHandler().execute(makeCtx(client), {
      ingredient: 'tomate',
      limit: 5,
    });
    expect(result.result.recipes).toHaveLength(5);
  });
});

describe('ReadMealPlanHandler', () => {
  it('flattens nested meal_plan_entries into a single array', async () => {
    const { client } = makeClient({
      routes: {
        weekly_meal_plans: {
          data: {
            id: 'plan1',
            user_id: USER,
            week_start_date: '2026-05-04',
            meal_plan_entries: [
              { id: 'e1', day_of_week: 1, meal_type: 'dinner', recipe_id: 'r1', recipe_name: 'X', servings: 2 },
            ],
          },
        },
      },
    });
    const result = await new ReadMealPlanHandler().execute(makeCtx(client), {
      week_start: '2026-05-04',
    });
    expect(result.result.entries).toHaveLength(1);
    expect(result.result.entries[0]).toMatchObject({
      week_start_date: '2026-05-04',
      day_of_week: 1,
      meal_type: 'dinner',
      recipe_name: 'X',
    });
  });

  it('returns empty array when the table errors (defensive)', async () => {
    const { client } = makeClient({
      routes: { weekly_meal_plans: { data: null, error: { message: 'relation does not exist' } } },
    });
    const result = await new ReadMealPlanHandler().execute(makeCtx(client), {
      week_start: '2026-05-04',
    });
    expect(result.result.entries).toEqual([]);
  });
});

describe('FindCookableRecipesHandler', () => {
  it('returns recipes with unlinked essentials flagged (best-effort estimate)', async () => {
    const { client } = makeClient({
      routes: {
        recipes: {
          data: [
            {
              id: 'r-good',
              name: 'Tomate-mozza',
              prep_time: 10,
              cook_time: 0,
              image_url: null,
              recipe_ingredients: [
                {
                  id: 'i1',
                  ingredient_name: 'Tomate',
                  quantity: 2,
                  unit: 'g',
                  inventory_product_id: 'p-tomate',
                  is_essential: true,
                },
                {
                  id: 'i2',
                  ingredient_name: 'Mozzarella',
                  quantity: 100,
                  unit: 'g',
                  inventory_product_id: 'p-mozza',
                  is_essential: true,
                },
              ],
            },
            {
              id: 'r-legacy',
              name: 'Vieille recette',
              prep_time: 5,
              cook_time: 0,
              image_url: null,
              recipe_ingredients: [
                {
                  id: 'i3',
                  ingredient_name: 'Truc',
                  quantity: 1,
                  unit: 'g',
                  inventory_product_id: null,
                  is_essential: true,
                },
              ],
            },
          ],
        },
        inventory: {
          data: [
            { id: 'lot-' + 'p-tomate', product_id: 'p-tomate', quantity: 5, unit: 'g', stock_version: 0 },
            { id: 'lot-' + 'p-mozza', product_id: 'p-mozza', quantity: 200, unit: 'g', stock_version: 0 },
          ],
        },
      },
    });

    const result = await new FindCookableRecipesHandler().execute(makeCtx(client), {});
    expect(result.result.recipes).toHaveLength(2);
    // Fully cookable first (missing=0, unlinked=0).
    expect(result.result.recipes[0].id).toBe('r-good');
    expect(result.result.recipes[0].missing_count).toBe(0);
    expect(result.result.recipes[0].unlinked).toBe(false);
    expect(result.result.recipes[0].unlinked_count).toBe(0);
    // Legacy unlinked recipe surfaces with unlinked=true.
    expect(result.result.recipes[1].id).toBe('r-legacy');
    expect(result.result.recipes[1].missing_ingredients).toContain('Truc');
    expect(result.result.recipes[1].unlinked_count).toBe(0);
  });

  it('drops unlinked recipes when caller passes max_missing_ingredients=0', async () => {
    // Strict mode is still reachable explicitly — used by callers that
    // genuinely want "you have everything for sure".
    const { client } = makeClient({
      routes: {
        recipes: {
          data: [
            {
              id: 'r-legacy',
              name: 'Vieille recette',
              prep_time: 5,
              cook_time: 0,
              image_url: null,
              recipe_ingredients: [
                {
                  id: 'i3',
                  ingredient_name: 'Truc',
                  quantity: 1,
                  unit: 'g',
                  inventory_product_id: null,
                  is_essential: true,
                },
              ],
            },
          ],
        },
        inventory: { data: [] },
      },
    });

    const result = await new FindCookableRecipesHandler().execute(makeCtx(client), {
      max_missing_ingredients: 0,
    });
    expect(result.result.recipes).toHaveLength(0);
  });

  it('reports missing ingredients within max_missing_ingredients tolerance', async () => {
    const { client } = makeClient({
      routes: {
        recipes: {
          data: [
            {
              id: 'r1',
              name: 'Risotto',
              prep_time: 30,
              cook_time: 0,
              image_url: null,
              recipe_ingredients: [
                {
                  id: 'i1',
                  ingredient_name: 'Riz',
                  quantity: 200,
                  unit: 'g',
                  inventory_product_id: 'p-riz',
                  is_essential: true,
                },
                {
                  id: 'i2',
                  ingredient_name: 'Bouillon',
                  quantity: 1,
                  unit: 'g',
                  inventory_product_id: 'p-bouillon',
                  is_essential: true,
                },
              ],
            },
          ],
        },
        inventory: {
          data: [{ id: 'lot-' + 'p-riz', product_id: 'p-riz', quantity: 500, unit: 'g', stock_version: 0 }], // bouillon missing
        },
      },
    });

    // max_missing = 0 → excluded (1 missing > 0)
    const r0 = await new FindCookableRecipesHandler().execute(makeCtx(client), {
      max_missing_ingredients: 0,
    });
    expect(r0.result.recipes).toHaveLength(0);

    // Default (max_missing = 3) → included with missing_ingredients reported
    const { client: client2 } = makeClient({
      routes: {
        recipes: {
          data: [
            {
              id: 'r1',
              name: 'Risotto',
              prep_time: 30,
              cook_time: 0,
              image_url: null,
              recipe_ingredients: [
                {
                  id: 'i1',
                  ingredient_name: 'Riz',
                  quantity: 200,
                  unit: 'g',
                  inventory_product_id: 'p-riz',
                  is_essential: true,
                },
                {
                  id: 'i2',
                  ingredient_name: 'Bouillon',
                  quantity: 1,
                  unit: 'g',
                  inventory_product_id: 'p-bouillon',
                  is_essential: true,
                },
              ],
            },
          ],
        },
        inventory: { data: [{ id: 'lot-' + 'p-riz', product_id: 'p-riz', quantity: 500, unit: 'g', stock_version: 0 }] },
      },
    });
    const r1 = await new FindCookableRecipesHandler().execute(makeCtx(client2), {});
    expect(r1.result.recipes).toHaveLength(1);
    expect(r1.result.recipes[0].missing_ingredients).toEqual(['Bouillon']);
    expect(r1.result.recipes[0].missing_count).toBe(1);
    expect(r1.result.recipes[0].unlinked).toBe(false);
  });

  it('respects max_prep_time filter', async () => {
    const { client } = makeClient({
      routes: {
        recipes: {
          data: [
            {
              id: 'fast',
              name: 'Fast',
              prep_time: 5,
              cook_time: 0,
              image_url: null,
              recipe_ingredients: [
                { id: 'i', ingredient_name: 'X', quantity: 1, unit: 'g', inventory_product_id: 'p1', is_essential: true },
              ],
            },
            {
              id: 'slow',
              name: 'Slow',
              prep_time: 60,
              cook_time: 0,
              image_url: null,
              recipe_ingredients: [
                { id: 'j', ingredient_name: 'Y', quantity: 1, unit: 'g', inventory_product_id: 'p2', is_essential: true },
              ],
            },
          ],
        },
        inventory: {
          data: [
            { id: 'lot-' + 'p1', product_id: 'p1', quantity: 5, unit: 'g', stock_version: 0 },
            { id: 'lot-' + 'p2', product_id: 'p2', quantity: 5, unit: 'g', stock_version: 0 },
          ],
        },
      },
    });

    const result = await new FindCookableRecipesHandler().execute(makeCtx(client), {
      max_prep_time: 10,
    });
    expect(result.result.recipes.map((r) => r.id)).toEqual(['fast']);
  });
});

describe('SuggestRecipesForContextHandler', () => {
  const recipesPlan = {
    recipes: {
      data: [
        // r-now: fully cookable
        {
          id: 'r-now',
          name: 'Tomate-mozza',
          description: null,
          prep_time: 10,
          cook_time: 0,
          servings: 2,
          image_url: null,
          cuisine_category: 'italien',
          meal_type: 'dinner',
          tags: null,
          created_at: '2026-05-15T18:00:00Z',
          recipe_ingredients: [
            { id: 'i1', ingredient_name: 'Tomate', quantity: 2, unit: 'g', inventory_product_id: 'p-tomate', is_essential: true },
            { id: 'i2', ingredient_name: 'Mozzarella', quantity: 100, unit: 'g', inventory_product_id: 'p-mozza', is_essential: true },
          ],
        },
        // r-almost: 1 missing ingredient (linked, not in stock)
        {
          id: 'r-almost',
          name: 'Risotto',
          description: null,
          prep_time: 30,
          cook_time: 0,
          servings: 4,
          image_url: null,
          cuisine_category: null,
          meal_type: null,
          tags: null,
          created_at: '2026-05-14T18:00:00Z',
          recipe_ingredients: [
            { id: 'i3', ingredient_name: 'Riz', quantity: 200, unit: 'g', inventory_product_id: 'p-riz', is_essential: true },
            { id: 'i4', ingredient_name: 'Bouillon', quantity: 1, unit: 'g', inventory_product_id: 'p-bouillon', is_essential: true },
          ],
        },
        // r-legacy: unlinked essential, lands in almost (1 unknown ≤ 3)
        {
          id: 'r-legacy',
          name: 'Vieille recette',
          description: null,
          prep_time: 15,
          cook_time: 0,
          servings: 2,
          image_url: null,
          cuisine_category: null,
          meal_type: null,
          tags: null,
          created_at: '2026-05-13T18:00:00Z',
          recipe_ingredients: [
            { id: 'i5', ingredient_name: 'Truc', quantity: 1, unit: 'g', inventory_product_id: null, is_essential: true },
          ],
        },
        // r-noing: no essentials → only in recent_suggestions
        {
          id: 'r-noing',
          name: 'Pas d ingredients',
          description: null,
          prep_time: 5,
          cook_time: 0,
          servings: 1,
          image_url: null,
          cuisine_category: null,
          meal_type: null,
          tags: null,
          created_at: '2026-05-12T18:00:00Z',
          recipe_ingredients: [],
        },
      ],
    },
    inventory: {
      data: [
        { id: 'lot-' + 'p-tomate', product_id: 'p-tomate', quantity: 5, unit: 'g', stock_version: 0 },
        { id: 'lot-' + 'p-mozza', product_id: 'p-mozza', quantity: 200, unit: 'g', stock_version: 0 },
        { id: 'lot-' + 'p-riz', product_id: 'p-riz', quantity: 500, unit: 'g', stock_version: 0 },
      ],
    },
  };

  it('buckets recipes into cookable_now, almost_cookable, recent_suggestions', async () => {
    const { client } = makeClient({ routes: recipesPlan });
    const result = await new SuggestRecipesForContextHandler().execute(makeCtx(client), {});

    expect(result.result.cookable_now.map((r) => r.id)).toEqual(['r-now']);
    expect(result.result.cookable_now[0].missing_count).toBe(0);
    expect(result.result.cookable_now[0].unlinked_count).toBe(0);

    // r-almost (1 missing) and r-legacy (1 unlinked) both fit in almost.
    const almostIds = result.result.almost_cookable.map((r) => r.id).sort();
    expect(almostIds).toEqual(['r-almost', 'r-legacy']);

    // recent_suggestions excludes anything already in the cookable buckets.
    // Only r-noing remains.
    expect(result.result.verify_suggestions!.map(r=>r.id)).toEqual(['r-noing']);

    expect(result.result.total_user_recipes).toBe(4);
  });

  it('keeps only the kind of dish asked: a mousse does not answer « un gâteau » (blind spots 2026-12-08, semaine.03)', async () => {
    const mousse = { id: 'm', name: 'Mousse au chocolat', tags: ['dessert'] };
    const fondant = { id: 'f', name: 'Fondant au chocolat', tags: [] };
    const engine = { suggestForUser: jest.fn(async () => ({
      cookable_now: [], almost_cookable: [mousse, fondant], recent_suggestions: [], verify_suggestions: [], total_user_recipes: 2,
    })) } as unknown as RecommendationEngine;
    const ctx = { ...makeCtx({}), requestText: 'Je voudrais faire un gâteau cette semaine, tu as une recette ?' };
    const cake = await new SuggestRecipesForContextHandler(engine).execute(ctx, { course: 'dessert' });
    expect(cake.result.almost_cookable.map(r => r.id)).toEqual(['f']);
    expect(cake.result.dish_type).toBe('gâteau');

    const dessert = await new SuggestRecipesForContextHandler(engine).execute({ ...ctx, requestText: 'Un dessert ce soir ?' }, { course: 'dessert' });
    expect(dessert.result.almost_cookable.map(r => r.id)).toEqual(['m', 'f']);
    expect(dessert.result.dish_type).toBeUndefined();

    const main = await new SuggestRecipesForContextHandler(engine).execute({ ...ctx, requestText: 'Je fais une tarte demain ; ce soir, je mange quoi ?' }, { course: 'main' });
    expect(main.result.almost_cookable.map(r => r.id)).toEqual(['m', 'f']);
  });

  it('respects almost_threshold: tightening to 0 promotes only fully cookable', async () => {
    const { client } = makeClient({ routes: recipesPlan });
    const result = await new SuggestRecipesForContextHandler().execute(makeCtx(client), {
      almost_threshold: 0,
    });
    expect(result.result.cookable_now.map((r) => r.id)).toEqual(['r-now']);
    expect(result.result.almost_cookable).toHaveLength(0);
    // r-almost and r-legacy now fall through to recent_suggestions.
    const recentIds = result.result.recent_suggestions.map((r) => r.id).sort();
    expect(recentIds).toEqual(['r-almost','r-legacy']);
    expect(result.result.verify_suggestions!.map(r=>r.id)).toEqual(['r-noing']);
  });

  it('respects max_prep_time filter', async () => {
    const { client } = makeClient({ routes: recipesPlan });
    const result = await new SuggestRecipesForContextHandler().execute(makeCtx(client), {
      max_prep_time: 12,
    });
    // Only r-now (10) and r-noing (5) survive the prep filter.
    expect(result.result.cookable_now.map((r) => r.id)).toEqual(['r-now']);
    expect(result.result.almost_cookable).toHaveLength(0);
    expect(result.result.verify_suggestions!.map(r=>r.id)).toEqual(['r-noing']);
    expect(result.result.total_user_recipes).toBe(4);
  });

  it('limit_per_bucket caps each bucket independently', async () => {
    const manyRecipes = Array.from({ length: 8 }, (_, i) => ({
      id: `r-bulk-${i}`,
      name: `Recipe ${i}`,
      description: null,
      prep_time: 10,
      cook_time: 0,
      servings: 2,
      image_url: null,
      cuisine_category: null,
      meal_type: null,
      tags: null,
      created_at: `2026-05-${10 + i}T00:00:00Z`,
      recipe_ingredients: [
        { id: `i-${i}`, ingredient_name: 'Tomate', quantity: 1, unit: 'g', inventory_product_id: 'p-tomate', is_essential: true },
      ],
    }));
    const { client } = makeClient({
      routes: {
        recipes: { data: manyRecipes },
        inventory: { data: [{ id: 'lot-' + 'p-tomate', product_id: 'p-tomate', quantity: 100, unit: 'g', stock_version: 0 }] },
      },
    });
    const result = await new SuggestRecipesForContextHandler().execute(makeCtx(client), {
      limit_per_bucket: 3,
    });
    expect(result.result.cookable_now).toHaveLength(3);
  });

  it('exclude_ingredients leaves those recipes out for this request only', async () => {
    const tomato = { id: 'r-tomate', name: 'Salade', description: null, prep_time: 10, cook_time: 0, servings: 2, image_url: null,
      cuisine_category: null, meal_type: null, tags: null, created_at: '2026-05-10T00:00:00Z',
      recipe_ingredients: [{ id: 'i-t', ingredient_name: 'Tomate', quantity: 1, unit: 'g', inventory_product_id: 'p-tomate', is_essential: true }] };
    const { client } = makeClient({ routes: { recipes: { data: [tomato] },
      inventory: { data: [{ id: 'lot-p-tomate', product_id: 'p-tomate', quantity: 100, unit: 'g', stock_version: 0 }] } } });
    const result = await new SuggestRecipesForContextHandler().execute(makeCtx(client), { exclude_ingredients: ['tomates'] });
    expect(result.result.cookable_now).toHaveLength(0);
    expect(result.result.excluded_suggestions!.map((r) => r.id)).toEqual(['r-tomate']);
    expect(result.result.request_constraints).toEqual({ exclude_ingredients: ['tomates'], diets: [] });
  });

  // ---- PRP-226 PR1 regression — open question / fallback / args -------

  it('PRP-226 — answers with recent_suggestions when nothing cookable', async () => {
    // No inventory at all → cookable_now empty, almost_cookable also empty.
    // The user still has recipes, so recent_suggestions must surface them.
    const { client } = makeClient({
      routes: {
        recipes: {
          data: [
            {
              id: 'r-orphan',
              name: 'Orpheline',
              description: null,
              prep_time: 5,
              cook_time: 5,
              servings: 1,
              image_url: null,
              cuisine_category: null,
              meal_type: null,
              tags: null,
              created_at: '2026-05-10T00:00:00Z',
              recipe_ingredients: [],
            },
          ],
        },
        inventory: { data: [] },
      },
    });
    const result = await new SuggestRecipesForContextHandler().execute(makeCtx(client), {});
    expect(result.result.cookable_now).toHaveLength(0);
    expect(result.result.almost_cookable).toHaveLength(0);
    expect(result.result.verify_suggestions!.map(r=>r.id)).toEqual(['r-orphan']);
    expect(result.result.total_user_recipes).toBe(1);
  });

  it('PRP-226 — total_user_recipes is exposed so the LLM can phrase fallbacks', async () => {
    const { client } = makeClient({ routes: recipesPlan });
    const result = await new SuggestRecipesForContextHandler().execute(makeCtx(client), {});
    expect(result.result.total_user_recipes).toBe(4);
  });

  it('PRP-226 — handler accepts new meal_type/goal/servings args without crashing', async () => {
    // PR1 handler ignores these fields. We just guard against a Zod
    // schema rejection or runtime crash when the LLM passes them.
    const { client } = makeClient({ routes: recipesPlan });
    const result = await new SuggestRecipesForContextHandler().execute(makeCtx(client), {
      meal_type: 'dinner',
      goal: 'tonight',
      servings: 2,
    } as unknown as Parameters<SuggestRecipesForContextHandler['execute']>[1]);
    // Output shape unchanged.
    expect(result.result.cookable_now.map((r) => r.id)).toEqual(['r-now']);
  });

  it('PRP-226 — unlinked essentials stay in almost_cookable (not dropped silently)', async () => {
    // r-legacy has 1 unlinked essential ; with no inventory it must
    // surface in almost (unknown_count=1) rather than disappear.
    const { client } = makeClient({
      routes: {
        recipes: {
          data: [
            {
              id: 'r-legacy',
              name: 'Vieille recette',
              description: null,
              prep_time: 10,
              cook_time: 0,
              servings: 1,
              image_url: null,
              cuisine_category: null,
              meal_type: null,
              tags: null,
              created_at: '2026-05-13T00:00:00Z',
              recipe_ingredients: [
                { id: 'i1', ingredient_name: 'Truc', quantity: 1, unit: 'g', inventory_product_id: null, is_essential: true },
              ],
            },
          ],
        },
        inventory: { data: [] },
      },
    });
    const result = await new SuggestRecipesForContextHandler().execute(makeCtx(client), {});
    expect(result.result.almost_cookable.map((r) => r.id)).toEqual(['r-legacy']);
    expect(result.result.almost_cookable[0].missing_ingredients).toContain('Truc');
    expect(result.result.almost_cookable[0].unlinked_count).toBe(0);
  });

  it('PRP-226 — max_prep_time filter is honoured (engine extraction precondition)', async () => {
    const { client } = makeClient({ routes: recipesPlan });
    const result = await new SuggestRecipesForContextHandler().execute(makeCtx(client), {
      max_prep_time: 12,
    });
    // r-now (10 min) keeps ; r-almost (30 min) and r-legacy (15 min) drop.
    expect(result.result.cookable_now.map((r) => r.id)).toEqual(['r-now']);
    expect(result.result.almost_cookable.map((r) => r.id)).not.toContain('r-almost');
    expect(result.result.almost_cookable.map((r) => r.id)).not.toContain('r-legacy');
  });

  // ---- PRP-226 PR4 — event writer wiring ------------------------------

  it('PRP-226 PR4 — surfaces event_id from the writer in the handler result', async () => {
    const { client } = makeClient({ routes: recipesPlan });
    const calls = { recordEvent: 0, writeCache: 0, readCache: 0 };
    const eventWriter = {
      async readCache() {
        calls.readCache++;
        return { hit: null, expired: false };
      },
      async recordEvent() {
        calls.recordEvent++;
        return 'event-abc';
      },
      async writeCache() {
        calls.writeCache++;
      },
      async recordInteraction() {},
      async invalidateUserCache() {
        return 0;
      },
      async purgeExpired() {
        return 0;
      },
    };
    const ctx: ToolExecutionContext = {
      ...makeCtx(client),
      eventWriter: eventWriter as unknown as ToolExecutionContext['eventWriter'],
      conversationId: 'conv-1',
      requestText: 'Que cuisiner ce soir ?',
    };
    const result = await new SuggestRecipesForContextHandler().execute(ctx, {});
    expect(result.result.event_id).toBe('event-abc');
    expect(calls.readCache).toBe(1);
    expect(calls.recordEvent).toBe(1);
    expect(calls.writeCache).toBe(1);
  });

  it('V10-03 rejects an older cache contract and computes a new scoped result', async () => {
    const cached = {
      cookable_now: [
        {
          id: 'r-cached',
          name: 'From cache',
          prep_time: 5,
          cook_time: 0,
          total_essential: 1,
          linked_essential: 1,
          missing_count: 0,
          missing_ingredients: [],
          unlinked: false,
          unlinked_count: 0,
          score_total: 88,
          score_parts: {} as Record<string, number>,
          reasons: ['Tu as tout en stock'],
          suggested_actions: ['open_recipe'] as const,
        },
      ],
      almost_cookable: [],
      recent_suggestions: [],
      total_user_recipes: 1,
      event_id: 'event-old',
    };
    let recorded = 0;
    const eventWriter = {
      async readCache() {
        return { hit: { result: cached }, expired: false };
      },
      async recordEvent() {
        recorded++;
        return 'event-new';
      },
      async writeCache() {},
      async recordInteraction() {},
      async invalidateUserCache() {
        return 0;
      },
      async purgeExpired() {
        return 0;
      },
    };
    // Empty SQL routes — would surface as empty buckets if the engine
    // queried instead of short-circuiting on the cache.
    const { client } = makeClient({
      routes: { recipes: { data: [] }, inventory: { data: [] } },
    });
    const ctx: ToolExecutionContext = {
      ...makeCtx(client),
      eventWriter: eventWriter as unknown as ToolExecutionContext['eventWriter'],
    };
    const result = await new SuggestRecipesForContextHandler().execute(ctx, {});
    expect(result.result.cookable_now).toEqual([]);
    expect(result.result.event_id).toBe('event-new');
    // Cache hit MUST NOT emit a new event — the original one is still
    // authoritative ; double-logging would break the «event_id ↔
    // originating recommendation» linkage.
    expect(recorded).toBe(1);
  });
});
