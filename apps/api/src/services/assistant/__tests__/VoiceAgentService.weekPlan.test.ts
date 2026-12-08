import type { AICompletionClient, AICompletionRequest } from '../../imports/RecipeExtractionService';
import { benchmarkConfig } from '../../ai/ModelConfig';
import { ActionLogWriter } from '../ActionLogWriter';
import { ConfirmationTokenSigner } from '../ConfirmationTokenSigner';
import { registerInternalHandlers } from '../handlers/internal';
import { ToolHandlerRegistry, type ToolExecutionContext, type ToolHandler } from '../handlers/types';
import { ToolRegistry } from '../ToolRegistry';
import { VoiceAgentService } from '../VoiceAgentService';

const USER = '11111111-1111-1111-1111-111111111111';
const ctx = { userId: USER, userClient: {}, adminClient: {}, productResolver: {} } as unknown as ToolExecutionContext;
const input = { userId: USER, clientRequestId: '22222222-2222-4222-8222-222222222222', source: 'text' as const };
const PALAK = 'aaaaaaaa-0000-4000-8000-000000000001';
const CHILI = 'aaaaaaaa-0000-4000-8000-000000000002';
// The proposal's expiry is checked against the real clock, as the confirmation token is.
const EXPIRES = new Date(Date.now() + 30 * 60_000).toISOString();
const WEEK_REQUEST = 'Avec mon stock, quelles recettes je peux faire cette semaine ? Il me faut quelque chose pour mercredi midi et soir, jeudi soir, vendredi soir et samedi soir.';

function setup(content = '**Mercredi midi — Palak paneer**') {
  const requests: AICompletionRequest[] = [];
  const ai: AICompletionClient = { complete: jest.fn(async request => { requests.push(request); return { content, model: request.model, usage: { prompt_tokens: 3000, completion_tokens: 2500 } }; }) };
  const handlers = {
    read_inventory: { execute: jest.fn(async () => ({ result: { complete: true, items: [{ product_name: 'Paneer', quantity: 250, unit: 'g', expired: false }] } })) },
    read_shopping_list: { execute: jest.fn(async () => ({ result: { items: [{ product_name: 'Œufs', quantity: 6, is_purchased: true }] } })) },
    propose_week_plan: { execute: jest.fn(async () => ({ result: { weeks: [{ proposal_id: 'a'.repeat(32), week_start: '2026-12-07', expires_at: EXPIRES, slots: [] }],
      already_planned: [], passed: [], unavailable: [], apply: [{ week_start: '2026-12-07', proposal: { profile_version: 2, expires_at: EXPIRES }, meals: [
        { date: '2026-12-09', meal_type: 'lunch', name: 'Palak paneer', recipe: { id: PALAK, source: 'user_recipes' }, servings: 2 },
        { date: '2026-12-09', meal_type: 'dinner', name: 'Chili con carne', recipe: { id: CHILI, source: 'recipes' }, servings: 2 },
      ] }] } })) },
    suggest_recipes_for_context: { execute: jest.fn(async () => ({ result: { cookable_now: [] } })) },
  };
  const registry = new ToolHandlerRegistry();
  for (const [name, handler] of Object.entries(handlers)) registry.register(name, handler as ToolHandler);
  registerInternalHandlers(registry);
  const writer = { insertPlanned: async (row: Record<string, unknown>) => ({ id: 'log-' + String(row.step_index ?? 0), ...row }),
    markExecuted: async () => undefined, markFailed: async () => undefined, findByAudioSha: async () => null } as unknown as ActionLogWriter;
  const service = new VoiceAgentService(ai, { transcribe: async () => { throw new Error('no voice'); } } as never, new ToolRegistry(), registry, writer,
    new ConfirmationTokenSigner('a'.repeat(64)), { modelConfig: benchmarkConfig('luna'), now: () => new Date('2026-12-07T10:00:00Z') });
  return { service, handlers, requests };
}

describe('week plan (PRP V11-07 E1)', () => {
  test('the server reads stock, purchases and a proposal, then the planning role writes the week once', async () => {
    const { service, handlers, requests } = setup();

    const response = await service.handleRequest({ ...input, text: WEEK_REQUEST }, ctx);

    expect(JSON.stringify(requests[0].messages)).not.toContain(PALAK);
    expect(handlers.read_shopping_list.execute).toHaveBeenCalledWith(expect.anything(), { purchased: true });
    expect(handlers.propose_week_plan.execute).toHaveBeenCalledWith(expect.anything(), { slots: [
      { date: '2026-12-09', meal_type: 'lunch' }, { date: '2026-12-09', meal_type: 'dinner' },
      { date: '2026-12-10', meal_type: 'dinner' }, { date: '2026-12-11', meal_type: 'dinner' }, { date: '2026-12-12', meal_type: 'dinner' },
    ] });
    expect(handlers.suggest_recipes_for_context.execute).not.toHaveBeenCalled();
    expect(response.model_receipt?.calls.map(call => [call.role, call.requested_model, call.purpose])).toEqual([['planning', 'gpt-6.1-sol', 'synthesis']]);
    expect(requests[0].max_tokens).toBe(4000);
    expect(requests[0].messages[0].content).toContain('PLAN DE LA SEMAINE');
    expect(response.message.startsWith('**Mercredi midi — Palak paneer**')).toBe(true);
  });

  test('the library meals the chef kept in their slot can go on the menu after confirmation, the ideas cannot', async () => {
    const { service } = setup('**Mercredi midi — Palak paneer**\nPour finir le paneer.\n**Mercredi soir — Nouilles aux gambas (idée hors bibliothèque)**');

    const response = await service.handleRequest({ ...input, text: WEEK_REQUEST }, ctx);

    expect(response.actions_pending).toEqual([expect.objectContaining({ tool: '_apply_week_plan', risk_tier: 'medium', step_seq: 3,
      details: ['Mercredi déjeuner : Palak paneer (2 pers.)'],
      args: { week_start: '2026-12-07', proposal: { profile_version: 2, expires_at: EXPIRES }, meals: [expect.objectContaining({ recipe: { id: PALAK, source: 'user_recipes' } })] } })]);
    expect(response.confirmation_token).toEqual(expect.any(String));
    expect(response.message).toContain('De ce plan, cette recette vient de ta bibliothèque et peut aller au menu : Palak paneer (mercredi déjeuner). Confirme ci-dessous.');
    expect(response.message).toContain('**Mercredi soir — Nouilles aux gambas (idée hors bibliothèque)**');
  });

  test('a proposal about to expire offers nothing to confirm', async () => {
    const { service, handlers } = setup('**Mercredi midi — Palak paneer**');
    const soon = new Date(Date.now() + 30_000).toISOString();
    handlers.propose_week_plan.execute.mockResolvedValueOnce({ result: { weeks: [], already_planned: [], passed: [], unavailable: [],
      apply: [{ week_start: '2026-12-07', proposal: { profile_version: 2, expires_at: soon }, meals: [
        { date: '2026-12-09', meal_type: 'lunch', name: 'Palak paneer', recipe: { id: PALAK, source: 'user_recipes' }, servings: 2 }] }] } } as never);

    const response = await service.handleRequest({ ...input, text: WEEK_REQUEST }, ctx);

    expect(response.actions_pending).toEqual([]);
  });

  test('a plan of ideas only offers nothing to confirm', async () => {
    const { service } = setup('**Mercredi midi — Curry de pois chiches (idée hors bibliothèque)**');

    const response = await service.handleRequest({ ...input, text: WEEK_REQUEST }, ctx);

    expect(response.actions_pending).toEqual([]);
    expect(response.confirmation_token).toBeNull();
  });

  test('a scope without the week tools keeps the ordinary path', async () => {
    const { service, handlers } = setup('Une idée.');

    await service.handleRequest({ ...input, text: WEEK_REQUEST, allowedTools: ['read_inventory', 'suggest_recipes_for_context'] }, ctx);

    expect(handlers.propose_week_plan.execute).not.toHaveBeenCalled();
  });

  test('one meal tonight is not a week plan', async () => {
    const { service, handlers } = setup('Une idée.');

    const response = await service.handleRequest({ ...input, text: 'Que cuisiner ce soir avec mon stock ?' }, ctx);

    expect(handlers.propose_week_plan.execute).not.toHaveBeenCalled();
    expect(response.model_receipt?.calls.every(call => call.role !== 'planning')).toBe(true);
  });

  test('a failed read says the week could not be prepared', async () => {
    const { service, handlers } = setup();
    handlers.propose_week_plan.execute.mockRejectedValueOnce(new Error('database down'));

    const response = await service.handleRequest({ ...input, text: WEEK_REQUEST }, ctx);

    expect(response.message).toMatch(/pas pu préparer ta semaine/);
  });

  test('a guest dinner is not a week plan: the week proposal is never offered to the model (inspiration.01)', async () => {
    const { service, handlers, requests } = setup('Un menu pour six.');

    const response = await service.handleRequest({ ...input, text: 'Je reçois quatre amis samedi, on sera six. Tu me proposes quoi ?' }, ctx);

    expect(requests[0].tools?.map(tool => tool.function.name)).not.toContain('propose_week_plan');
    expect(requests[0].tools?.map(tool => tool.function.name)).toContain('suggest_recipes_for_context');
    expect(handlers.propose_week_plan.execute).not.toHaveBeenCalled();
    expect(response.model_receipt?.calls.every(call => call.role !== 'planning')).toBe(true);
  });

  test('one slot without guests still lets the model ask for the week proposal (auto.02)', async () => {
    const { service, requests } = setup('Le dahl samedi midi ?');

    await service.handleRequest({ ...input, text: 'Qu’est-ce que je pourrais faire samedi midi ?' }, ctx);

    expect(requests[0].tools?.map(tool => tool.function.name)).toContain('propose_week_plan');
  });
});
