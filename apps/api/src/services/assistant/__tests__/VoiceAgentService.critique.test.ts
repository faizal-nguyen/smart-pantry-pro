/**
 * iPhone 2026-12-10: a meal asked from the stock alone got a red mullet the household did not have; « tu manques
 * d'intelligence », « chez nous, on l'accompagne de… » and « T'es chef non ? » got only apologies.
 */
import type { ContextBuilder } from '../ContextBuilder';
import { MemoryExtractor } from '../MemoryExtractor';
import type { MemoryService } from '../MemoryService';
import { policy as memoryPolicy } from '../__fixtures__/memory';
import type { AICompletionClient, AICompletionRequest } from '../../imports/RecipeExtractionService';
import { benchmarkConfig } from '../../ai/ModelConfig';
import type { ActionLogWriter } from '../ActionLogWriter';
import { APOLOGY_REWRITE_INSTRUCTION } from '../apologyGuard';
import { ConfirmationTokenSigner } from '../ConfirmationTokenSigner';
import { ToolHandlerRegistry, type ToolExecutionContext, type ToolHandler } from '../handlers/types';
import { ToolRegistry } from '../ToolRegistry';
import { VoiceAgentService } from '../VoiceAgentService';

const USER = '11111111-1111-1111-1111-111111111111';
const ctx = { userId: USER, userClient: {}, adminClient: {}, productResolver: {} } as unknown as ToolExecutionContext;
const ASKED = 'Qu’est ce que je peux manger ce soir ? Ou j’ai l’intégralité des ingrédients';
const OFFERED = 'Je partirais sur Rasam. En alternative, Filets de rouget sauce vierge, mais il te manque le rouget.';
const ALONE = 'Tu manques d’intelligence - tu vois le rasam - ça se mange pas solo - c’est avec du riz';
const APOLOGY = 'Tu as raison : je t’ai proposé le rasam comme un dîner complet. J’aurais dû composer un vrai repas avec ton stock.';
const MEAL = 'Rasam sur riz basmati, avec des pilons marinés au yaourt :\n1. Lance 150 g de riz.\n2. Fais le rasam pendant la cuisson du riz.';
const usage = { prompt_tokens: 10, completion_tokens: 10 };
const empty = { pipeline_version: 3, profile_version: 0, cookable_now: [], almost_cookable: [], verify_suggestions: [], excluded_suggestions: [],
  recent_suggestions: [], request_constraints: { exclude_ingredients: [], diets: [] } };

function setup(reply: (request: AICompletionRequest, index: number) => { content: string; tool_calls?: unknown[] }) {
  const requests: AICompletionRequest[] = [];
  const ai: AICompletionClient = { complete: jest.fn(async (request: AICompletionRequest) => {
    requests.push(request);
    return { model: request.model, usage, ...reply(request, requests.length - 1) };
  }) } as unknown as AICompletionClient;
  const inventory = { execute: jest.fn(async () => ({ result: { items: [{ name: 'Riz basmati' }, { name: 'Pilons de poulet' }, { name: 'Poudre de rasam' }] } })) };
  const suggest = { execute: jest.fn(async () => ({ result: { ...empty, cookable_now: [{ name: 'Rasam' }], almost_cookable: [{ name: 'Filets de rouget sauce vierge' }],
    recent_suggestions: [{ name: 'Poulet rôti et pommes de terre' }] } })) };
  const registry = new ToolHandlerRegistry();
  registry.register('read_inventory', inventory as unknown as ToolHandler);
  registry.register('suggest_recipes_for_context', suggest as unknown as ToolHandler);
  const writer = { insertPlanned: async (row: Record<string, unknown>) => ({ id: 'log', ...row }), markExecuted: async () => undefined,
    markFailed: async () => undefined, findByAudioSha: async () => null } as unknown as ActionLogWriter;
  const p = memoryPolicy({ userId: USER, saveHistory: false });
  const service = new VoiceAgentService(ai, { transcribe: async () => { throw new Error('no voice'); } } as never, new ToolRegistry(), registry, writer,
    new ConfirmationTokenSigner('a'.repeat(64)), { modelConfig: benchmarkConfig('luna'), memoryService: { readPolicySafe: async () => p } as unknown as MemoryService,
      memoryExtractor: new MemoryExtractor(), contextBuilder: { build: async () => ({ policy: null, combinedText: '' }) } as unknown as ContextBuilder });
  return { service, requests, inventory, suggest, revision: p.revision };
}

const input = { userId: USER, clientRequestId: '22222222-2222-4222-8222-222222222222', source: 'text' as const };

describe('a critique of a meal goes on with that meal, from the stock (owner decision, 2026-12-10)', () => {
  test('the server reads the stock again, and the library keeps only what the stock covers, in the reply as in the cards', async () => {
    const { service, requests, inventory, suggest, revision } = setup(request => request.tools?.length
      ? { content: '', tool_calls: [{ id: 'lookup', name: 'suggest_recipes_for_context', arguments: '{}' }] }
      : { content: MEAL });

    const response = await service.handleRequest({ ...input, text: ALONE, sessionRevision: revision,
      sessionMessages: [{ role: 'user', content: ASKED }, { role: 'assistant', content: OFFERED }] }, ctx);

    expect(inventory.execute).toHaveBeenCalledTimes(1);
    expect(suggest.execute).toHaveBeenCalledTimes(1);
    const lookup = response.actions_executed.find(action => action.tool === 'suggest_recipes_for_context')?.result as Record<string, unknown>;
    // The critique names the rasam: its card is marked as the dish asked (bench 2026-12-11).
    expect(lookup).toEqual(expect.objectContaining({ cookable_now: [{ name: 'Rasam', requested_dish: true }], almost_cookable: [], recent_suggestions: [] }));
    const receipts = requests[requests.length - 1].messages.filter(message => String(message.content).startsWith('J\'ai déjà exécuté'));
    expect(receipts).toHaveLength(1);
    expect(String(receipts[0].content)).toContain('Rasam');
    expect(String(receipts[0].content)).not.toContain('rouget');
    expect(response.message).toBe(MEAL);
  });

  test('a reply of apologies only is rewritten into the corrected answer, from what it was written with', async () => {
    const { service, requests, revision } = setup((request, index) => request.tools?.length
      ? { content: '', tool_calls: [{ id: 'lookup', name: 'suggest_recipes_for_context', arguments: '{}' }] }
      : { content: index === 1 ? APOLOGY : MEAL });

    const response = await service.handleRequest({ ...input, text: ALONE, sessionRevision: revision,
      sessionMessages: [{ role: 'user', content: ASKED }, { role: 'assistant', content: OFFERED }] }, ctx);

    const rewrite = requests[requests.length - 1];
    expect(rewrite.messages.slice(-2)).toEqual([{ role: 'assistant', content: APOLOGY }, { role: 'user', content: APOLOGY_REWRITE_INSTRUCTION }]);
    expect(JSON.stringify(rewrite.messages)).toContain('Poudre de rasam');
    expect(response.message).toBe(MEAL);
  });

  test('a reply that brings something is kept', async () => {
    const { service, requests } = setup(() => ({ content: 'Tu as raison : pour des pilons juteux, vise 80 à 90 °C à cœur.' }));

    const response = await service.handleRequest({ ...input, text: 'T’es chef non ?' }, ctx);

    expect(requests).toHaveLength(1);
    expect(response.message).toBe('Tu as raison : pour des pilons juteux, vise 80 à 90 °C à cœur.');
  });
});
