import { benchmarkConfig, freezeConfig, modelCatalog } from '../ModelConfig';
import { ModelInvocation } from '../ModelInvocation';

describe('advice role (owner decision, 2026-12-09)', () => {
  test('every preset answers advice questions with the strongest model, within the ordinary output bounds', () => {
    for (const preset of ['baseline', 'luna', 'luna-sol'] as const) {
      const config = benchmarkConfig(preset);

      expect(config.roles.advice).toMatchObject({ model: 'gpt-6.1-sol', effort: 'low', transport: 'responses', maxOutputTokens: 2000, timeoutMs: 30000 });
      expect(config.limits.advice).toEqual({ deadlineMs: 60000, maxUsd: 0.6 });
      // The everyday roles and caps do not move.
      expect(config.roles.dialogue.model).toBe(preset === 'baseline' ? 'gpt-4o-mini' : 'gpt-6-luna');
      expect(config.limits.maxUsd).toBe(0.15);
    }
  });

  test('the advice role keeps the ordinary output bounds, and its caps stay within the extended bounds', () => {
    const base = benchmarkConfig('luna');

    expect(() => freezeConfig({ ...base, roles: { ...base.roles, advice: { ...base.roles.advice, maxOutputTokens: 4000 } }, limits: { ...base.limits } }))
      .toThrow('ASSISTANT_MODEL_INVALID_LIMITS');
    expect(() => freezeConfig({ ...base, roles: { ...base.roles }, limits: { ...base.limits, advice: { deadlineMs: 60000, maxUsd: 2 } } }))
      .toThrow('ASSISTANT_MODEL_INVALID_LIMITS');
    expect(() => freezeConfig({ ...base, roles: { ...base.roles }, limits: { ...base.limits, advice: { deadlineMs: 60000, maxUsd: 0.1 } } }))
      .toThrow('ASSISTANT_MODEL_INVALID_LIMITS');
  });

  test('an invocation keeps the ordinary cost cap until advice is declared', async () => {
    const config = benchmarkConfig('luna');
    const ai = { complete: jest.fn(async (request: { model: string }) => ({ model: request.model, content: 'ok', usage: { prompt_tokens: 10, completion_tokens: 10 } })) };
    // The reservation counts a byte as a token: 80 kB on the strongest model is above 0.15 USD, under 0.60.
    const messages = [{ role: 'user' as const, content: 'x'.repeat(80_000) }];

    const ordinary = new ModelInvocation('a', config, ai as never);
    await expect(ordinary.complete('advice', { messages }, 'tool_selection')).rejects.toThrow('INVOCATION_COST_LIMIT');

    const advice = new ModelInvocation('b', config, ai as never);
    advice.useAdviceLimits();
    await expect(advice.complete('advice', { messages }, 'tool_selection')).resolves.toMatchObject({ content: 'ok' });
  });

  test('the settings screen lists the advice role', () => {
    const catalog = modelCatalog(benchmarkConfig('luna'), 'test');
    expect(catalog.roles.find(role => role.role === 'advice')).toMatchObject({ model: 'gpt-6.1-sol', max_output_tokens: 2000 });
  });
});
