import type { AICompletionClient, AICompletionRequest, AICompletionResponse } from '../../imports/RecipeExtractionService';
import { benchmarkConfig } from '../../ai/ModelConfig';
import type { ActionLogWriter } from '../ActionLogWriter';
import { ConfirmationTokenSigner } from '../ConfirmationTokenSigner';
import type { ContextBuilder } from '../ContextBuilder';
import { registerInternalHandlers } from '../handlers/internal';
import { ToolHandlerRegistry, type ToolExecutionContext, type ToolHandler } from '../handlers/types';
import { ToolRegistry } from '../ToolRegistry';
import { VoiceAgentService } from '../VoiceAgentService';
import { AssistantSessionMessagesSchema } from '@smart/shared';

const USER = '11111111-1111-1111-1111-111111111111';
const ctx = { userId: USER, userClient: {}, adminClient: {}, productResolver: {} } as unknown as ToolExecutionContext;
const input = { userId: USER, clientRequestId: '22222222-2222-4222-8222-222222222222', source: 'text' as const };
const SOL = 'gpt-6.1-sol';

// iPhone 2026-12-09: the second answer said again what the first had said.
const FIRST = 'Au petit-déj, je choisirais le kéfir : il est fermenté et contient des protéines et du calcium, comme le lait ribot. '
  + 'Les ferments consomment une partie du lactose, mais la quantité restante varie selon le produit ; vérifie aussi les sucres ajoutés sur l’étiquette. '
  + 'Le lait ribot est une bonne option si tu veux quelque chose de plus doux et moins pétillant.';
const SECOND = 'Oui, le kéfir peut être un bon aliment du quotidien : il apporte des protéines et du calcium, et ses ferments consomment une partie du lactose. '
  + 'Mais ce n’est pas un remède ni un aliment « meilleur » à lui seul ; vérifie surtout qu’il n’est pas très sucré. '
  + 'Les effets spécifiques des ferments varient selon les produits et ne sont pas garantis.';
const REWRITTEN = 'Côté santé, retiens surtout ses levures : elles le rendent un peu pétillant et le distinguent du yaourt.';
const HISTORY = ['user: Prendre du kéfir ou lait ribot au petit déj ? C’est bien ?', `assistant: ${FIRST}`, 'user: Bienfait pour la santé ?'].join('\n');

type Reply = Pick<AICompletionResponse, 'content'> & { calls?: Array<{ name: string; arguments: string }> };

function setup(replies: Reply[], history = '', combinedText = history) {
  const requests: AICompletionRequest[] = [];
  const ai: AICompletionClient = { complete: jest.fn(async request => {
    const reply = replies[requests.length] ?? { content: '' };
    requests.push(request);
    return { content: reply.content, model: request.model, usage: { prompt_tokens: 10, completion_tokens: 10 },
      ...(reply.calls ? { tool_calls: reply.calls.map((call, n) => ({ id: `c${requests.length}-${n}`, ...call })) } : {}) };
  }) };
  const handlers = {
    read_food_guidance: { execute: jest.fn(async () => ({ result: { found: false } })) },
    add_shopping_items: { execute: jest.fn(async () => ({ result: { added: 1 }, reversibleAction: { tool: '_undo_stock_command', args: { original_command_id: 'c' } } })) },
  };
  const registry = new ToolHandlerRegistry();
  for (const [name, handler] of Object.entries(handlers)) registry.register(name, handler as ToolHandler);
  registerInternalHandlers(registry);
  const writer = { insertPlanned: async (row: Record<string, unknown>) => ({ id: 'log-' + String(row.step_index ?? 0), ...row }),
    markExecuted: async () => undefined, markFailed: async () => undefined, findByAudioSha: async () => null } as unknown as ActionLogWriter;
  const contextBuilder = history
    ? { build: async () => ({ combinedText, recentMessagesText: history, shareProfileWithModel: true, profileVersion: 1, strictExclusions: [] }) } as unknown as ContextBuilder
    : undefined;
  const service = new VoiceAgentService(ai, { transcribe: async () => { throw new Error('no voice'); } } as never, new ToolRegistry(), registry, writer,
    new ConfirmationTokenSigner('a'.repeat(64)), { modelConfig: benchmarkConfig('luna'), now: () => new Date('2026-12-09T08:00:00Z'), contextBuilder });
  return { service, handlers, requests };
}

describe('advice questions are answered by the strongest model (owner decision, 2026-12-09)', () => {
  test('« kéfir ou lait ribot ? » goes to the advice role, under its own cost cap', async () => {
    const { service, requests } = setup([{ content: 'Je choisirais le kéfir.' }]);

    const response = await service.handleRequest({ ...input, text: 'Prendre du kéfir ou lait ribot au petit déj ? C’est bien ?' }, ctx);

    expect(requests.map(request => request.model)).toEqual([SOL]);
    expect(response.model_receipt?.calls.map(call => call.role)).toEqual(['advice']);
    expect(response.message).toBe('Je choisirais le kéfir.');
  });

  test('an order keeps the everyday model, even when it names an advice topic', async () => {
    const { service, requests } = setup([{ content: '', calls: [{ name: 'add_shopping_items', arguments: JSON.stringify({ items: [{ name: 'kéfir', quantity: 1 }] }) }] },
      { content: 'J’ai ajouté du kéfir à ta liste.' }]);

    await service.handleRequest({ ...input, text: 'Ajoute du kéfir à ma liste, c’est bien pour la santé' }, ctx);

    expect(requests.every(request => request.model === 'gpt-6-luna')).toBe(true);
  });
});

describe('a reply that says again what the last one said is rewritten once (owner decision, 2026-12-09)', () => {
  test('the kéfir follow-up is rewritten with the validated instruction, by the same model', async () => {
    const { service, requests } = setup([{ content: SECOND }, { content: REWRITTEN }], HISTORY);

    const response = await service.handleRequest({ ...input, text: 'Bienfait pour la santé ?' }, ctx);

    expect(response.message).toBe(REWRITTEN);
    expect(requests).toHaveLength(2);
    expect(requests[1].model).toBe(SOL);
    const instruction = String(requests[1].messages[1].content);
    expect(instruction).toContain('Ta réponse redit des points de ta réponse précédente : « Oui, le kéfir peut être un bon aliment du quotidien');
    expect(instruction).toContain('Si tu n’as rien de neuf, réponds en une phrase et propose une piste.');
    expect(String(requests[1].messages[0].content)).toContain(FIRST);
  });

  test('a reply that brings something new is kept as written', async () => {
    const { service, requests } = setup([{ content: REWRITTEN }], HISTORY);

    const response = await service.handleRequest({ ...input, text: 'Bienfait pour la santé ?' }, ctx);

    expect(response.message).toBe(REWRITTEN);
    expect(requests).toHaveLength(1);
  });

  test('a repeat the person asked for is kept', async () => {
    const { service, requests } = setup([{ content: SECOND }], HISTORY);

    const response = await service.handleRequest({ ...input, text: 'Tu peux me redire ce que ça apporte ?' }, ctx);

    expect(response.message).toBe(SECOND);
    expect(requests).toHaveLength(1);
  });

  test('the rewrite still fits after a tool round, as in production (iPhone 2026-12-09, 9 h 19)', async () => {
    const { service, requests } = setup([{ content: '', calls: [{ name: 'read_food_guidance', arguments: JSON.stringify({ focus: 'kéfir' }) }] },
      { content: SECOND }, { content: REWRITTEN }], HISTORY);

    const response = await service.handleRequest({ ...input, text: 'Bienfait pour la santé ?' }, ctx);

    expect(response.model_receipt?.limit_reason ?? null).toBeNull();
    expect(response.model_receipt?.calls.map(call => call.purpose)).toEqual(['tool_selection', 'tool_followup', 'repeat_rewrite']);
    expect(response.message).toBe(REWRITTEN);
    expect(requests).toHaveLength(3);
  });

  test('history off, the app may send the whole previous reply back, up to 2 000 characters', () => {
    // A reply of the strongest model runs to about 1 000 characters (iPhone 2026-12-09, 9 h 19).
    const long = [FIRST, FIRST, FIRST].join('\n\n');
    expect(long.length).toBeGreaterThan(1000);
    expect(AssistantSessionMessagesSchema.safeParse([{ role: 'user', content: 'Kéfir ou lait ribot ?' }, { role: 'assistant', content: long }]).success).toBe(true);
    expect(AssistantSessionMessagesSchema.safeParse([{ role: 'assistant', content: 'x'.repeat(2001) }]).success).toBe(false);
  });

  test('with a full memory block, the tool round, the answer and the rewrite all fit in the advice budget', async () => {
    // 12 000 characters: the most ContextBuilder sends (a full profile, eight memories, a summary and the last exchange).
    const full = `${'Profil confirmé : '.padEnd(2400, 'p')}\n${'Souvenirs : '.padEnd(5600, 's')}\n${'Résumé : '.padEnd(1200, 'r')}\nÉchanges autorisés :\n${HISTORY}`.padEnd(12000, ' ');
    const { service, requests } = setup([{ content: '', calls: [{ name: 'read_food_guidance', arguments: JSON.stringify({ focus: 'kéfir' }) }] },
      { content: SECOND }, { content: REWRITTEN }], HISTORY, full);

    const response = await service.handleRequest({ ...input, text: 'Bienfait pour la santé ?' }, ctx);

    expect(response.model_receipt?.limit_reason ?? null).toBeNull();
    expect(response.model_receipt?.calls.map(call => call.purpose)).toEqual(['tool_selection', 'tool_followup', 'repeat_rewrite']);
    expect(response.message).toBe(REWRITTEN);
    expect(requests).toHaveLength(3);
  });

  test('a failed rewrite keeps the reply', async () => {
    const { service, requests } = setup([{ content: SECOND }, { content: '' }], HISTORY);

    const response = await service.handleRequest({ ...input, text: 'Bienfait pour la santé ?' }, ctx);

    expect(response.message).toBe(SECOND);
    expect(requests).toHaveLength(2);
  });
});
