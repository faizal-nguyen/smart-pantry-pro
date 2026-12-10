/**
 * PRP-226 PR2 — RecommendationEngine integration tests.
 *
 * Covers : bucket assignment, score ordering, recent fallback,
 * anti_waste goal boost, quick goal time filter, deterministic
 * output with fixed `now`, no LLM dependency.
 *
 * Mocks the Supabase client at the chain-builder level (pattern
 * mirroring `read.test.ts`).
 */

import { emptyNutritionProfile,recipeNutritionSignature } from '@smart/shared';
import type { SupabaseClient } from '@supabase/supabase-js';
import { MemoryService } from '../../assistant/MemoryService.js';
import { clientFixture, memory, policy } from '../../assistant/__fixtures__/memory.js';
import { RecommendationEngine } from '../RecommendationEngine.js';
import type { RecommendationContext } from '../types.js';

const USER = '11111111-1111-1111-1111-111111111111';
const NOW = new Date('2026-05-17T10:00:00Z');

function isoPlusDays(days: number): string {
  return new Date(NOW.getTime() + days * 24 * 60 * 60 * 1000).toISOString();
}

interface MockPlan {
  recipes: unknown[];
  inventory: unknown[];
  library?: unknown[];
  contextRevision?: number | null;
  profile?:unknown;
}

function makeClient(plan: MockPlan & { interactions?: unknown[] }) {
  const builder = (table: string) => {
    let data: unknown[] = [];
    if (table === 'recipes') data = plan.recipes;
    else if (table === 'inventory') data = plan.inventory;
    else if (table === 'recipe_interactions') data = plan.interactions ?? [];
    else if (table === 'user_recipes') data = plan.library ?? [];
    const chain: any = {
      select() {
        return chain;
      },
      eq() {
        return chain;
      },
      in() {
        return chain;
      },
      is() { return chain; },
      gte() {
        return chain;
      },
      ilike() {
        return chain;
      },
      order() {
        return chain;
      },
      limit() {
        return chain;
      },
      maybeSingle() { return Promise.resolve({ data: table==='nutrition_profiles' ? plan.profile ?? null : null,error:null }); },
      then(resolve: (v: unknown) => unknown, reject?: (v: unknown) => unknown) {
        return Promise.resolve({ data, error: null }).then(resolve, reject);
      },
    };
    return chain;
  };
  return {
    from: (table: string) => builder(table),
  };
}

function makeRecipe(opts: {
  id: string;
  name: string;
  prep?: number;
  cook?: number;
  mealType?: string | null;
  ings: Array<{ pid: string | null; qty?: number; name?: string }>;
  createdAt?: string;
}) {
  return {
    id: opts.id,
    name: opts.name,
    description: null,
    prep_time: opts.prep ?? 10,
    cook_time: opts.cook ?? 0,
    servings: 2,
    image_url: null,
    cuisine_category: null,
    meal_type: opts.mealType ?? null,
    tags: null,
    created_at: opts.createdAt ?? '2026-05-15T00:00:00Z',
    recipe_ingredients: opts.ings.map((i, idx) => ({
      id: `${opts.id}-i${idx}`,
      ingredient_name: i.name ?? `ing-${idx}`,
      quantity: i.qty ?? 1,
      unit: "g",
      inventory_product_id: i.pid,
      is_essential: true,
    })),
  };
}

function makeInvRow(pid: string, qty: number, expiry: string | null = null) {
  return { id: `lot-${pid}`, product_id: pid, quantity: qty, unit: "g", stock_version: 0, expiry_date: expiry ?? isoPlusDays(60), date_kind:'best_before',quantity_quality:'measured', products: null };
}
function documented(recipe:ReturnType<typeof makeRecipe>,protein:number,energy:number) {
  return {...recipe,nutrition_info:{schema_version:1,source:'ciqual2020',computed_at:'2026-05-01T00:00:00Z',
    ingredient_signature:recipeNutritionSignature(recipe.recipe_ingredients,recipe.servings),base_servings:recipe.servings,
    per_serving:{energyKcal:energy,proteinG:protein,fiberG:3},ingredients:recipe.recipe_ingredients.map(i=>({ingredient_name:i.ingredient_name,food_code:'1',food_name:'Référence fictive',weight_g:i.quantity})),
    missing_ingredients:[],assumptions:['Données fictives de test.'],reference_url:'https://ciqual.anses.fr'}};
}
test('a protein request keeps undocumented Rasam out of cookable suggestions',async()=>{
  const plain=makeRecipe({id:'rasam',name:'Rasam',ings:[{pid:'p',qty:1,name:'Tomate'}]});
  const protein=documented(makeRecipe({id:'protein',name:'Poulet',ings:[{pid:'p',qty:1,name:'Poulet'}]}),30,400);
  const low=documented(makeRecipe({id:'low',name:'Soupe',ings:[{pid:'p',qty:1,name:'Tomate'}]}),3,100);
  const {engine,ctx}=buildEngine({recipes:[plain,protein,low],inventory:[makeInvRow('p',100)]});
  const result=await engine.suggestForUser(ctx,{goal:'high_protein'});
  expect(result.cookable_now.map(r=>r.id)).toEqual(['protein']);
  expect(result.verify_suggestions.map(r=>r.id)).toEqual(expect.arrayContaining(['rasam','low']));
});
test('lighter dishes use documented energy per serving and unknown values stay unverified',async()=>{
  const rich=documented(makeRecipe({id:'rich',name:'Gratin',ings:[{pid:'p',qty:1,name:'Tomate'}]}),20,800);
  const light=documented(makeRecipe({id:'light',name:'Légumes',prep:40,ings:[{pid:'p',qty:1,name:'Tomate'}]}),10,250);
  const {engine,ctx}=buildEngine({recipes:[rich,light],inventory:[makeInvRow('p',100)]});
  const result=await engine.suggestForUser(ctx,{goal:'light'});
  expect(result.cookable_now.map(r=>r.id)).toEqual(['light','rich']);
  expect(result.cookable_now[0].goal_evidence).toMatchObject({status:'documented',value:250,unit:'kcal'});
});

function buildEngine(plan: MockPlan) {
  const client = makeClient(plan);
  return {
    engine: new RecommendationEngine(),
    ctx: {
      userId: USER,
      userClient: client as any,
      now: NOW,
    },
  };
}

describe('RecommendationEngine — bucket assignment', () => {
  it('retains customized library identity and checks kg/g for the requested portions', async () => {
    const { engine, ctx } = buildEngine({ recipes: [], inventory: [{ ...makeInvRow('p',.3), unit: 'kg' }], library: [{
      id: 'wrapper', user_id: USER, is_from_catalog: true, created_at: '', updated_at: '',
      catalog_recipe: { id: 'canonical', title: 'Base', servings: 4, created_at: '', updated_at: '' },
      custom_modifications: { title: 'Mon pain', servings_multiplier: 2, ingredients_override: [{ name: 'Farine', amount: '200', unit: 'g', inventory_product_id: 'p' }] },
    }] });
    const forFour = await engine.suggestForUser(ctx,{ servings: 4 });
    expect(forFour.cookable_now[0]).toMatchObject({ id: 'wrapper', name: 'Mon pain', servings: 4, missing_count: 0 });
    const forEight = await engine.suggestForUser(ctx,{ servings: 8 });
    expect(forEight.cookable_now).toHaveLength(0);
    expect(forEight.almost_cookable[0]).toMatchObject({ id: 'wrapper', missing_count: 1 });
  });
  it('never reuses a cookable result from an older stock context revision', async () => {
    const plan: MockPlan = { recipes: [makeRecipe({ id: 'recipe', name: 'Pain', ings: [{ pid: 'p', qty: 200 }] })], inventory: [makeInvRow('p',200)], contextRevision: 1 };
    const cache = new Map();
    const writer = { readCache: jest.fn(async (_userId: string,key: string) => ({ hit: cache.get(key) ?? null, expired: false })),
      writeCache: jest.fn(async (input: { cacheKey: string; payload: unknown }) => { cache.set(input.cacheKey,{ result: input.payload }); }),
      recordEvent: jest.fn(async () => 'event'),
    };
    const ctx = { userId: USER, userClient: makeClient(plan) as any, now: NOW, eventWriter: writer as any };
    const engine = new RecommendationEngine();
    expect((await engine.suggestForUser(ctx,{})).cookable_now).toHaveLength(1);
    plan.contextRevision = 2; plan.inventory = [makeInvRow('p',0)];
    expect((await engine.suggestForUser(ctx,{})).cookable_now).toHaveLength(0);
    const keys=writer.readCache.mock.calls.map(call=>call[1]);
    expect(keys.every(key=>key.startsWith('chef-evidence-v2:'))).toBe(true);
    expect(keys[0]).not.toBe(keys[1]);
    plan.contextRevision = null;
    expect((await engine.suggestForUser(ctx,{})).cookable_now).toHaveLength(0);
    expect(writer.readCache).toHaveBeenCalledTimes(3);
  });
  it('routes a fully cookable recipe into cookable_now', async () => {
    const { engine, ctx } = buildEngine({
      recipes: [
        makeRecipe({
          id: 'r-now',
          name: 'Tomate-mozza',
          ings: [
            { pid: 'p-tomate', qty: 2 },
            { pid: 'p-mozza', qty: 100 },
          ],
        }),
      ],
      inventory: [
        makeInvRow('p-tomate', 5),
        makeInvRow('p-mozza', 200),
      ],
    });
    const result = await engine.suggestForUser(ctx, {});
    expect(result.cookable_now.map((r) => r.id)).toEqual(['r-now']);
    expect(result.cookable_now[0].score_total).toBeGreaterThan(50);
    expect(result.cookable_now[0].reasons).toContain('Ingrédients présents dans ton stock pour les portions demandées.');
    expect(result.almost_cookable).toHaveLength(0);
  });

  it('routes a recipe with 1 missing ingredient into almost_cookable', async () => {
    const { engine, ctx } = buildEngine({
      recipes: [
        makeRecipe({
          id: 'r-almost',
          name: 'Risotto',
          ings: [
            { pid: 'p-riz', qty: 200, name: 'Riz' },
            { pid: 'p-bouillon', qty: 1, name: 'Bouillon' },
          ],
        }),
      ],
      inventory: [makeInvRow('p-riz', 500)],
    });
    const result = await engine.suggestForUser(ctx, {});
    expect(result.almost_cookable.map((r) => r.id)).toEqual(['r-almost']);
    expect(result.almost_cookable[0].missing_count).toBe(1);
    expect(result.almost_cookable[0].missing_ingredients).toEqual(['Bouillon']);
    expect(result.almost_cookable[0].reasons.some((r) => r.includes('acheter'))).toBe(true);
  });

  it('reports quantified ingredients without a matching product as missing', async () => {
    const { engine, ctx } = buildEngine({
      recipes: [
        makeRecipe({
          id: 'r-legacy',
          name: 'Vieille recette',
          ings: [{ pid: null, name: 'Truc' }],
        }),
      ],
      inventory: [],
    });
    const result = await engine.suggestForUser(ctx, {});
    expect(result.almost_cookable.map((r) => r.id)).toEqual(['r-legacy']);
    expect(result.almost_cookable[0].availability.missing[0]).toMatchObject({ reason:'NOT_IN_STOCK',ingredient_name:'Truc' });
    expect(result.almost_cookable[0].unlinked_count).toBe(0);
    expect(result.almost_cookable[0].reasons).toContain('1 ingrédient(s) à acheter.');
  });

  it('surfaces recipes without essentials only as requiring verification', async () => {
    const recipe = makeRecipe({ id: 'r-noing', name: 'Pas d ingredients', ings: [] });
    const { engine, ctx } = buildEngine({ recipes: [recipe], inventory: [] });
    const result = await engine.suggestForUser(ctx, {});
    expect(result.cookable_now).toHaveLength(0);
    expect(result.almost_cookable).toHaveLength(0);
    expect(result.verify_suggestions!.map(r=>r.id)).toEqual(['r-noing']);
  });
});

describe('V11-08 E0 — matériel non renseigné', () => {
  const withEquipment = (id: string, required: string[]) => ({
    ...makeRecipe({ id, name: `Recette ${id}`, ings: [{ pid: 'p-riz', qty: 100 }] }),
    required_equipment: required,
  });
  const profile = (equipment: string[]) => ({
    user_id: USER, version: 1, schema_version: 1, updated_at: NOW.toISOString(), origin: 'explicit',
    settings: { ...emptyNutritionProfile(), consent: true, equipment },
  });

  it('un profil sans matériel déclaré ne rend aucun appareil « manquant »', async () => {
    const { engine, ctx } = buildEngine({ recipes: [withEquipment('r-cuiseur', ['rice cooker'])], inventory: [makeInvRow('p-riz', 500)] });
    const result = await engine.suggestForUser(ctx, {});
    expect(result.cookable_now.map(r => r.id)).toEqual(['r-cuiseur']);
    expect(result.cookable_now[0].availability.uncertainties.join(' ')).not.toContain('Matériel manquant');
    expect(result.cookable_now[0].unavailable_criteria).toContain('equipment');
  });

  it('un appareil absent d’un matériel déclaré reste signalé', async () => {
    const { engine, ctx } = buildEngine({
      recipes: [withEquipment('r-cuiseur', ['rice cooker'])], inventory: [makeInvRow('p-riz', 500)], profile: profile(['four']),
    });
    const result = await engine.suggestForUser(ctx, {});
    expect(result.cookable_now).toHaveLength(0);
    const all = [...result.almost_cookable, ...(result.verify_suggestions ?? [])];
    expect(all.find(r => r.id === 'r-cuiseur')?.availability.uncertainties).toContain('Matériel manquant : rice cooker.');
  });

  it('un synonyme déclaré couvre l’appareil de la recette (référentiel partagé)', async () => {
    const { engine, ctx } = buildEngine({
      recipes: [withEquipment('r-cuiseur', ['rice cooker'])], inventory: [makeInvRow('p-riz', 500)], profile: profile(['Cuiseur à riz']),
    });
    const result = await engine.suggestForUser(ctx, {});
    expect(result.cookable_now.map(r => r.id)).toEqual(['r-cuiseur']);
  });

  it('un ustensile de base n’est jamais manquant ; un appareil non déclaré le reste', async () => {
    const { engine, ctx } = buildEngine({
      recipes: [withEquipment('r-base', ['plaque', 'casserole', 'poêle']), withEquipment('r-cocotte', ['plaque', 'cocotte'])],
      inventory: [makeInvRow('p-riz', 500)], profile: profile(['rice cooker']),
    });
    const result = await engine.suggestForUser(ctx, {});
    expect(result.cookable_now.map(r => r.id)).toEqual(['r-base']);
    const all = [...result.almost_cookable, ...(result.verify_suggestions ?? [])];
    expect(all.find(r => r.id === 'r-cocotte')?.availability.uncertainties).toContain('Matériel manquant : cocotte.');
  });
});

describe('V10-03C — observable memory taste effect', () => {
  const recipes = [
    { ...makeRecipe({ id:'r-mild',name:'A plat doux',ings:[{pid:'p-one',name:'Riz'}] }),tags:['doux'] },
    { ...makeRecipe({ id:'r-unknown',name:'B plat sans caractère renseigné',ings:[{pid:'p-one',name:'Riz'}] }),tags:null },
    { ...makeRecipe({ id:'r-spicy',name:'Z plat épicé',ings:[{pid:'p-one',name:'Riz'}] }),tags:['spicy'] },
  ];
  function setup() {
    const table={ data:[memory({user_id:USER})] };
    let current=policy({userId:USER,profileVersion:0});
    const db=clientFixture({assistant_memory_items:table});
    db.rpc.mockImplementation(async()=>({data:current,error:null}));
    const service=new MemoryService(db.client);
    const client=makeClient({recipes,inventory:[makeInvRow('p-one',10)]});
    return {table,setPolicy:(next:ReturnType<typeof policy>)=>{current=next;},
      ctx:{userId:USER,userClient:client as unknown as SupabaseClient,memoryService:service,now:NOW},engine:new RecommendationEngine()};
  }
  it('at identical stock/profile, confirmed spicy re-ranks documented recipes; unknown stays neutral; forget removes the effect',async()=>{
    const s=setup();const remembered=await s.engine.suggestForUser(s.ctx,{});
    expect(remembered.cookable_now.map(r=>r.id)).toEqual(['r-spicy','r-unknown','r-mild']);
    expect(remembered.cookable_now.find(r=>r.id==='r-unknown')!.score_parts.preferenceMatch).toBe(0);
    s.table.data=[memory({user_id:USER,status:'deleted',content:'',payload:null,version:2})];s.setPolicy(policy({userId:USER,revision:5,profileVersion:0}));
    const forgotten=await s.engine.suggestForUser(s.ctx,{});
    expect(forgotten.cookable_now.map(r=>r.id)).toEqual(['r-mild','r-unknown','r-spicy']);
    expect(forgotten.cookable_now.every(r=>r.score_parts.preferenceMatch===0)).toBe(true);
  });
  it('candidate and disabled memories cannot alter the ranking',async()=>{
    const s=setup();s.table.data=[memory({user_id:USER,status:'candidate',source:'assistant_inferred',approved_at:null})];
    expect((await s.engine.suggestForUser(s.ctx,{})).cookable_now[0].id).toBe('r-mild');
    s.table.data=[memory({user_id:USER})];s.setPolicy(policy({userId:USER,memoryEnabled:false,profileVersion:0}));
    expect((await s.engine.suggestForUser(s.ctx,{})).cookable_now[0].id).toBe('r-mild');
  });
  it('this evening mild overrides the meal, qualifies its reason and never replaces the durable taste',async()=>{
    const s=setup();const meal=await s.engine.suggestForUser(s.ctx,{requestText:'Ce soir, pas épicé'});
    expect(meal.cookable_now[0].id).toBe('r-mild');
    expect(meal.cookable_now[0].reasons.some(r=>r.includes('envie pour ce repas'))).toBe(true);
    expect(s.table.data[0].payload).toEqual({type:'taste',subject:'spiciness',value:'spicy'});
    expect((await s.engine.suggestForUser(s.ctx,{})).cookable_now[0].id).toBe('r-spicy');
  });
  it('a current allergy and the canonical allergy both exclude a recipe even when its taste is preferred',async()=>{
    const s=setup();const allergicRecipes=[{...recipes[2],recipe_ingredients:[{...recipes[2].recipe_ingredients[0],ingredient_name:'Cacahuètes'}]}];
    const settings={...emptyNutritionProfile(),consent:true,allergies:['cacahuètes']};
    const canonical=makeClient({recipes:allergicRecipes,inventory:[makeInvRow('p-one',10)],profile:{user_id:USER,version:1,schema_version:1,settings,updated_at:NOW.toISOString(),origin:'explicit'}});
    const result=await s.engine.suggestForUser({...s.ctx,userClient:canonical as unknown as SupabaseClient},{});
    expect(result.cookable_now).toHaveLength(0);expect(result.excluded_suggestions?.[0].id).toBe('r-spicy');
    const current=makeClient({recipes:allergicRecipes,inventory:[makeInvRow('p-one',10)]});
    const provisional=await s.engine.suggestForUser({...s.ctx,userClient:current as unknown as SupabaseClient},{requestText:'Je suis allergique aux cacahuètes'});
    expect(provisional.cookable_now).toHaveLength(0);expect(provisional.excluded_suggestions?.[0].id).toBe('r-spicy');
  });
});

describe('RecommendationEngine — anti_waste boost', () => {
  it('ranks an expiring recipe higher than an in-stock one when goal=anti_waste', async () => {
    const { engine, ctx } = buildEngine({
      recipes: [
        // Both fully cookable, but r-expire uses a near-expiry product.
        makeRecipe({
          id: 'r-stable',
          name: 'Stable',
          ings: [{ pid: 'p-stable', qty: 1, name: 'Conserve' }],
        }),
        makeRecipe({
          id: 'r-expire',
          name: 'Use it now',
          ings: [{ pid: 'p-expire', qty: 1, name: 'Yaourt' }],
        }),
      ],
      inventory: [
        makeInvRow('p-stable', 5, null),
        makeInvRow('p-expire', 5, isoPlusDays(1)),
      ],
    });
    const ctxGoal: RecommendationContext = { goal: 'anti_waste' };
    const result = await engine.suggestForUser(ctx, ctxGoal);
    expect(result.cookable_now[0].id).toBe('r-expire');
    expect(result.cookable_now[0].expiring_ingredients_used?.length).toBeGreaterThan(0);
  });
});

describe('RecommendationEngine — quick goal time filter', () => {
  it('drops recipes that exceed max_prep_time from every bucket', async () => {
    const { engine, ctx } = buildEngine({
      recipes: [
        makeRecipe({
          id: 'r-fast',
          name: 'Express',
          prep: 5,
          cook: 5,
          ings: [{ pid: 'p-1', qty: 1 }],
        }),
        makeRecipe({
          id: 'r-slow',
          name: 'Longue cuisson',
          prep: 30,
          cook: 60,
          ings: [{ pid: 'p-1', qty: 1 }],
        }),
      ],
      inventory: [makeInvRow('p-1', 10)],
    });
    const result = await engine.suggestForUser(ctx, { timeLimitMinutes: 20 });
    expect(result.cookable_now.map((r) => r.id)).toEqual(['r-fast']);
    expect(result.recent_suggestions.map((r) => r.id)).not.toContain('r-slow');
  });
});

describe('RecommendationEngine — determinism', () => {
  it('returns identical results across two calls with the same `now` and data', async () => {
    const plan = {
      recipes: [
        makeRecipe({
          id: 'r-a',
          name: 'Alpha',
          ings: [{ pid: 'p-1', qty: 1 }],
        }),
        makeRecipe({
          id: 'r-b',
          name: 'Beta',
          ings: [{ pid: 'p-2', qty: 1 }],
        }),
      ],
      inventory: [makeInvRow('p-1', 1), makeInvRow('p-2', 1)],
    };
    const { engine, ctx } = buildEngine(plan);
    const r1 = await engine.suggestForUser(ctx, {});
    const r2 = await engine.suggestForUser(ctx, {});
    expect(r1.cookable_now.map((r) => r.id)).toEqual(r2.cookable_now.map((r) => r.id));
    expect(r1.cookable_now[0].score_total).toBe(r2.cookable_now[0].score_total);
  });
});

describe('RecommendationEngine — buckets cap + total count', () => {
  it('respects limit_per_bucket and reports total_user_recipes', async () => {
    const recipes = Array.from({ length: 8 }, (_, i) =>
      makeRecipe({
        id: `r-${i}`,
        name: `Recette ${i}`,
        ings: [{ pid: 'p-1', qty: 1 }],
      }),
    );
    const { engine, ctx } = buildEngine({
      recipes,
      inventory: [makeInvRow('p-1', 100)],
    });
    const result = await engine.suggestForUser(ctx, { limitPerBucket: 3 });
    expect(result.cookable_now).toHaveLength(3);
    expect(result.total_user_recipes).toBe(8);
  });
});

describe('RecommendationEngine — suggested_actions', () => {
  it('includes add_missing_to_shopping when a recipe has missing ingredients', async () => {
    const { engine, ctx } = buildEngine({
      recipes: [
        makeRecipe({
          id: 'r-mix',
          name: 'Mix',
          ings: [
            { pid: 'p-1', qty: 1 },
            { pid: 'p-2', qty: 1, name: 'Bouillon' },
          ],
        }),
      ],
      inventory: [makeInvRow('p-1', 5)],
    });
    const result = await engine.suggestForUser(ctx, {});
    const actions = result.almost_cookable[0]?.suggested_actions ?? [];
    expect(actions).toContain('add_missing_to_shopping');
    expect(actions).toContain('open_recipe');
  });

  it('does not include add_missing_to_shopping when nothing is missing', async () => {
    const { engine, ctx } = buildEngine({
      recipes: [
        makeRecipe({ id: 'r-ok', name: 'OK', ings: [{ pid: 'p-1', qty: 1 }] }),
      ],
      inventory: [makeInvRow('p-1', 5)],
    });
    const result = await engine.suggestForUser(ctx, {});
    const actions = result.cookable_now[0]?.suggested_actions ?? [];
    expect(actions).not.toContain('add_missing_to_shopping');
  });
});

// ---- PRP-226 PR6 — PreferenceScorer V1 wiring ----------------------

describe('RecommendationEngine — explicit preference and feedback wiring', () => {
  function buildEngineWithMemories(opts: {
    recipes: unknown[];
    inventory: unknown[];
    interactions?: unknown[];
    memories?: Array<{
      id: string;
      kind: string;
      content: string;
      normalized_content?: string | null;
      sensitivity?: string;
      subject_type?: string | null;
      subject_id?: string | null;
    }>;
  }) {
    const client = makeClient({
      recipes: opts.recipes,
      inventory: opts.inventory,
      interactions: opts.interactions,
      profile:{ user_id:USER,version:1,schema_version:1,settings:{ ...emptyNutritionProfile(),consent:true,likedIngredients:(opts.memories ?? []).filter(item=>item.kind==='preference').map(item=>item.content),avoidedIngredients:(opts.memories ?? []).filter(item=>item.kind==='negative_preference').map(item=>item.content) },updated_at:NOW.toISOString(),origin:'explicit' },
    });
    const memoryService = {
      async readPolicySafe() { return { userId:USER,revision:4,memoryEnabled:true,saveHistory:true,shareProfile:false,profileVersion:1 }; },
      async modelMemories() { return []; },
    };
    return {
      engine: new RecommendationEngine(),
      ctx: {
        userId: USER,
        userClient: client as any,
        memoryService: memoryService as any,
        now: NOW,
      },
    };
  }

  it('positive preference re-ranks the matching recipe ahead of a neutral one', async () => {
    const { engine, ctx } = buildEngineWithMemories({
      recipes: [
        makeRecipe({ id: 'r-pasta', name: 'Pasta carbonara', ings: [{ pid:'p-pates',name:'Pasta' }] }),
        makeRecipe({ id: 'r-quinoa', name: 'Quinoa bowl', ings: [{ pid: 'p-quinoa' }] }),
      ],
      inventory: [makeInvRow('p-pates', 5), makeInvRow('p-quinoa', 5)],
      memories: [
        { id: 'm1', kind: 'preference', content: 'pasta' },
      ],
    });
    const result = await engine.suggestForUser(ctx, {});
    const ids = result.cookable_now.map((r) => r.id);
    expect(ids).toEqual(['r-pasta', 'r-quinoa']);
    const pasta = result.cookable_now[0];
    expect(pasta.score_parts.preferenceMatch).toBeGreaterThan(0);
    expect(pasta.reasons.some((r) => r.toLowerCase().includes('pasta'))).toBe(true);
  });

  it('negative_preference flips the ranking even when the recipe is cookable', async () => {
    const { engine, ctx } = buildEngineWithMemories({
      recipes: [
        makeRecipe({ id: 'r-fish', name: 'Saumon grillé', ings: [{ pid:'p-saumon',name:'Saumon' }] }),
        makeRecipe({ id: 'r-veg', name: 'Légumes rôtis', ings: [{ pid: 'p-leg' }] }),
      ],
      inventory: [makeInvRow('p-saumon', 5), makeInvRow('p-leg', 5)],
      memories: [
        { id: 'm1', kind: 'negative_preference', content: 'saumon' },
      ],
    });
    const result = await engine.suggestForUser(ctx, {});
    const ids = result.cookable_now.map((r) => r.id);
    expect(ids[0]).toBe('r-veg');
    const fish = result.cookable_now.find((r) => r.id === 'r-fish');
    expect(fish?.score_parts.preferenceMatch).toBeLessThan(0);
  });

  it('recent dismissed interaction penalises that specific recipe only', async () => {
    const { engine, ctx } = buildEngineWithMemories({
      recipes: [
        makeRecipe({ id: 'r-a', name: 'Recette A', ings: [{ pid: 'p-1' }] }),
        makeRecipe({ id: 'r-b', name: 'Recette B', ings: [{ pid: 'p-1' }] }),
      ],
      inventory: [makeInvRow('p-1', 10)],
      interactions: [
        {
          recipe_id: 'r-a',
          interaction_type: 'dismissed',feedback:'too_long',
          created_at: new Date(NOW.getTime() - 2 * 24 * 60 * 60 * 1000).toISOString(),
        },
      ],
    });
    const result = await engine.suggestForUser(ctx, {});
    const ids = result.cookable_now.map((r) => r.id);
    expect(ids[0]).toBe('r-b');
    const dismissed = result.cookable_now.find((r) => r.id === 'r-a');
    expect(dismissed?.score_parts.preferenceMatch).toBeLessThan(0);
  });

  it('engine still scores recipes when no memoryService is wired (PR2 path preserved)', async () => {
    // Same buildEngine shape as the existing PR2 tests — no
    // memoryService, no interactions. Preference must default to 0.
    const { engine, ctx } = buildEngine({
      recipes: [makeRecipe({ id: 'r-pasta', name: 'Pasta', ings: [{ pid: 'p-1' }] })],
      inventory: [makeInvRow('p-1', 5)],
    });
    const result = await engine.suggestForUser(ctx, {});
    expect(result.cookable_now[0].score_parts.preferenceMatch).toBe(0);
  });
});

test('course filters use classification rather than searching for generic course words in recipe titles', async()=>{
 const rows=[{...makeRecipe({id:'soup',name:'Parmentier',mealType:'snack',ings:[]}),tags:['entrée']},
 {...makeRecipe({id:'dessert',name:'Mousse chocolat',mealType:'snack',ings:[]}),tags:['dessert']},
 {...makeRecipe({id:'main',name:'Poulet',mealType:'dinner',ings:[]}),tags:['plat']}];
 for(const [course,id] of [['starter','soup'],['dessert','dessert'],['main','main']] as const){
 const {engine,ctx}=buildEngine({recipes:rows,inventory:[]});const result=await engine.suggestForUser(ctx,{course,mealType:'dinner'});
 const found=[...result.cookable_now,...result.almost_cookable,...result.verify_suggestions,...result.recent_suggestions];
 expect(found.map(r=>r.id)).toEqual([id]);
 }
});

// Home fix 2026-12-06: a recipe shown on a day before today ranks lower; one shown today keeps its rank,
// so the meal of the day does not change in the middle of the day.
const shownOn=(id:string,at:string)=>({recipe_id:id,recipe_reference:{id,source:'recipes'},interaction_type:'recommended',metadata:{library_lifecycle:true,action:'shown'},created_at:at});
test('actual recent exposure rotates equally feasible meals, while a sole feasible meal remains available',async()=>{
 const a=makeRecipe({id:'a',name:'A',ings:[{pid:'p',name:'Riz'}]}),b=makeRecipe({id:'b',name:'B',ings:[{pid:'p',name:'Riz'}]});
 const plan={recipes:[a,b],inventory:[{id:'lot',product_id:'p',quantity:100,unit:'g',stock_version:1,products:{name:'Riz'},expiry_date:'2026-06-01',date_kind:'best_before',quantity_quality:'measured'}],interactions:[shownOn('a','2026-05-16T18:00:00Z')]};
 const engine=new RecommendationEngine();
 const result=await engine.suggestForUser({userId:USER,userClient:makeClient(plan) as unknown as SupabaseClient,now:NOW},{limitPerBucket:1});
 expect(result.cookable_now[0].id).toBe('b');
 const only=await engine.suggestForUser({userId:USER,userClient:makeClient({...plan,recipes:[a]}) as unknown as SupabaseClient,now:NOW},{limitPerBucket:1});
 expect(only.cookable_now[0].id).toBe('a');
});
test('a recipe shown today keeps its rank all day; the exposure of a day before still counts behind it',async()=>{
 const a=makeRecipe({id:'a',name:'A',ings:[{pid:'p',name:'Riz'}]}),b=makeRecipe({id:'b',name:'B',ings:[{pid:'p',name:'Riz'}]});
 const lots=[{id:'lot',product_id:'p',quantity:100,unit:'g',stock_version:1,products:{name:'Riz'},expiry_date:'2026-06-01',date_kind:'best_before',quantity_quality:'measured'}];
 const engine=new RecommendationEngine();
 const run=async(interactions:unknown[])=>(await engine.suggestForUser({userId:USER,userClient:makeClient({recipes:[a,b],inventory:lots,interactions}) as unknown as SupabaseClient,now:NOW},{limitPerBucket:2})).cookable_now;
 // Shown this morning (Paris), just after midnight: the same order, no « déjà montrée » reason.
 const today=await run([shownOn('a','2026-05-17T08:00:00Z'),shownOn('a','2026-05-16T22:30:00Z')]);
 expect(today.map(r=>r.id)).toEqual(['a','b']);
 expect(today[0].reason_codes.map(r=>r.code)).not.toContain('VARIETY');
 // Shown today and yesterday evening: the latest exposure of a day before counts.
 const yesterday=await run([shownOn('a','2026-05-17T08:00:00Z'),shownOn('a','2026-05-16T21:30:00Z')]);
 expect(yesterday.map(r=>r.id)).toEqual(['b','a']);
 expect(yesterday[1].reason_codes.map(r=>r.code)).toContain('VARIETY');
 // A week ago: forgotten.
 expect((await run([shownOn('a','2026-05-10T08:00:00Z')])).map(r=>r.id)).toEqual(['a','b']);
});

// V11-01 E4a: the week proposal leaves out the recipes already on the week's menu, before the
// per-bucket limit; a catalogue recipe held through a personal one is left out under both identities.
describe('RecommendationEngine — excludeRecipeIds', () => {
  const library = [{
    id: 'wrapper', user_id: USER, is_from_catalog: true, created_at: '', updated_at: '',
    catalog_recipe: { id: 'canonical', title: 'Base', servings: 2, created_at: '', updated_at: '' },
    custom_modifications: { title: 'Mon pain', ingredients_override: [{ name: 'Farine', amount: '1', unit: 'g', inventory_product_id: 'p' }] },
  }];
  const recipes = Array.from({ length: 4 }, (_, index) => makeRecipe({ id: `r${index}`, name: `Recette ${index}`, ings: [{ pid: 'p', qty: 1 }] }));
  const proposed = (result: Awaited<ReturnType<RecommendationEngine['suggestForUser']>>) => [...result.cookable_now, ...result.almost_cookable].map(recipe => recipe.id);

  it('frees the places of the recipes it leaves out, by their id or their catalogue identity', async () => {
    const { engine, ctx } = buildEngine({ recipes, inventory: [makeInvRow('p', 1000)], library });
    const all = proposed(await engine.suggestForUser(ctx, { limitPerBucket: 20 }));
    expect(all).toEqual(expect.arrayContaining(['wrapper', 'r0', 'r1', 'r2', 'r3']));
    const excluded = [all.find(id => id !== 'wrapper')!, 'canonical'];
    const next = all.filter(id => id !== excluded[0] && id !== 'wrapper').slice(0, 2);
    const result = await engine.suggestForUser(ctx, { limitPerBucket: 2, excludeRecipeIds: excluded });
    expect(proposed(result)).toEqual(next);
  });
});

// Home fix 2026-12-07 (« on doit même être sur l'ensemble des recettes ») : the recipe of the day is no longer
// drawn among the three best ideas only. Every dish cookable for this meal takes its turn, the one shown least
// recently before today first, on every device; it stays the same all day.
describe('RecommendationEngine — the recipe of the day', () => {
  const at = (day: number) => new Date(NOW.getTime() + day * 86_400_000);
  // 11:00 in Paris on that day: before the 12:00 Paris of `at(day)`, so it is a « today » exposure there.
  const shownAt = (id: string, day: number) => shownOn(id, new Date(at(day).getTime() - 3_600_000).toISOString());
  const dish = (id: string, mealType: string | null = 'dinner') => makeRecipe({ id, name: `Plat ${id}`, mealType, ings: [{ pid: 'p', name: 'Riz' }] });
  const dishes = ['a', 'b', 'c', 'd', 'e'].map(id => dish(id));
  // Tomatoes dated within the week: Rasam has the best score every day, as on the iPhone.
  const rasam = makeRecipe({ id: 'rasam', name: 'Rasam', mealType: 'dinner', ings: [{ pid: 't', name: 'Tomate' }] });
  const stock = [makeInvRow('p', 1000), { ...makeInvRow('t', 1000, isoPlusDays(7)), products: { name: 'Tomate' } }];
  const suggest = async (day: number, { recipes = [rasam, ...dishes], interactions = [] as unknown[], input = {} as Partial<RecommendationContext> } = {}) =>
    new RecommendationEngine().suggestForUser(
      { userId: USER, userClient: makeClient({ recipes, inventory: stock, interactions }) as unknown as SupabaseClient, now: at(day) },
      { goal: 'tonight', mealType: 'dinner', limitPerBucket: 3, dailyPick: {}, ...input },
    );
  /** One pick a day, each shown that day, as the home records it. */
  const rotate = async (days: number, options: Parameters<typeof suggest>[1] = {}) => {
    const seen: string[] = [];
    let interactions = [...(options.interactions ?? [])];
    for (let day = 0; day < days; day++) {
      const id = (await suggest(day, { ...options, interactions })).daily_pick!.id;
      seen.push(id);
      interactions = [...interactions, shownAt(id, day)];
    }
    return { seen, interactions };
  };

  test('every cookable dish takes its turn, the best score included, before one comes back', async () => {
    expect((await suggest(0)).cookable_now.map(r => r.id)[0]).toBe('rasam');
    const { seen, interactions } = await rotate(6);
    expect(new Set(seen)).toEqual(new Set(['rasam', 'a', 'b', 'c', 'd', 'e']));
    // Day 7: the dish shown longest ago comes back.
    expect((await suggest(6, { interactions })).daily_pick!.id).toBe(seen[0]);
  });

  test('shown yesterday, it gives way, even with the best score', async () => {
    const pick = await suggest(1, { interactions: [shownAt('rasam', 0)], input: { limitPerBucket: 20 } });
    expect(pick.cookable_now.map(r => r.id)).toContain('rasam');
    expect(pick.daily_pick!.id).not.toBe('rasam');
  });

  test('the same all day: shown today, it stays; a dish cookable later in the day does not replace the one kept', async () => {
    const morning = (await suggest(0)).daily_pick!;
    expect((await suggest(0, { interactions: [shownAt(morning.id, 0)] })).daily_pick!.id).toBe(morning.id);
    // Day 7, every dish shown before: a dish never shown, cookable after shopping, would take the place.
    const { interactions } = await rotate(6);
    const seventh = (await suggest(6, { interactions })).daily_pick!.id;
    const recipes = [rasam, ...dishes, dish('new')];
    expect((await suggest(6, { interactions, recipes })).daily_pick!.id).toBe('new');
    expect((await suggest(6, { interactions, recipes, input: { dailyPick: { keep: `recipes:${seventh}` } } })).daily_pick!.id).toBe(seventh);
  });

  test('even when no exposure was recorded (offline), the recipe of the day changes from one day to the next', async () => {
    const picks = await Promise.all([0, 1, 2, 3].map(async day => (await suggest(day)).daily_pick!.id));
    expect(new Set(picks).size).toBeGreaterThan(1);
  });

  test('a kept dish that is no longer cookable, or put aside « pas ce soir », gives way', async () => {
    const morning = (await suggest(0)).daily_pick!;
    const keep = { dailyPick: { keep: `recipes:${morning.id}` } };
    const gone = await suggest(0, { recipes: [rasam, ...dishes].filter(r => r.id !== morning.id), input: keep });
    expect(gone.daily_pick!.id).not.toBe(morning.id);
    const notToday = { recipe_id: morning.id, recipe_reference: { id: morning.id, source: 'recipes' }, feedback: 'not_today', interaction_type: 'dismissed', created_at: new Date(at(0).getTime() - 3_600_000).toISOString() };
    expect((await suggest(0, { interactions: [notToday], input: keep })).daily_pick!.id).not.toBe(morning.id);
  });

  test('a dessert, a sauce or a breakfast is never the dish of the day while two dishes are cookable', async () => {
    const recipes = [dish('m1'), dish('m2', null), { ...dish('mousse', null), tags: ['dessert'] }, dish('sauce', 'sauce'), dish('crepes', 'breakfast')];
    // « Pour toi » asks without a meal type.
    const { seen } = await rotate(5, { recipes, input: { mealType: undefined } });
    expect(new Set(seen)).toEqual(new Set(['m1', 'm2']));
  });

  test('fewer than two cookable dishes: the best ideas take turns', async () => {
    const almost = (id: string) => makeRecipe({ id, name: `Presque ${id}`, mealType: 'dinner', ings: [{ pid: 'p', name: 'Riz' }, { pid: 'absent', name: 'Safran' }] });
    const { seen } = await rotate(3, { recipes: [dish('a'), almost('x'), almost('y')] });
    expect(new Set(seen)).toEqual(new Set(['a', 'x', 'y']));
  });

  test('nothing to cook: no recipe of the day; not asked (assistant, week menu): none computed', async () => {
    // Four ingredients to buy: neither cookable nor almost, only among the closest recipes.
    const far = makeRecipe({ id: 'z', name: 'Z', ings: ['Safran', 'Agneau', 'Yaourt', 'Cardamome'].map((name, index) => ({ pid: `absent${index}`, name })) });
    expect((await suggest(0, { recipes: [far] })).daily_pick).toBeNull();
    const plain = await new RecommendationEngine().suggestForUser({ userId: USER, userClient: makeClient({ recipes: [rasam, ...dishes], inventory: stock }) as unknown as SupabaseClient, now: NOW }, { goal: 'tonight' });
    expect(plain).not.toHaveProperty('daily_pick');
  });
});
