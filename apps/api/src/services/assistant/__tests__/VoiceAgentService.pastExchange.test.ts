import type { AICompletionClient, AICompletionRequest } from '../../imports/RecipeExtractionService';
import { benchmarkConfig } from '../../ai/ModelConfig';
import type { ActionLogWriter } from '../ActionLogWriter';
import { ConfirmationTokenSigner } from '../ConfirmationTokenSigner';
import { registerInternalHandlers } from '../handlers/internal';
import { ToolHandlerRegistry, type ToolExecutionContext, type ToolHandler } from '../handlers/types';
import { ToolRegistry } from '../ToolRegistry';
import { VoiceAgentService } from '../VoiceAgentService';

const USER = '11111111-1111-1111-1111-111111111111';
const ctx = { userId: USER, userClient: {}, adminClient: {}, productResolver: {} } as unknown as ToolExecutionContext;
const input = { userId: USER, clientRequestId: '22222222-2222-4222-8222-222222222222', source: 'text' as const };
// iPhone 2026-12-10: « Oui, je m'en souviens : je t'avais conseillé 18 à 22 min » — the advice of a minute before,
// while the day before it had said 25 to 30 minutes for those pilons.
const DRY = 'Hier j’ai suivi tes recommandation pour le poulet et je l’ai trouvé un peu sec et pas juicy pour les pilons de poulet je sais pas si tu t’en souviens ?';
const YESTERDAY = { conversation_id: 'conv-hier', message_id: 'm1', role: 'assistant', created_at: '2026-12-09T20:22:00Z',
  snippet: 'Pour des pilons marinés, règle le Ninja sur Roast à 190 °C pendant 25 à 30 minutes, en les retournant à mi-cuisson.' };

function setup(matches: unknown[]) {
  const requests: AICompletionRequest[] = [];
  const ai: AICompletionClient = { complete: jest.fn(async request => {
    requests.push(request);
    return { content: 'Hier, je t’avais conseillé 25 à 30 minutes à 190 °C : c’est sans doute trop pour tes pilons.', model: request.model,
      usage: { prompt_tokens: 10, completion_tokens: 10 } };
  }) };
  const search = { execute: jest.fn(async () => ({ result: { matches, policy_revision: 3 } })) };
  const registry = new ToolHandlerRegistry();
  registry.register('search_conversation_history', search as ToolHandler);
  registerInternalHandlers(registry);
  const writer = { insertPlanned: async (row: Record<string, unknown>) => ({ id: 'log', ...row }), markExecuted: async () => undefined,
    markFailed: async () => undefined, findByAudioSha: async () => null } as unknown as ActionLogWriter;
  const service = new VoiceAgentService(ai, { transcribe: async () => { throw new Error('no voice'); } } as never, new ToolRegistry(), registry, writer,
    new ConfirmationTokenSigner('a'.repeat(64)), { modelConfig: benchmarkConfig('luna'), now: () => new Date('2026-12-10T11:12:00Z') });
  return { service, search, requests };
}

const systemPrompt = (request: AICompletionRequest) => String(request.messages.find(message => message.role === 'system')?.content ?? '');

describe('a message about an earlier exchange is answered from the earlier conversations (owner decision, 2026-12-10)', () => {
  test('the server searches them itself and the model reads what it found, on the advice model', async () => {
    const { service, search, requests } = setup([YESTERDAY]);

    await service.handleRequest({ ...input, text: DRY }, ctx);

    expect(search.execute.mock.calls.map(call => (call as unknown[])[1])).toEqual([{ query: 'poulet', limit: 10 }, { query: 'pilon', limit: 10 }]);
    expect(requests[0].model).toBe('gpt-6.1-sol');
    expect(systemPrompt(requests[0])).toContain('ÉCHANGES PASSÉS');
    expect(systemPrompt(requests[0])).toContain('mercredi 9 décembre, toi : « Pour des pilons marinés, règle le Ninja sur Roast à 190 °C pendant 25 à 30 minutes');
  });

  test('nothing found is said to the model', async () => {
    const { service, requests } = setup([]);

    await service.handleRequest({ ...input, text: DRY }, ctx);

    expect(systemPrompt(requests[0])).toContain('dans vos autres conversations et n’a rien trouvé');
  });

  test('a message that does not refer to the past searches nothing', async () => {
    const { service, search, requests } = setup([YESTERDAY]);

    await service.handleRequest({ ...input, text: 'Combien de temps au Ninja pour des pilons ?' }, ctx);

    expect(search.execute).not.toHaveBeenCalled();
    expect(systemPrompt(requests[0])).not.toContain('ÉCHANGES PASSÉS');
  });
});
