import { benchmarkConfig, freezeConfig } from '../ModelConfig';
import { ModelInvocation } from '../ModelInvocation';

describe('planning role', () => {
  test('every preset writes week plans with the strongest model and its own bounds', () => {
    for (const preset of ['baseline', 'luna', 'luna-sol'] as const) {
      const config = benchmarkConfig(preset);

      expect(config.roles.planning).toMatchObject({ model: 'gpt-6.1-sol', maxOutputTokens: 4000, timeoutMs: 60000 });
      expect(config.limits.planning).toEqual({ deadlineMs: 90000, maxUsd: 0.4 });
      // The other roles keep their bounds.
      expect(config.roles.dialogue.maxOutputTokens).toBe(1500);
      expect(config.limits.maxUsd).toBe(0.15);
    }
  });

  test('only the planning role may exceed the ordinary output and time bounds', () => {
    const base = benchmarkConfig('luna');

    expect(() => freezeConfig({ ...base, roles: { ...base.roles, dialogue: { ...base.roles.dialogue, maxOutputTokens: 4000 } }, limits: { ...base.limits } }))
      .toThrow('ASSISTANT_MODEL_INVALID_LIMITS');
    expect(() => freezeConfig({ ...base, roles: { ...base.roles, planning: { ...base.roles.planning, maxOutputTokens: 8000 } }, limits: { ...base.limits } }))
      .toThrow('ASSISTANT_MODEL_INVALID_LIMITS');
    expect(() => freezeConfig({ ...base, roles: { ...base.roles }, limits: { ...base.limits, planning: { deadlineMs: 90000, maxUsd: 2 } } }))
      .toThrow('ASSISTANT_MODEL_INVALID_LIMITS');
  });

  test('an invocation keeps the ordinary cost cap until planning is declared', async () => {
    const config = benchmarkConfig('luna');
    const ai = { complete: jest.fn(async (request: { model: string }) => ({ model: request.model, content: 'ok', usage: { prompt_tokens: 10, completion_tokens: 10 } })) };
    // The reservation counts a byte as a token: 80 kB on the strongest model is above 0.15 USD, under 0.40.
    const messages = [{ role: 'user' as const, content: 'x'.repeat(80_000) }];

    const ordinary = new ModelInvocation('a', config, ai as never);
    await expect(ordinary.complete('planning', { messages }, 'synthesis')).rejects.toThrow('INVOCATION_COST_LIMIT');

    const planning = new ModelInvocation('b', config, ai as never);
    planning.usePlanningLimits();
    await expect(planning.complete('planning', { messages }, 'synthesis')).resolves.toMatchObject({ content: 'ok' });
  });
});
