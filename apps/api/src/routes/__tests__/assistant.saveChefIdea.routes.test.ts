/** PRP-239 PR-D, V11-07 — a chef idea the person reviewed becomes a recipe, and may take its week-plan slot. */
import express from 'express';
import request from 'supertest';
import { createAssistantAgentRouter } from '../assistant.agent.js';
import { clientFixture, USER } from '../../services/assistant/__fixtures__/memory.js';
import { StockCommandError, StockCommandService } from '../../services/stock/StockCommandService.js';
jest.mock('../../middleware/auth.middleware.js',()=>({createAuthMiddleware:()=>((req:express.Request,res:express.Response,next:express.NextFunction)=>req.user?.id ? next() : res.status(401).json({code:'UNAUTHORIZED'}))}));
jest.mock('../../middleware/userRateLimit.js',()=>({userRateLimit:()=>((_req:express.Request,_res:express.Response,next:express.NextFunction)=>next())}));
jest.mock('../../services/imports/index.js',()=>({}));
jest.mock('../../services/imports/SocialImportService.js',()=>({SocialImportService:jest.fn()}));
jest.mock('@vercel/functions',()=>({waitUntil:jest.fn()}));

const COMMAND = '11111111-1111-4111-8111-111111111111';
const RECIPE = '22222222-2222-4222-8222-222222222222';
const IDEA = {
  command_id: COMMAND, title: 'Nouilles thaïes aux gambas', servings: 2, minutes: 30,
  instructions: ['Prépare les nouilles.', 'Fais sauter les gambas.'],
  ingredients: [{ name: 'gambas crues', quantity: 300, unit: 'g' }, { name: 'coriandre', quantity: 0 }],
};

function setup({ authenticated = true } = {}) {
  const facets = jest.fn(async () => ({ error: null }));
  const userClient = { from: jest.fn(() => ({ update: jest.fn(() => ({ eq: facets })) })) };
  const app = express(); app.use(express.json());
  app.use((req, _res, next) => { if (authenticated) { req.user = { id: USER } as express.Request['user']; req.supabaseClient = userClient as never; } next(); });
  app.use('/assistant', createAssistantAgentRouter(clientFixture().client, { hmacSecret: 'x'.repeat(32), ai: { complete: jest.fn() } as never,
    transcriber: { model: 't', transcribe: jest.fn() } as never }));
  return { app, facets };
}
const save = (app: express.Express, body: unknown) => request(app).post('/assistant/save-chef-idea').send(body as object);

afterEach(() => jest.restoreAllMocks());

test('saves the reviewed idea with one idempotent save_recipe, and keeps its facets', async () => {
  const execute = jest.spyOn(StockCommandService.prototype, 'execute').mockResolvedValue({ recipe_id: RECIPE } as never);
  const { app, facets } = setup();

  const response = await save(app, IDEA).expect(200);

  expect(response.body.data).toMatchObject({ recipe_id: RECIPE });
  expect(response.body.data.menu).toBeUndefined();
  expect(execute).toHaveBeenCalledTimes(1);
  expect(execute).toHaveBeenCalledWith(USER, expect.objectContaining({ command_id: COMMAND, command_type: 'save_recipe', payload: {
    recipe: expect.objectContaining({ name: 'Nouilles thaïes aux gambas', instructions: '1. Prépare les nouilles.\n2. Fais sauter les gambas.',
      prep_time: 30, cook_time: 0, servings: 2, difficulty: 2, source_type: 'assistant_chef' }),
    ingredients: [expect.objectContaining({ ingredient_name: 'gambas crues', quantity: 300, unit: 'g' }),
      expect.objectContaining({ ingredient_name: 'coriandre', quantity: null })],
  } }));
  expect(facets).toHaveBeenCalledWith('id', RECIPE);
});

test('a pork ingredient is replaced before it is saved', async () => {
  const execute = jest.spyOn(StockCommandService.prototype, 'execute').mockResolvedValue({ recipe_id: RECIPE } as never);

  await save(setup().app, { ...IDEA, ingredients: [{ name: 'lardons', quantity: 100, unit: 'g' }] }).expect(200);

  const payload = (execute.mock.calls[0][1] as { payload: { ingredients: Array<{ ingredient_name: string }> } }).payload;
  expect(payload.ingredients[0].ingredient_name.toLowerCase()).not.toMatch(/^lardons$/);
});

test('with a slot, the recipe takes it through a menu command derived from the save, the same on a retry', async () => {
  const execute = jest.spyOn(StockCommandService.prototype, 'execute').mockResolvedValue({ recipe_id: RECIPE } as never);
  const { app } = setup();
  const body = { ...IDEA, slot: { date: '2026-12-09', meal_type: 'dinner' } };

  const response = await save(app, body).expect(200);
  await save(app, body).expect(200);

  expect(response.body.data).toMatchObject({ recipe_id: RECIPE, menu: 'planned' });
  const menuCalls = execute.mock.calls.filter(call => (call[1] as { command_type: string }).command_type === 'update_menu');
  expect(menuCalls).toHaveLength(2);
  expect(menuCalls[0][1]).toMatchObject({ payload: { operations: [{ op: 'set', date: '2026-12-09', meal_type: 'dinner',
    recipe: { id: RECIPE, source: 'recipes' }, servings: 2, expected_version: null }] } });
  const menuCommand = (menuCalls[0][1] as { command_id: string }).command_id;
  expect(menuCommand).not.toBe(COMMAND);
  expect((menuCalls[1][1] as { command_id: string }).command_id).toBe(menuCommand);
});

test('a slot taken since keeps the recipe and says so', async () => {
  jest.spyOn(StockCommandService.prototype, 'execute')
    .mockResolvedValueOnce({ recipe_id: RECIPE } as never)
    .mockRejectedValueOnce(new StockCommandError('MENU_CHANGED', 409));

  const response = await save(setup().app, { ...IDEA, slot: { date: '2026-12-09', meal_type: 'dinner' } }).expect(200);

  expect(response.body.data).toMatchObject({ recipe_id: RECIPE, menu: 'slot_taken' });
});

test('a refused save answers with its reason, and nothing goes on the menu', async () => {
  const execute = jest.spyOn(StockCommandService.prototype, 'execute').mockRejectedValue(new StockCommandError('IDEMPOTENCY_CONFLICT', 409));

  const response = await save(setup().app, { ...IDEA, slot: { date: '2026-12-09', meal_type: 'dinner' } }).expect(409);

  expect(response.body.code).toBe('IDEMPOTENCY_CONFLICT');
  expect(execute).toHaveBeenCalledTimes(1);
});

test('requires an account, a command id, servings and at least one ingredient', async () => {
  const execute = jest.spyOn(StockCommandService.prototype, 'execute');
  await save(setup({ authenticated: false }).app, IDEA).expect(401);
  const { app } = setup();
  await save(app, { ...IDEA, command_id: undefined }).expect(400);
  await save(app, { ...IDEA, servings: undefined }).expect(400);
  await save(app, { ...IDEA, ingredients: [] }).expect(400);
  expect(execute).not.toHaveBeenCalled();
});
