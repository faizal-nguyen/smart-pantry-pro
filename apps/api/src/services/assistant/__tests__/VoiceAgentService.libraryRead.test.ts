/**
 * Bench 2026-12-11: the chef sent the person to the card for the quantities, missed the Chicken Katsu Ramen searched
 * by cuisine, and announced dry chickpeas for tonight. The server reads the recipes found, puts the named dish first,
 * and has such a reply rewritten.
 */
import type { ContextBuilder } from '../ContextBuilder';
import { MemoryExtractor } from '../MemoryExtractor';
import type { MemoryService } from '../MemoryService';
import { policy as memoryPolicy } from '../__fixtures__/memory';
import type { AICompletionClient, AICompletionRequest } from '../../imports/RecipeExtractionService';
import { benchmarkConfig } from '../../ai/ModelConfig';
import type { ActionLogWriter } from '../ActionLogWriter';
import { ConfirmationTokenSigner } from '../ConfirmationTokenSigner';
import { DRY_PULSES_REWRITE_INSTRUCTION, dryPulsesRewriteInstruction } from '../dryPulsesGuard';
import { ToolHandlerRegistry, type ToolExecutionContext, type ToolHandler } from '../handlers/types';
import { ToolRegistry } from '../ToolRegistry';
import { VoiceAgentService } from '../VoiceAgentService';

const USER = '11111111-1111-1111-1111-111111111111';
const ctx = { userId: USER, userClient: {}, adminClient: {}, productResolver: {} } as unknown as ToolExecutionContext;
const TONIGHT = 'Qu’est ce que je peux manger ce soir ? Ou j’ai l’intégralité des ingrédients';
const RAMEN_REQUEST = 'Pour jeudi soir, j’ai envie de ramen';
const id = (n: number) => `22222222-0000-4000-8000-00000000000${n}`;
// Portions of the request (not of a private profile): the model may see them.
const view = (n: number, name: string) => ({ id: id(n), reference: { id: id(n), source: 'recipes' }, name, servings: 2, recipe_facts: { servings: 2 } });
const RASAM = view(1, 'Rasam');
const ROUGET = view(2, 'Filets de rouget sauce vierge');
const SALMON = view(3, 'Saumon laqué au soja et riz');
const BIBIMBAP = view(4, 'Bibimbap');
const RAMEN = view(5, 'Chicken Katsu Ramen');
const DRY = 'Curry de pois chiches pour deux, environ 40 min.\n- 150 g de pois chiches secs\n1. Fais tremper les pois chiches, puis cuis-les.';
const MEAL = 'Rasam sur riz basmati, pour deux, environ 35 min :\n- 2 c. à soupe de poudre de rasam\n1. Lance 150 g de riz.';
const usage = { prompt_tokens: 10, completion_tokens: 10 };
const empty = { pipeline_version: 3, profile_version: 0, cookable_now: [], almost_cookable: [], verify_suggestions: [], excluded_suggestions: [],
  recent_suggestions: [], request_constraints: { exclude_ingredients: [], diets: [] } };

const STOCK = { items: [{ name: 'Riz basmati' }, { name: 'Poudre de rasam' }] };

function setup(found: Record<string, unknown>, reply: (request: AICompletionRequest, index: number) => { content: string; tool_calls?: unknown[] },
  stock: Record<string, unknown> = STOCK) {
  const requests: AICompletionRequest[] = [];
  const ai: AICompletionClient = { complete: jest.fn(async (request: AICompletionRequest) => {
    requests.push(request);
    return { model: request.model, usage, ...reply(request, requests.length - 1) };
  }) } as unknown as AICompletionClient;
  const inventory = { execute: jest.fn(async () => ({ result: stock })) };
  const suggest = { execute: jest.fn(async () => ({ result: { ...empty, ...found } })) };
  const read = { execute: jest.fn(async (_ctx: unknown, args: { recipe_id: string; servings?: number }) => ({ result: {
    reference: { id: args.recipe_id, source: 'recipes' }, name: args.recipe_id === RAMEN.id ? RAMEN.name : RASAM.name, servings: args.servings,
    ingredients: [{ ingredient_name: 'Poudre de rasam', quantity: 2, unit: 'c. à soupe', is_essential: true }],
    instructions: ['Fais bouillir la poudre de rasam dans 50 cl d’eau.'] } })) };
  const registry = new ToolHandlerRegistry();
  registry.register('read_inventory', inventory as unknown as ToolHandler);
  registry.register('suggest_recipes_for_context', suggest as unknown as ToolHandler);
  registry.register('read_recipe', read as unknown as ToolHandler);
  registry.register('search_recipes', { execute: async () => ({ result: { recipes: [{ id: RASAM.id, name: RASAM.name, servings: 4 }] } }) } as unknown as ToolHandler);
  const writer = { insertPlanned: async (row: Record<string, unknown>) => ({ id: 'log', ...row }), markExecuted: async () => undefined,
    markFailed: async () => undefined, findByAudioSha: async () => null } as unknown as ActionLogWriter;
  const p = memoryPolicy({ userId: USER, saveHistory: false });
  const service = new VoiceAgentService(ai, { transcribe: async () => { throw new Error('no voice'); } } as never, new ToolRegistry(), registry, writer,
    new ConfirmationTokenSigner('a'.repeat(64)), { modelConfig: benchmarkConfig('luna'), memoryService: { readPolicySafe: async () => p } as unknown as MemoryService,
      memoryExtractor: new MemoryExtractor(), contextBuilder: { build: async () => ({ policy: null, combinedText: '' }) } as unknown as ContextBuilder });
  return { service, requests, suggest, read };
}

const input = { userId: USER, clientRequestId: '22222222-2222-4222-8222-222222222222', source: 'text' as const };
const lookupOnce = (call: string) => (request: AICompletionRequest, index: number) => index === 0 && request.tools?.length
  ? { content: '', tool_calls: [{ id: 'lookup', name: 'suggest_recipes_for_context', arguments: call }] } : { content: MEAL };
const receipts = (request: AICompletionRequest) => request.messages.filter(message => String(message.content).startsWith('J\'ai déjà exécuté'))
  .map(message => String(message.content)).join('\n');

describe('the library recipes a meal request found are read by the server (bench 2026-12-11)', () => {
  test('a stock meal reads the recipe the stock covers, at the household portions, and the reply is written from it', async () => {
    const { service, requests, read } = setup({ cookable_now: [RASAM], almost_cookable: [ROUGET] }, lookupOnce('{}'));

    const response = await service.handleRequest({ ...input, text: TONIGHT }, ctx);

    expect(read.execute).toHaveBeenCalledTimes(1);
    expect(read.execute.mock.calls[0][1]).toEqual({ recipe_id: RASAM.id, source: 'recipes', servings: 2 });
    expect(receipts(requests[requests.length - 1])).toContain('Fais bouillir la poudre de rasam');
    expect(response.message).toBe(MEAL);
  });

  test('a dish the request names is listed first, reaches the model and is read first', async () => {
    const { service, requests, read } = setup({ almost_cookable: [SALMON], recent_suggestions: [BIBIMBAP, RAMEN] },
      lookupOnce('{"cuisine":"japonaise"}'));

    const response = await service.handleRequest({ ...input, text: RAMEN_REQUEST }, ctx);

    const lookup = response.actions_executed.find(action => action.tool === 'suggest_recipes_for_context')?.result as Record<string, unknown[]>;
    expect(lookup.recent_suggestions[0]).toEqual(expect.objectContaining({ name: 'Chicken Katsu Ramen', requested_dish: true }));
    expect(read.execute.mock.calls[0][1]).toEqual(expect.objectContaining({ recipe_id: RAMEN.id }));
    expect(receipts(requests[requests.length - 1])).toContain('Chicken Katsu Ramen');
  });

  test('private portions stay on the cards: nothing is read, the card reply path is left as it was', async () => {
    const { service, read } = setup({ cookable_now: [{ ...RASAM, servings: 4 }] }, lookupOnce('{}'));

    await service.handleRequest({ ...input, text: TONIGHT }, ctx);

    expect(read.execute).not.toHaveBeenCalled();
  });

  test('a saved dish found by name is read, so its quantities are the card’s (bench 2026-12-11, plat.01)', async () => {
    const { service, requests, read } = setup({}, (request, index) => index === 0 && request.tools?.length
      ? { content: '', tool_calls: [{ id: 'search', name: 'search_recipes', arguments: '{"query":"rasam"}' }] } : { content: MEAL });

    await service.handleRequest({ ...input, text: 'Comment je fais mon rasam ?' }, ctx);

    expect(read.execute).toHaveBeenCalledTimes(1);
    expect(read.execute.mock.calls[0][1]).toEqual({ recipe_id: RASAM.id, source: 'recipes' });
    expect(receipts(requests[requests.length - 1])).toContain('Fais bouillir la poudre de rasam');
  });

  test('without a library match, nothing is read', async () => {
    const { service, read } = setup({}, lookupOnce('{}'));

    await service.handleRequest({ ...input, text: TONIGHT }, ctx);

    expect(read.execute).not.toHaveBeenCalled();
  });
});

describe('dry chickpeas announced for tonight are rewritten under the rule on the announced time (owner, 2026-12-11)', () => {
  const REWRITES = [DRY_PULSES_REWRITE_INSTRUCTION, dryPulsesRewriteInstruction(true)];
  const rewriting = (request: AICompletionRequest, index: number) => {
    if (index === 0 && request.tools?.length) return { content: '', tool_calls: [{ id: 'lookup', name: 'suggest_recipes_for_context', arguments: '{}' }] };
    const last = request.messages[request.messages.length - 1];
    return { content: REWRITES.includes(String(last.content)) ? MEAL : DRY };
  };
  const rewritten = (requests: AICompletionRequest[]) => requests.some(request => request.messages.some(message => REWRITES.includes(String(message.content))));

  test('a meal for tonight with dry chickpeas is rewritten once, from what it was written with', async () => {
    const { service, requests } = setup({}, rewriting);

    const response = await service.handleRequest({ ...input, text: TONIGHT }, ctx);

    const rewrite = requests[requests.length - 1];
    expect(rewrite.messages.slice(-2)).toEqual([{ role: 'assistant', content: DRY }, { role: 'user', content: DRY_PULSES_REWRITE_INSTRUCTION }]);
    expect(response.message).toBe(MEAL);
  });

  // Bench 2026-12-11, repas.16: the rewrite under the rule alone dropped the person's wish without a word.
  test('chickpeas the person asked for tonight get the rewrite that says why and offers to soak them for tomorrow', async () => {
    const { service, requests } = setup({}, rewriting);

    const response = await service.handleRequest({ ...input, text: 'J’ai envie d’un curry de pois chiches ce soir, avec ce que j’ai' }, ctx);

    const rewrite = requests[requests.length - 1];
    expect(rewrite.messages.slice(-2)).toEqual([{ role: 'assistant', content: DRY }, { role: 'user', content: dryPulsesRewriteInstruction(true) }]);
    expect(response.message).toBe(MEAL);
  });

  // Bench 2026-12-11, repas.16 (two passes in four): « avec ce que j'ai », a stock of dry chickpeas only, and a curry of cooked ones.
  describe('cooked chickpeas the stock does not hold, for a curry asked from the stock alone', () => {
    const COOKED = 'Curry de pois chiches pour deux, environ 40 min : il te faut 250 g de pois chiches déjà cuits et 150 g de riz basmati.';
    const ASKED = 'J’ai envie d’un curry de pois chiches ce soir, avec ce que j’ai';
    const row = (product_name: string, quantity: number) => ({ product_name, quantity, expired: false });
    const cooking = (request: AICompletionRequest, index: number) => {
      // The server reads the stock itself before a meal from the stock; the model then looks up recipes.
      if (index === 0 && request.tools?.length) return { content: '', tool_calls: [{ id: 'lookup', name: 'suggest_recipes_for_context', arguments: '{}' }] };
      return { content: REWRITES.includes(String(request.messages[request.messages.length - 1].content)) ? MEAL : COOKED };
    };

    test('a stock of dry ones only: the reply is rewritten with the note the owner validated', async () => {
      const { service, requests } = setup({}, cooking, { complete: true, items: [row('Pois chiches secs', 500), row('Riz basmati', 1000)] });

      const response = await service.handleRequest({ ...input, text: ASKED }, ctx);

      expect(requests[requests.length - 1].messages.slice(-1)).toEqual([{ role: 'user', content: dryPulsesRewriteInstruction(true) }]);
      expect(response.message).toBe(MEAL);
    });

    test('canned ones in the stock, or no « avec ce que j’ai »: the reply is kept', async () => {
      const canned = setup({}, cooking, { complete: true, items: [row('Pois chiches secs', 500), row('Pois chiches en conserve', 2)] });
      expect((await canned.service.handleRequest({ ...input, text: ASKED }, ctx)).message).toBe(COOKED);
      expect(rewritten(canned.requests)).toBe(false);

      const shopping = setup({}, cooking, { complete: true, items: [row('Pois chiches secs', 500)] });
      expect((await shopping.service.handleRequest({ ...input, text: 'J’ai envie d’un curry de pois chiches ce soir' }, ctx)).message).toBe(COOKED);
      expect(rewritten(shopping.requests)).toBe(false);
    });
  });

  test('a meal for the dinner, without « ce soir », is for today', async () => {
    const { service, requests } = setup({}, rewriting);

    const response = await service.handleRequest({ ...input, text: 'Un curry de pois chiches pour le dîner ?' }, ctx);

    expect(requests[requests.length - 1].messages.slice(-1)).toEqual([{ role: 'user', content: dryPulsesRewriteInstruction(true) }]);
    expect(response.message).toBe(MEAL);
  });

  test('a meal from the stock for another day keeps its soaking', async () => {
    const { service, requests } = setup({}, rewriting);

    const response = await service.handleRequest({ ...input, text: 'Avec ce que j’ai, une idée de repas pour samedi ?' }, ctx);

    expect(rewritten(requests)).toBe(false);
    expect(response.message).toBe(DRY);
  });

  test('a meal for another day keeps its soaking', async () => {
    const { service, requests } = setup({}, rewriting);

    const response = await service.handleRequest({ ...input, text: 'Un curry de pois chiches pour samedi, tu me le détailles ?' }, ctx);

    expect(rewritten(requests)).toBe(false);
    expect(response.message).toBe(DRY);
  });
});
