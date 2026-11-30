import { apiPostForm } from '@/lib/api';
import { scanRecipePage } from '../recipeScan';

// V11-06 S3: the photo of a recipe page sent for its owner; the recipe read is checked before it fills the form.
const OWNER = '00000000-0000-4000-8000-000000000001';
jest.mock('@/lib/api', () => ({ apiPostForm: jest.fn(), ApiError: class extends Error {
  status: number; code?: string;
  constructor(message: string, options: { status: number; code?: string }) { super(message); this.status = options.status; this.code = options.code; }
} }));
const draft = {
  title: 'Tarte', ingredients: [{ name: 'farine', quantity: 250, unit: 'g' }], instructions: [{ step: 1, description: 'Cuire.' }], tags: [],
  source: { platform: 'manual', importedAt: '2026-11-30T10:00:00.000Z', extractionMethod: 'screenshot_ocr' }, confidence: 0.7, extractionWarnings: [],
};
beforeEach(() => jest.clearAllMocks());

test('the photo leaves as the field « photo » for its owner; the recipe read is checked before it is used', async () => {
  const result = { draft, adaptations: [{ path: 'ingredients.0.name', from: 'lardons', to: 'beef bacon en des' }] };
  jest.mocked(apiPostForm).mockResolvedValueOnce(result);
  const controller = new AbortController();
  const photo = new Blob(['jpeg'], { type: 'image/jpeg' });
  await expect(scanRecipePage(OWNER, photo, controller.signal)).resolves.toEqual(result);
  const [path, form, options] = jest.mocked(apiPostForm).mock.calls[0];
  expect(path).toBe('/v1/recipes/scan');
  expect((form as FormData).get('photo')).toBeInstanceOf(Blob);
  expect(options).toEqual({ expectedUserId: OWNER, signal: controller.signal });

  jest.mocked(apiPostForm).mockResolvedValueOnce({ draft: { ...draft, title: '' }, adaptations: [] });
  await expect(scanRecipePage(OWNER, photo)).rejects.toMatchObject({ code: 'INVALID_RECIPE_SCAN', status: 503 });
  jest.mocked(apiPostForm).mockResolvedValueOnce({ draft });
  await expect(scanRecipePage(OWNER, photo)).rejects.toMatchObject({ code: 'INVALID_RECIPE_SCAN' });
});
