/**
 * Bench 2026-12-11, plat.05: « Pour jeudi soir, j'ai envie de ramen » found the Chicken Katsu Ramen of the library, but the chef
 * offered to plan it in one reply out of five. The server offers it itself, as a button, when the slot named is ahead and free.
 */
import type { AICompletionClient, AICompletionRequest } from '../../imports/RecipeExtractionService';
import { benchmarkConfig } from '../../ai/ModelConfig';
import type { ActionLogWriter } from '../ActionLogWriter';
import { ConfirmationTokenSigner } from '../ConfirmationTokenSigner';
import { ToolHandlerRegistry, type ToolExecutionContext, type ToolHandler } from '../handlers/types';
import { ToolRegistry } from '../ToolRegistry';
import { VoiceAgentService } from '../VoiceAgentService';

const USER = '11111111-1111-1111-1111-111111111111';
const RAMEN_ID = '22222222-0000-4000-8000-000000000005';
const ctx = { userId: USER, userClient: {}, adminClient: {}, productResolver: {} } as unknown as ToolExecutionContext;
const input = { userId: USER, clientRequestId: '22222222-2222-4222-8222-222222222222', source: 'text' as const };
const RAMEN_REQUEST = 'Pour jeudi soir, j’ai envie de ramen';
const RAMEN = { id: RAMEN_ID, reference: { id: RAMEN_ID, source: 'recipes' }, name: 'Chicken Katsu Ramen', servings: 2, recipe_facts: { servings: 2 } };
const REPLY = 'Pour jeudi soir, **Chicken Katsu Ramen** est mon choix. Il te manque 200 g de nouilles ramen et 60 g de panko.';
const NOTE = 'Un bouton « Mettre au menu jeudi soir » s\'affiche sous ta réponse';
const PLAN_ARGS = { recipe_id: RAMEN_ID, date: '2026-12-10', meal_type: 'dinner' };
const usage = { prompt_tokens: 10, completion_tokens: 10 };
const lookup = { pipeline_version: 3, profile_version: 0, cookable_now: [], almost_cookable: [], verify_suggestions: [], excluded_suggestions: [],
  recent_suggestions: [RAMEN], request_constraints: { exclude_ingredients: [], diets: [] } };
const entry = (id: number, day: number, meal: string, name: string) =>
  ({ id: `88888888-0000-4000-8000-00000000000${id}`, week_start_date: '2026-12-07', day_of_week: day, meal_type: meal, recipe_name: name, servings: 2 });

/** Today is Tuesday 8 December 2026, 11 h in Paris unless said otherwise. */
function setup(options: { reply?: string; planned?: unknown[]; now?: string; clarify?: { question: string; options: string[] } } = {}) {
  const requests: AICompletionRequest[] = [];
  const ai: AICompletionClient = { complete: jest.fn(async (request: AICompletionRequest) => {
    requests.push(request);
    if (requests.length === 1 && request.tools?.length)
      return { content: '', model: request.model, usage, tool_calls: [{ id: 'lookup', name: 'suggest_recipes_for_context', arguments: '{"query":"ramen"}' }] };
    // After the cards and the card read, the chef asks its own question (iPhone 2026-12-11, 14 h 47).
    if (requests.length === 2 && options.clarify && request.tools?.length)
      return { content: '', model: request.model, usage, tool_calls: [{ id: 'ask', name: 'ask_clarification', arguments: JSON.stringify(options.clarify) }] };
    return { content: options.reply ?? REPLY, model: request.model, usage };
  }) } as unknown as AICompletionClient;
  const handlers = {
    suggest_recipes_for_context: { execute: jest.fn(async () => ({ result: lookup })) },
    read_recipe: { execute: jest.fn(async (_ctx: unknown, args: { recipe_id: string }) => ({ result: {
      reference: { id: args.recipe_id, source: 'recipes' }, name: RAMEN.name,
      ingredients: [{ ingredient_name: 'Nouilles ramen', quantity: 200, unit: 'g', is_essential: true }], instructions: ['Cuire les nouilles 3 minutes.'] } })) },
    read_meal_plan: { execute: jest.fn(async () => ({ result: { entries: options.planned ?? [] } })) },
    ask_clarification: { execute: jest.fn(async (_ctx: unknown, args: { question: string; options?: string[] }) => ({ result: { question: args.question, options: args.options ?? [] } })) },
    add_recipe_to_meal_plan: { execute: jest.fn(async () => ({ result: { entry_id: 'e', recipe_id: RAMEN_ID, recipe_name: RAMEN.name, date: '2026-12-10', meal_type: 'dinner' },
      reversibleAction: { tool: '_undo_stock_command', args: { original_command_id: 'c' } } })) },
  };
  const registry = new ToolHandlerRegistry();
  for (const [name, handler] of Object.entries(handlers)) registry.register(name, handler as unknown as ToolHandler);
  const writer = { insertPlanned: async (row: Record<string, unknown>) => ({ id: 'log', ...row }), markExecuted: async () => undefined,
    markFailed: async () => undefined, findByAudioSha: async () => null } as unknown as ActionLogWriter;
  const service = new VoiceAgentService(ai, { transcribe: async () => { throw new Error('no voice'); } } as never, new ToolRegistry(), registry, writer,
    new ConfirmationTokenSigner('a'.repeat(64)), { modelConfig: benchmarkConfig('luna'), now: () => new Date(options.now ?? '2026-12-08T10:00:00Z') });
  return { service, handlers, requests };
}

describe('a library dish asked for a named slot is offered for the menu (bench 2026-12-11, plat.05)', () => {
  test('« jeudi soir » and the Chicken Katsu Ramen: a button under the reply, the reply kept, nothing written', async () => {
    const { service, handlers, requests } = setup();

    const response = await service.handleRequest({ ...input, text: RAMEN_REQUEST }, ctx);

    expect(handlers.add_recipe_to_meal_plan.execute).not.toHaveBeenCalled();
    expect(response.actions_executed.map(action => action.tool)).toEqual(['suggest_recipes_for_context', 'read_recipe']);
    expect(response.choices).toEqual([{ label: 'Mettre au menu jeudi soir', reply: 'Mets Chicken Katsu Ramen au menu jeudi soir',
      action: { tool: 'add_recipe_to_meal_plan', args: PLAN_ARGS } }]);
    expect(JSON.stringify(requests[requests.length - 1].messages)).toContain(NOTE);
    expect(response.message).toBe(REPLY);
    expect(response.actions_pending).toEqual([]);
  });

  test('« on sera six » goes on the button', async () => {
    const { service } = setup();
    const response = await service.handleRequest({ ...input, text: 'Pour jeudi soir on sera six, j’ai envie de ramen' }, ctx);
    expect(response.choices?.[0].action).toEqual({ tool: 'add_recipe_to_meal_plan', args: { ...PLAN_ARGS, servings: 6 } });
  });

  test('an empty reply gets the offer’s own line', async () => {
    const { service } = setup({ reply: '' });
    const response = await service.handleRequest({ ...input, text: RAMEN_REQUEST }, ctx);
    expect(response.message).toBe('Je te propose Chicken Katsu Ramen jeudi soir. Touche « Mettre au menu jeudi soir » si tu veux que je l’ajoute.');
    expect(response.choices?.map(choice => choice.label)).toEqual(['Mettre au menu jeudi soir']);
  });

  test('the chef asking « mets-le au menu ? » itself gets the button instead of its two options (iPhone 2026-12-11, 14 h 47)', async () => {
    const { service, handlers, requests } = setup({ clarify: { question: 'Tu veux que je le mette au menu jeudi soir ?',
      options: ['Oui, mets-le au menu', 'Non, je voulais juste une idée'] } });

    const response = await service.handleRequest({ ...input, text: 'Je veux faire un ramen jeudi soir' }, ctx);

    expect(response.actions_executed.map(action => action.tool)).toEqual(['suggest_recipes_for_context', 'read_recipe', 'ask_clarification']);
    expect(handlers.add_recipe_to_meal_plan.execute).not.toHaveBeenCalled();
    expect(response.choices).toEqual([{ label: 'Mettre au menu jeudi soir', reply: 'Mets Chicken Katsu Ramen au menu jeudi soir',
      action: { tool: 'add_recipe_to_meal_plan', args: PLAN_ARGS } }]);
    expect(JSON.stringify(requests[requests.length - 1].messages)).toContain(NOTE);
  });

  test('another question of the chef keeps its options and gets no button', async () => {
    const { service } = setup({ clarify: { question: 'Tu as du bouillon de volaille ?', options: ['Oui', 'Non'] } });

    const response = await service.handleRequest({ ...input, text: 'Je veux faire un ramen jeudi soir' }, ctx);

    expect(response.choices).toEqual([{ label: 'Oui', reply: 'Oui' }, { label: 'Non', reply: 'Non' }]);
  });

  test('the tapped button plans it, without a model call', async () => {
    const { service, handlers, requests } = setup();
    const response = await service.handleRequest({ ...input, text: 'Mets Chicken Katsu Ramen au menu jeudi soir',
      choice: { tool: 'add_recipe_to_meal_plan', args: PLAN_ARGS } }, ctx);
    expect(requests).toHaveLength(0);
    expect(handlers.add_recipe_to_meal_plan.execute).toHaveBeenCalledWith(expect.anything(), PLAN_ARGS);
    expect(response.message).toBe('Chicken Katsu Ramen est au menu jeudi soir.');
  });
});

describe('no offer when the slot or the dish is not settled', () => {
  test('a slot already planned: no button, no note', async () => {
    const { service, requests } = setup({ planned: [entry(1, 3, 'dinner', 'Gratin de courgettes')] });
    const response = await service.handleRequest({ ...input, text: RAMEN_REQUEST }, ctx);
    expect(response.choices).toBeUndefined();
    expect(JSON.stringify(requests)).not.toContain('Le menu n\'a pas été modifié');
  });

  test('the dish already planned on another day: no second one', async () => {
    const { service } = setup({ planned: [entry(2, 5, 'dinner', 'Chicken Katsu Ramen')] });
    const response = await service.handleRequest({ ...input, text: RAMEN_REQUEST }, ctx);
    expect(response.choices).toBeUndefined();
  });

  test('today’s lunch is offered before 14 h in Paris, not after', async () => {
    const before = setup({ reply: 'Ce midi, **Chicken Katsu Ramen**.' });
    const offered = await before.service.handleRequest({ ...input, text: 'Ce midi, j’ai envie de ramen' }, ctx);
    expect(offered.choices?.map(choice => choice.label)).toEqual(['Mettre au menu ce midi']);

    const after = setup({ reply: 'Ce midi, **Chicken Katsu Ramen**.', now: '2026-12-08T13:30:00Z' });
    const late = await after.service.handleRequest({ ...input, text: 'Ce midi, j’ai envie de ramen' }, ctx);
    expect(late.choices).toBeUndefined();
  });

  test.each(['J’ai envie de ramen', 'Pour jeudi, j’ai envie de ramen', 'Jeudi soir ou vendredi soir, des ramen'])('« %s » names no single slot', async text => {
    const { service } = setup();
    const response = await service.handleRequest({ ...input, text }, ctx);
    expect(response.choices).toBeUndefined();
  });

  test('a reply that does not name the dish keeps no button', async () => {
    const { service } = setup({ reply: 'Pour jeudi soir, un bol de nouilles au bouillon.' });
    const response = await service.handleRequest({ ...input, text: RAMEN_REQUEST }, ctx);
    expect(response.choices).toBeUndefined();
    expect(response.message).toBe('Pour jeudi soir, un bol de nouilles au bouillon.');
  });

  test('a scope that cannot plan a meal offers nothing', async () => {
    const { service } = setup();
    const response = await service.handleRequest({ ...input, text: RAMEN_REQUEST,
      allowedTools: ['suggest_recipes_for_context', 'read_recipe', 'read_meal_plan'] }, ctx);
    expect(response.choices).toBeUndefined();
  });
});
