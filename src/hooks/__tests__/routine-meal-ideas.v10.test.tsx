import type { ReactNode } from 'react';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useRoutineMealIdeas } from '../useRoutineMealIdeas';
import { postRecommendationSuggest, type RecommendationResultView } from '@/services/recommendationsApi';

// Home fix 2026-12-06: a home left open overnight reads the ideas again after midnight in Paris; the
// server ranks them for the new day (a recipe shown the day before goes down).
const OWNER = '00000000-0000-4000-8000-000000000001';
const channel = { on: () => channel, subscribe: () => channel };
jest.mock('@/integrations/supabase/client', () => ({ supabase: { channel: () => channel, removeChannel: jest.fn() } }));
jest.mock('../useAuthenticatedUser', () => ({ useAuthSessionOptional: () => ({ user: { id: OWNER } }) }));
jest.mock('../usePersonalization', () => ({ usePersonalization: () => ({ personalizationData: { dietaryPreferences: [] }, error: null }) }));
jest.mock('../useNutritionProfile', () => ({ useNutritionProfile: () => ({ data: { profile: { version: 1 } }, error: null, isLoading: false, isError: false, refetch: jest.fn() }) }));
jest.mock('@/services/recommendationsApi', () => ({ postRecommendationSuggest: jest.fn() }));
jest.mock('@/lib/agentEvents', () => ({ useAgentDbInvalidation: jest.fn() }));

const result: RecommendationResultView = { cookable_now: [], almost_cookable: [], recent_suggestions: [], verify_suggestions: [], excluded_suggestions: [], total_user_recipes: 0, pipeline_version: 3, profile_version: 1, calculated_at: '', has_constraints: false };

beforeEach(() => {
  jest.mocked(postRecommendationSuggest).mockReset().mockResolvedValue(result);
  // Only the clock is fake: React Query keeps its own timers.
  jest.useFakeTimers({ doNotFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'clearImmediate', 'queueMicrotask', 'nextTick', 'performance', 'requestAnimationFrame', 'cancelAnimationFrame', 'requestIdleCallback', 'cancelIdleCallback', 'hrtime'] });
});
afterEach(() => { jest.useRealTimers(); });

test('the same day reads the ideas once; past midnight in Paris they are read again', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  // 23:59 in Paris on the 6th (UTC+1 in December).
  jest.setSystemTime(new Date('2026-12-06T22:59:00Z'));
  const hook = renderHook(() => useRoutineMealIdeas({ goal: 'tonight' }), { wrapper });
  await waitFor(() => expect(hook.result.current.data).toBeDefined());
  hook.rerender();
  expect(postRecommendationSuggest).toHaveBeenCalledTimes(1);
  // 00:01 in Paris on the 7th, while UTC is still the 6th.
  jest.setSystemTime(new Date('2026-12-06T23:01:00Z'));
  hook.rerender();
  await waitFor(() => expect(postRecommendationSuggest).toHaveBeenCalledTimes(2));
});

// Review 2026-12-06: the home passes its own clock, the one its recipe of the day follows; the ideas are
// read again on the same tick.
test('the day of the clock given is the day of the ideas', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  jest.setSystemTime(new Date('2026-12-06T12:00:00Z'));
  const hook = renderHook(({ now }: { now: Date }) => useRoutineMealIdeas({ goal: 'tonight' }, now), { wrapper, initialProps: { now: new Date('2026-12-06T12:00:00Z') } });
  await waitFor(() => expect(hook.result.current.data).toBeDefined());
  hook.rerender({ now: new Date('2026-12-06T22:30:00Z') });
  expect(postRecommendationSuggest).toHaveBeenCalledTimes(1);
  hook.rerender({ now: new Date('2026-12-07T08:00:00Z') });
  await waitFor(() => expect(postRecommendationSuggest).toHaveBeenCalledTimes(2));
});

// Home fix 2026-12-07: the featured layout asks the server for the recipe of the day and sends back the one
// this device showed today. That memory is read when the ideas are read; writing it does not read them again.
describe('the recipe of the day', () => {
  const ID = '6f1c2a4e-1b7d-4c39-9a51-2f0e8d7c6b5a';
  const now = new Date('2026-12-07T11:00:00Z');
  const read = async (rotate: boolean) => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    const hook = renderHook(() => useRoutineMealIdeas({ goal: 'tonight' }, now, rotate), { wrapper });
    await waitFor(() => expect(hook.result.current.data).toBeDefined());
    return hook;
  };
  beforeEach(() => { localStorage.clear(); jest.setSystemTime(now); });

  test('asked with the recipe kept today, nothing kept from another day', async () => {
    localStorage.setItem(`v10-routine:${OWNER}:daily-pick`, JSON.stringify({ date: '2026-12-07', key: `recipes:${ID}` }));
    await read(true);
    expect(postRecommendationSuggest).toHaveBeenLastCalledWith(expect.objectContaining({ dailyPick: { keep: `recipes:${ID}` } }), OWNER);
    localStorage.setItem(`v10-routine:${OWNER}:daily-pick`, JSON.stringify({ date: '2026-12-06', key: `recipes:${ID}` }));
    await read(true);
    expect(postRecommendationSuggest).toHaveBeenLastCalledWith(expect.objectContaining({ dailyPick: { keep: null } }), OWNER);
  });

  test('the full list does not ask for it', async () => {
    await read(false);
    expect(jest.mocked(postRecommendationSuggest).mock.calls[0][0]).not.toHaveProperty('dailyPick');
  });

  test('remembering the recipe of the day does not read the ideas again', async () => {
    const hook = await read(true);
    localStorage.setItem(`v10-routine:${OWNER}:daily-pick`, JSON.stringify({ date: '2026-12-07', key: `recipes:${ID}` }));
    hook.rerender();
    expect(postRecommendationSuggest).toHaveBeenCalledTimes(1);
  });
});
