import express from 'express';
import request from 'supertest';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { createRecommendationsRouter } from '../recommendations.routes.js';
import { RecommendationEngine } from '../../services/recommendations/RecommendationEngine.js';
import { ProfileError } from '../../services/recommendations/NutritionProfileService.js';
import {FoodGuidanceService} from '../../services/recommendations/FoodGuidanceService.js';
import {buildFoodGuidance} from '@smart/shared';

jest.mock('../../middleware/userRateLimit.js', () => ({ userRateLimit: () => (_req: unknown, _res: unknown, next: () => void) => next() }));
const OWNER = '00000000-0000-4000-8000-000000000001';
const ID = '10000000-0000-4000-8000-000000000001';
const input = { recipe: { id: ID, source: 'user_recipes' }, servings: 2 };
function evidence() {
  return { reference: input.recipe, servings: 2, base_servings: 4, recipe_version: 'recipe-v1', profile_version: 1,
    stock_version: 'stock-v1', calculated_at: '2026-10-09T12:00:00Z', duration_minutes: null,
    constraints: { status: 'verify', findings: [], registry_version: 'test', limitations: [] },
    availability: { status: 'verify', missing: [], allocations: [], uncertainties: ['Quantité à vérifier.'], excluded_lots: [] },
    nutrition: { status: 'unavailable', coverage: 0, known_ingredients: 0, total_ingredients: 1,
      per_serving: { energyKcal: null, proteinG: null, fiberG: null }, sources: [], limitations: [] } };
}
function appFor(signedIn = true) {
  const userClient = { from: jest.fn(), rpc: jest.fn() } as unknown as SupabaseClient;
  const adminClient = { from: jest.fn(), rpc: jest.fn() } as unknown as SupabaseClient;
  const app = express(); app.use(express.json());
  app.use((req, _res, next) => { if (signedIn) { req.user = { id: OWNER } as User; req.supabaseClient = userClient; } next(); });
  app.use('/api/v1/recommendations', createRecommendationsRouter(adminClient as any));
  return { app, userClient, adminClient };
}
afterEach(() => jest.restoreAllMocks());
test('food guidance uses the authenticated owner and client, never a query-string owner or the admin client',async()=>{
 const read=jest.spyOn(FoodGuidanceService.prototype,'read').mockResolvedValue(buildFoodGuidance([]));
 await request(appFor(false).app).get('/api/v1/recommendations/food-guidance').expect(401);expect(read).not.toHaveBeenCalled();
 const {app,userClient,adminClient}=appFor();await request(app).get('/api/v1/recommendations/food-guidance?user_id=other').expect(200);
 expect(read).toHaveBeenCalledWith(OWNER,userClient);expect(adminClient.from).not.toHaveBeenCalled();
 read.mockRejectedValueOnce(new Error('private medical note'));
 const failed=await request(app).get('/api/v1/recommendations/food-guidance').expect(503);expect(JSON.stringify(failed.body)).not.toContain('private medical');
});
test('authentication and a strict concrete recipe contract are mandatory', async () => {
  const evaluate = jest.spyOn(RecommendationEngine.prototype, 'evaluateForUser').mockResolvedValue(evidence() as any);
  await request(appFor(false).app).post('/api/v1/recommendations/evaluate').send(input).expect(401);
  for (const body of [{ ...input, user_id: OWNER }, { ...input, recipe: { ...input.recipe, source: 'auto' } }, { ...input, servings: 0 }, { ...input, servings: 101 }]) {
    await request(appFor().app).post('/api/v1/recommendations/evaluate').send(body).expect(400);
  }
  expect(evaluate).not.toHaveBeenCalled();
});
test('evaluation receives the session owner and RLS client and returns versioned unknown values', async () => {
  const evaluate = jest.spyOn(RecommendationEngine.prototype, 'evaluateForUser').mockResolvedValue(evidence() as any);
  const { app, userClient, adminClient } = appFor();
  const result = await request(app).post('/api/v1/recommendations/evaluate').send(input).expect(200);
  expect(evaluate).toHaveBeenCalledWith({ userId: OWNER, userClient }, input);
  expect(result.body.data.nutrition.per_serving.energyKcal).toBeNull();
  expect(result.body.data.profile_version).toBe(1);
  expect(adminClient.from).not.toHaveBeenCalled(); expect(userClient.rpc).not.toHaveBeenCalled();
});
test('absence, database failure and malformed results stay distinct and do not leak diagnostics', async () => {
  const evaluate = jest.spyOn(RecommendationEngine.prototype, 'evaluateForUser');
  evaluate.mockRejectedValueOnce(new ProfileError('RECIPE_NOT_FOUND', 404));
  const missing = await request(appFor().app).post('/api/v1/recommendations/evaluate').send(input).expect(404);
  expect(missing.body.code).toBe('RECIPE_NOT_FOUND');
  evaluate.mockRejectedValueOnce(new Error('SQL diagnostic privé allergie lait'));
  const failed = await request(appFor().app).post('/api/v1/recommendations/evaluate').send(input).expect(503);
  expect(failed.body.code).toBe('RECIPE_EVALUATION_FAILED'); expect(JSON.stringify(failed.body)).not.toContain('diagnostic');
  evaluate.mockResolvedValueOnce({} as any);
  await request(appFor().app).post('/api/v1/recommendations/evaluate').send(input).expect(503);
});

test('library state and writes are authenticated, strictly validated and use the session client',async()=>{
 const {RecipeLifecycleService}=await import('../../services/recommendations/RecipeLifecycleService.js');
 const read=jest.spyOn(RecipeLifecycleService.prototype,'read').mockResolvedValue({recipes:[],eligibility:[]});
 const write=jest.spyOn(RecipeLifecycleService.prototype,'write').mockResolvedValue({ids:[input.recipe.id]});
 await request(appFor(false).app).get('/api/v1/recommendations/library-state').expect(401);
 await request(appFor(false).app).post('/api/v1/recommendations/library-events').send({commands:[]}).expect(401);
 const app=appFor();await request(app.app).get('/api/v1/recommendations/library-state?user_id=other').expect(200);
 expect(read).toHaveBeenCalledTimes(1);expect(app.adminClient.from).not.toHaveBeenCalled();
 await request(app.app).post('/api/v1/recommendations/library-events').send({user_id:OWNER,commands:[{id:input.recipe.id,recipe:input.recipe,action:'queue'}]}).expect(400);
 expect(write).not.toHaveBeenCalled();
 await request(app.app).post('/api/v1/recommendations/library-events').send({commands:[{id:input.recipe.id,recipe:input.recipe,action:'queue'}]}).expect(200);
 write.mockRejectedValueOnce(new Error('private database details'));
 const failed=await request(app.app).post('/api/v1/recommendations/library-events').send({commands:[{id:input.recipe.id,recipe:input.recipe,action:'queue'}]}).expect(503);
 expect(JSON.stringify(failed.body)).not.toContain('private database');
});

describe('V11-03 E1: recipe library read', () => {
  const pageOf = (patch: Record<string, unknown> = {}) => ({ items: [], total: 0, next_cursor: null, cuisines: [], calculated_at: '2026-12-07T12:00:00.000Z', ...patch });
  const previous = process.env.RECIPE_LIBRARY_SERVER_ENABLED;
  afterEach(() => { if (previous === undefined) delete process.env.RECIPE_LIBRARY_SERVER_ENABLED; else process.env.RECIPE_LIBRARY_SERVER_ENABLED = previous; });

  test('is authenticated, strictly validated and read with the session client only', async () => {
    const { RecipeLibraryService } = await import('../../services/recommendations/RecipeLibraryService.js');
    const page = jest.spyOn(RecipeLibraryService.prototype, 'page').mockResolvedValue(pageOf());
    await request(appFor(false).app).post('/api/v1/recommendations/library').send({}).expect(401);
    const { app, adminClient, userClient } = appFor();
    for (const body of [{ user_id: OWNER }, { max_minutes: 0 }, { meal: 'lunch' }, { protein: 'mixte' }, { diet: 'sans_porcin' }, { sort: 'stock' }, { sort: 'relevance' }, { q: 'x'.repeat(201) }]) {
      await request(app).post('/api/v1/recommendations/library').send(body).expect(400);
    }
    expect(page).not.toHaveBeenCalled();
    const result = await request(app).post('/api/v1/recommendations/library').send({ q: ' pâtes ', origin: 'favorites' }).expect(200);
    expect(result.body.data).toEqual(pageOf());
    expect(page).toHaveBeenCalledWith({ q: 'pâtes', origin: 'favorites' });
    expect(page.mock.instances[0]).toMatchObject({ client: userClient, owner: OWNER });
    expect(adminClient.from).not.toHaveBeenCalled();
  });

  test('passes the E2 facets and answers with the hidden recipes and the diet status', async () => {
    const { RecipeLibraryService } = await import('../../services/recommendations/RecipeLibraryService.js');
    const item = { reference: { source: 'recipes', id: '00000000-0000-4000-8000-000000000009' }, name: 'Soupe', image: null, image_origin: null,
      duration_minutes: null, servings: null, origin: 'mine', can_save: false, diet_status: 'verify' };
    const answer = pageOf({ items: [item], total: 1, hidden_unknown: { count: 2, by_facet: { time: 1, meal: 2 } } });
    const page = jest.spyOn(RecipeLibraryService.prototype, 'page').mockResolvedValue(answer as never);
    const facets = { max_minutes: 30, meal: 'main', difficulty: 'easy', protein: 'poulet', diet: 'vegetarien', include_unknown: true };
    const result = await request(appFor().app).post('/api/v1/recommendations/library').send(facets).expect(200);
    expect(page).toHaveBeenCalledWith({ origin: 'all', ...facets });
    expect(result.body.data).toEqual(answer);
  });

  test('keeps a stale cursor, a too large library and a failure distinct, without diagnostics', async () => {
    const { RecipeLibraryService } = await import('../../services/recommendations/RecipeLibraryService.js');
    const { RecipeLibraryCursorError } = await import('@smart/shared');
    const page = jest.spyOn(RecipeLibraryService.prototype, 'page');
    const { app } = appFor();
    page.mockRejectedValueOnce(new RecipeLibraryCursorError());
    expect((await request(app).post('/api/v1/recommendations/library').send({ cursor: 'old' }).expect(409)).body.code).toBe('LIBRARY_CURSOR_STALE');
    page.mockRejectedValueOnce(new ProfileError('LIBRARY_TOO_LARGE', 503));
    expect((await request(app).post('/api/v1/recommendations/library').send({}).expect(503)).body.code).toBe('LIBRARY_TOO_LARGE');
    page.mockRejectedValueOnce(new Error('private database details'));
    const failed = await request(app).post('/api/v1/recommendations/library').send({}).expect(503);
    expect(failed.body.code).toBe('LIBRARY_UNAVAILABLE');
    expect(JSON.stringify(failed.body)).not.toContain('private database');
    page.mockResolvedValueOnce({ ...pageOf(), total: -1 });
    expect((await request(app).post('/api/v1/recommendations/library').send({}).expect(503)).body.code).toBe('LIBRARY_UNAVAILABLE');
  });

  test('answers LIBRARY_DISABLED when the server read is switched off', async () => {
    const { RecipeLibraryService } = await import('../../services/recommendations/RecipeLibraryService.js');
    const page = jest.spyOn(RecipeLibraryService.prototype, 'page').mockResolvedValue(pageOf());
    process.env.RECIPE_LIBRARY_SERVER_ENABLED = 'false';
    expect((await request(appFor().app).post('/api/v1/recommendations/library').send({}).expect(503)).body.code).toBe('LIBRARY_DISABLED');
    expect(page).not.toHaveBeenCalled();
  });

  test('library state skips the profile constraints on request only', async () => {
    const { RecipeLifecycleService } = await import('../../services/recommendations/RecipeLifecycleService.js');
    const read = jest.spyOn(RecipeLifecycleService.prototype, 'read').mockResolvedValue({ recipes: [], eligibility: [] });
    const { app } = appFor();
    await request(app).get('/api/v1/recommendations/library-state?eligibility=false').expect(200);
    await request(app).get('/api/v1/recommendations/library-state').expect(200);
    expect(read.mock.calls).toEqual([[{ eligibility: false }], [{ eligibility: true }]]);
  });
});
