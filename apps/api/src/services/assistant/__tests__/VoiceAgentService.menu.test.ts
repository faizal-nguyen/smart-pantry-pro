import type { AICompletionClient, AICompletionRequest, AICompletionResponse } from '../../imports/RecipeExtractionService';
import { benchmarkConfig } from '../../ai/ModelConfig';
import type { ActionLogWriter } from '../ActionLogWriter';
import { ConfirmationTokenSigner } from '../ConfirmationTokenSigner';
import type { ContextBuilder } from '../ContextBuilder';
import { registerInternalHandlers } from '../handlers/internal';
import { ToolHandlerRegistry, type ToolExecutionContext, type ToolHandler } from '../handlers/types';
import { ToolRegistry } from '../ToolRegistry';
import { VoiceAgentService } from '../VoiceAgentService';

const USER = '11111111-1111-1111-1111-111111111111';
const RAMEN = 'aaaaaaaa-0000-4000-8000-000000000010';
const GRATIN_ENTRY = '88888888-0000-4000-8000-000000000001';
const ctx = { userId: USER, userClient: {}, adminClient: {}, productResolver: {} } as unknown as ToolExecutionContext;
const input = { userId: USER, clientRequestId: '22222222-2222-4222-8222-222222222222', source: 'text' as const };
const PLAN_RAMEN = { name: 'add_recipe_to_meal_plan', arguments: JSON.stringify({ recipe_id: RAMEN, date: '2026-12-10', meal_type: 'dinner' }) };
const SEARCH_RAMEN = { name: 'search_recipes', arguments: '{"query":"ramen"}' };

type Reply = Pick<AICompletionResponse, 'content'> & { calls?: Array<{ name: string; arguments: string }> };

/** Today is Tuesday 8 December 2026; the menu holds a gratin on Thursday evening. */
function setup(replies: Reply[], options: { exclusions?: string[]; history?: string } = {}) {
  const requests: AICompletionRequest[] = [];
  const ai: AICompletionClient = { complete: jest.fn(async request => {
    const reply = replies[requests.length] ?? { content: '' };
    requests.push(request);
    return { content: reply.content, model: request.model, usage: { prompt_tokens: 10, completion_tokens: 10 },
      ...(reply.calls ? { tool_calls: reply.calls.map((call, n) => ({ id: `c${requests.length}-${n}`, ...call })) } : {}) };
  }) };
  const handlers = {
    search_recipes: { execute: jest.fn(async () => ({ result: { recipes: [{ id: RAMEN, name: 'Chicken Katsu Ramen' }] } })) },
    read_meal_plan: { execute: jest.fn(async () => ({ result: { entries: [
      { id: GRATIN_ENTRY, week_start_date: '2026-12-07', day_of_week: 3, meal_type: 'dinner', recipe_name: 'Gratin de courgettes', servings: 2 }] } })) },
    add_recipe_to_meal_plan: { execute: jest.fn(async () => ({ result: { entry_id: 'e' }, reversibleAction: { tool: '_undo_stock_command', args: { original_command_id: 'c' } } })) },
    move_meal_plan_entry: { execute: jest.fn(async () => ({ result: { summary: ['« Gratin de courgettes » passe au mercredi 9 décembre, dîner.'] },
      reversibleAction: { tool: '_undo_stock_command', args: { original_command_id: 'm' } } })) },
  };
  const registry = new ToolHandlerRegistry();
  for (const [name, handler] of Object.entries(handlers)) registry.register(name, handler as ToolHandler);
  registerInternalHandlers(registry);
  const writer = { insertPlanned: async (row: Record<string, unknown>) => ({ id: 'log-' + String(row.step_index ?? 0), ...row }),
    markExecuted: async () => undefined, markFailed: async () => undefined, findByAudioSha: async () => null } as unknown as ActionLogWriter;
  const contextBuilder = options.exclusions || options.history
    ? { build: async () => ({ combinedText: options.history ?? '', recentMessagesText: options.history ?? '', shareProfileWithModel: true, profileVersion: 1,
      strictExclusions: options.exclusions ?? [] }) } as unknown as ContextBuilder
    : undefined;
  const service = new VoiceAgentService(ai, { transcribe: async () => { throw new Error('no voice'); } } as never, new ToolRegistry(), registry, writer,
    new ConfirmationTokenSigner('a'.repeat(64)), { modelConfig: benchmarkConfig('baseline'), now: () => new Date('2026-12-08T10:00:00Z'), contextBuilder });
  return { service, handlers, requests };
}

describe('a wish proposes the menu change, an order makes it (angles morts 2026-12-08)', () => {
  test('« j’ai envie de ramen » puts nothing on the menu: the reply offers a button that will', async () => {
    const { service, handlers, requests } = setup([{ content: '', calls: [SEARCH_RAMEN, PLAN_RAMEN] }, { content: 'Je l’ai mis au menu de jeudi soir.' }]);

    const response = await service.handleRequest({ ...input, text: 'Pour jeudi soir, j’ai envie de ramen' }, ctx);

    expect(handlers.add_recipe_to_meal_plan.execute).not.toHaveBeenCalled();
    expect(response.actions_executed.map(action => action.tool)).toEqual(['search_recipes']);
    expect(response.choices).toEqual([{ label: 'Mettre au menu jeudi soir', reply: 'Mets Chicken Katsu Ramen au menu jeudi soir',
      action: { tool: 'add_recipe_to_meal_plan', args: { recipe_id: RAMEN, date: '2026-12-10', meal_type: 'dinner' } } }]);
    expect(JSON.stringify(requests[1].messages)).toContain('Le menu n\'a pas été modifié');
    expect(response.message).toBe('Je te propose Chicken Katsu Ramen jeudi soir. Touche « Mettre au menu jeudi soir » si tu veux que je l’ajoute.');
  });

  test('a reply that only proposes is kept as written', async () => {
    const { service } = setup([{ content: '', calls: [SEARCH_RAMEN, PLAN_RAMEN] }, { content: 'Le Chicken Katsu Ramen te tend les bras jeudi soir.' }]);
    const response = await service.handleRequest({ ...input, text: 'Pour jeudi soir, j’ai envie de ramen' }, ctx);
    expect(response.message).toBe('Le Chicken Katsu Ramen te tend les bras jeudi soir.');
  });

  test('« mets-le au menu jeudi soir » and a yes to our question both write', async () => {
    const order = setup([{ content: '', calls: [SEARCH_RAMEN, PLAN_RAMEN] }, { content: 'C’est au menu jeudi soir.' }]);
    await order.service.handleRequest({ ...input, text: 'Mets le ramen au menu jeudi soir' }, ctx);
    expect(order.handlers.add_recipe_to_meal_plan.execute).toHaveBeenCalledTimes(1);

    const yes = setup([{ content: '', calls: [SEARCH_RAMEN, PLAN_RAMEN] }, { content: 'C’est au menu jeudi soir.' }],
      { history: 'user: Pour jeudi soir, j’ai envie de ramen\nassistant: Le Chicken Katsu Ramen est mon choix. Je le mets au menu de jeudi soir ?' });
    await yes.service.handleRequest({ ...input, text: 'Oui vas-y' }, ctx);
    expect(yes.handlers.add_recipe_to_meal_plan.execute).toHaveBeenCalledTimes(1);
  });

  test('« je pense faire le gratin demain » proposes to move the planned meal, in a written reply', async () => {
    const move = { name: 'move_meal_plan_entry', arguments: JSON.stringify({ entry_id: GRATIN_ENTRY, date: '2026-12-09', meal_type: 'dinner' }) };
    const { service, handlers, requests } = setup([{ content: '', calls: [move] }, { content: 'Le gratin est prévu jeudi soir : je te propose de le passer à demain.' }]);

    const response = await service.handleRequest({ ...input, text: 'Je pense faire le gratin de courgettes demain soir' }, ctx);

    expect(handlers.move_meal_plan_entry.execute).not.toHaveBeenCalled();
    expect(requests).toHaveLength(2);
    expect(response.choices?.map(choice => choice.label)).toEqual(['Déplacer au menu demain soir']);
    expect(response.message).toBe('Le gratin est prévu jeudi soir : je te propose de le passer à demain.');
  });

  test('a tapped move runs without a model call', async () => {
    const { service, handlers, requests } = setup([]);
    const args = { entry_id: GRATIN_ENTRY, date: '2026-12-09', meal_type: 'dinner' };

    const response = await service.handleRequest({ ...input, text: 'Déplace Gratin de courgettes au menu demain soir', choice: { tool: 'move_meal_plan_entry', args } } as never, ctx);

    expect(requests).toHaveLength(0);
    expect(handlers.move_meal_plan_entry.execute).toHaveBeenCalledWith(expect.anything(), args);
    expect(response.actions_executed[0]).toEqual(expect.objectContaining({ tool: 'move_meal_plan_entry', reversible: true }));
  });

  test('the model knows the planned meals of the next seven days, with their ids', async () => {
    const { service, handlers, requests } = setup([{ content: 'Ce soir, rien de prévu.' }]);
    await service.handleRequest({ ...input, text: 'On mange quoi jeudi ?' }, ctx);
    expect(handlers.read_meal_plan.execute).toHaveBeenCalledWith(expect.anything(), { date: '2026-12-08' });
    expect(requests[0].messages[0].content).toContain(`- jeudi soir (2026-12-10, dinner) : Gratin de courgettes, 2 pers. [entry_id ${GRATIN_ENTRY}]`);
  });
});

describe('the profile exclusions are checked in every reply (angles morts 2026-12-08: peanuts kept « à part »)', () => {
  const PAD_THAI = 'Un pad thaï aux crevettes, avec des cacahuètes concassées à part pour qui en veut.';

  test('a reply naming an excluded ingredient is rewritten once without it', async () => {
    const { service, requests } = setup([{ content: PAD_THAI }, { content: 'Un pad thaï aux crevettes, avec des graines de sésame grillées pour le croquant.' }], { exclusions: ['arachides'] });

    const response = await service.handleRequest({ ...input, text: 'Une idée de pad thaï ?' }, ctx);

    expect(requests[1].messages[1].content).toContain('Réécris cette réponse sans arachides');
    expect(response.message).toBe('Un pad thaï aux crevettes, avec des graines de sésame grillées pour le croquant.');
  });

  test('a rewrite that keeps it is replaced by a short explanation', async () => {
    const { service } = setup([{ content: PAD_THAI }, { content: PAD_THAI }], { exclusions: ['arachides'] });
    const response = await service.handleRequest({ ...input, text: 'Une idée de pad thaï ?' }, ctx);
    expect(response.message).toContain('sans arachides, exclus de ton profil');
  });

  test('a reply that only says « sans » needs no rewrite', async () => {
    const { service, requests } = setup([{ content: 'Un pad thaï sans cacahuètes, au sésame.' }], { exclusions: ['arachides'] });
    const response = await service.handleRequest({ ...input, text: 'Une idée de pad thaï ?' }, ctx);
    expect(requests).toHaveLength(1);
    expect(response.message).toBe('Un pad thaï sans cacahuètes, au sésame.');
  });
});
