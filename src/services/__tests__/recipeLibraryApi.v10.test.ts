import { apiPost } from '@/lib/api';
import { readRecipeLibrary } from '../recipeLibraryApi';

jest.mock('@/lib/api', () => ({ apiPost: jest.fn() }));
const mockPost = jest.mocked(apiPost);
const OWNER = '00000000-0000-4000-8000-000000000001';
const item = {
  reference: { source: 'recipes_catalog', id: '60000000-0000-4000-8000-000000000001' }, name: 'Riz simple', image: null, image_origin: null,
  duration_minutes: 20, servings: 2, origin: 'catalog', can_save: true,
};
const page = { items: [item], total: 1, next_cursor: null, cuisines: [{ key: 'japonaise', label: 'Japonaise' }], calculated_at: '2026-12-07T12:00:00.000Z' };

beforeEach(() => mockPost.mockReset());

describe('library page read by the app (V11-03 E2)', () => {
  test('sends the E2 filters as they are', async () => {
    mockPost.mockResolvedValue(page);
    await readRecipeLibrary(OWNER, { origin: 'all', max_minutes: 30, meal: 'main', difficulty: 'easy', diet: 'vegan', protein: 'tofu', include_unknown: true });
    expect(mockPost.mock.calls[0][1]).toEqual({ origin: 'all', max_minutes: 30, meal: 'main', difficulty: 'easy', diet: 'vegan', protein: 'tofu', include_unknown: true });
  });

  test('reads an answer carrying fields of a later step, without them', async () => {
    mockPost.mockResolvedValue({
      ...page, sort_options: ['added'], hidden_unknown: { count: 2, by_facet: { time: 2, stock: 1 }, reason: 'later' },
      items: [{ ...item, diet_status: 'verify', stock_badge: 'complete', constraint_status: 'compatible' }],
      cuisines: [{ key: 'japonaise', label: 'Japonaise', count: 3 }],
    });
    const result = await readRecipeLibrary(OWNER, { origin: 'all' });
    expect(result.items[0]).toEqual({ ...item, diet_status: 'verify' });
    expect(result.hidden_unknown).toEqual({ count: 2, by_facet: { time: 2 } });
    expect(result.cuisines).toEqual([{ key: 'japonaise', label: 'Japonaise' }]);
    expect(result).not.toHaveProperty('sort_options');
  });

  test('still refuses a malformed known field', async () => {
    mockPost.mockResolvedValue({ ...page, total: -1 });
    await expect(readRecipeLibrary(OWNER, { origin: 'all' })).rejects.toThrow();
    mockPost.mockResolvedValue({ ...page, items: [{ ...item, diet_status: 'incompatible' }] });
    await expect(readRecipeLibrary(OWNER, { origin: 'all' })).rejects.toThrow();
  });
});
