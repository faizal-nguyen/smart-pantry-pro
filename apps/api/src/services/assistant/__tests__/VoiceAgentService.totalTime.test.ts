/**
 * Bench 2026-12-11 (repas.11 to .15): the chef announced the 45 minutes of the tandoori chicken card, « marinade comprise »,
 * for steps that take 1 h 10 to 1 h 15. The read the server makes of the card gives the model its whole time.
 */
import type { ContextBuilder } from '../ContextBuilder';
import { MemoryExtractor } from '../MemoryExtractor';
import type { MemoryService } from '../MemoryService';
import { policy as memoryPolicy } from '../__fixtures__/memory';
import type { AICompletionClient, AICompletionRequest } from '../../imports/RecipeExtractionService';
import { benchmarkConfig } from '../../ai/ModelConfig';
import type { ActionLogWriter } from '../ActionLogWriter';
import { ConfirmationTokenSigner } from '../ConfirmationTokenSigner';
import { ReadRecipeHandler } from '../handlers/recipeDetail';
import { ToolHandlerRegistry, type ToolExecutionContext, type ToolHandler } from '../handlers/types';
import { ToolRegistry } from '../ToolRegistry';
import { VoiceAgentService } from '../VoiceAgentService';

const USER = '11111111-1111-1111-1111-111111111111';
const ID = '22222222-0000-4000-8000-000000000006';
// Portions of the request (not of a private profile): the server reads the card.
const TANDOORI = { id: ID, reference: { id: ID, source: 'recipes' }, name: 'Poulet tandoori à la poêle', servings: 2, recipe_facts: { servings: 2 } };
const FOUND = { pipeline_version: 3, profile_version: 0, cookable_now: [TANDOORI], almost_cookable: [], verify_suggestions: [], excluded_suggestions: [],
  recent_suggestions: [], request_constraints: { exclude_ingredients: [], diets: [] } };
// The bench card (scripts/assistant-quality/fixtures.ts): 15 minutes of preparation and 30 of cooking declared.
const CARD = { id: ID, name: TANDOORI.name, servings: 2, prep_time: 15, cook_time: 30, rest_time: null,
  recipe_ingredients: [{ ingredient_name: 'Pilons de poulet', quantity: 600, unit: 'g' }],
  instructions: JSON.stringify(['Enrober les pilons de yaourt et d’épices ; laisser mariner au moins 30 minutes au frais.',
    'Les dorer, puis couvrir et cuire 20 à 25 minutes en les retournant.', 'Laisser reposer 5 minutes.']) };

function service(requests: AICompletionRequest[]) {
  const ai = { complete: jest.fn(async (request: AICompletionRequest) => {
    requests.push(request);
    const lookup = requests.length === 1 && !!request.tools?.length;
    return { model: request.model, usage: { prompt_tokens: 10, completion_tokens: 10 }, content: lookup ? '' : 'Poulet tandoori, pour deux.',
      ...(lookup ? { tool_calls: [{ id: 'lookup', name: 'suggest_recipes_for_context', arguments: '{}' }] } : {}) };
  }) } as unknown as AICompletionClient;
  const registry = new ToolHandlerRegistry();
  registry.register('read_inventory', { execute: async () => ({ result: { items: [{ name: 'Pilons de poulet' }] } }) } as unknown as ToolHandler);
  registry.register('suggest_recipes_for_context', { execute: async () => ({ result: FOUND }) } as unknown as ToolHandler);
  registry.register('read_recipe', new ReadRecipeHandler());
  const writer = { insertPlanned: async (row: Record<string, unknown>) => ({ id: 'log', ...row }), markExecuted: async () => undefined,
    markFailed: async () => undefined, findByAudioSha: async () => null } as unknown as ActionLogWriter;
  const policy = memoryPolicy({ userId: USER, saveHistory: false });
  return new VoiceAgentService(ai, { transcribe: async () => { throw new Error('no voice'); } } as never, new ToolRegistry(), registry, writer,
    new ConfirmationTokenSigner('a'.repeat(64)), { modelConfig: benchmarkConfig('luna'), memoryService: { readPolicySafe: async () => policy } as unknown as MemoryService,
      memoryExtractor: new MemoryExtractor(), contextBuilder: { build: async () => ({ policy: null, combinedText: '' }) } as unknown as ContextBuilder });
}

describe('the whole time of a card whose steps outlast it reaches the model (bench 2026-12-11, repas.11 to .15)', () => {
  test('the server read of the tandoori chicken gives 1 h 10 à 1 h 15 beside the card’s 45 minutes', async () => {
    const requests: AICompletionRequest[] = [];
    const readRecipeForUser = jest.fn(async () => CARD);
    const ctx = { userId: USER, userClient: {}, adminClient: {}, productResolver: {}, recommendationEngine: { readRecipeForUser } } as unknown as ToolExecutionContext;

    await service(requests).handleRequest({ userId: USER, clientRequestId: '22222222-2222-4222-8222-222222222222', source: 'text',
      text: 'Qu’est ce que je peux manger ce soir ? Ou j’ai l’intégralité des ingrédients' }, ctx);

    expect(readRecipeForUser).toHaveBeenCalledTimes(1);
    expect(requests[requests.length - 1].messages.map(message => String(message.content)).join('\n'))
      .toContain('"rest_time":null,"total_time":{"minutes":70,"max_minutes":75,"text":"1 h 10 à 1 h 15","card_minutes":45');
  });
});
