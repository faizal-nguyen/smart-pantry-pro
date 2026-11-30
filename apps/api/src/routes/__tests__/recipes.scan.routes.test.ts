import express from 'express';
import request from 'supertest';
import { RecipeScanResultSchema } from '@smart/shared';
import { createRecipeScanRouter } from '../recipes.scan.js';
import { logger } from '../../config/logger.js';
import { benchmarkConfig } from '../../services/ai/ModelConfig.js';
import type { AICompletionRequest } from '../../services/imports/RecipeExtractionService.js';
// The limiter double refuses while `limited.now` is set, the way the real one answers once the quota is spent.
const limited = { now: false };
jest.mock('../../middleware/userRateLimit.js', () => ({ userRateLimit: jest.fn(() => ((_req: express.Request, res: express.Response, next: express.NextFunction) =>
  limited.now ? res.status(429).json({ success: false, error: 'Trop de demandes.', code: 'RATE_LIMITED' }) : next())) }));
import { userRateLimit } from '../../middleware/userRateLimit.js';

// V11-06 S3: one photo of a recipe page read into a draft for the form; the photo is never kept.
const USER = '11111111-1111-4111-8111-111111111111';
const SECRET_STEP = 'Ajouter le zeste du citron confit de grand-mère';
const READ = JSON.stringify({
  title: 'Tajine de poulet', ingredients: [{ name: 'poulet', quantity: 1, unit: 'kg' }, { name: 'citron confit', quantity: 2 }, { name: 'olives', quantity: 100, unit: 'g' }],
  instructions: [{ step: 1, description: 'Dorer le poulet.' }, { step: 2, description: SECRET_STEP }], servings: 4,
});

function jpeg(width: number, height: number, extra = 0): Buffer {
  const sof = Buffer.alloc(19);
  sof.set([0xff, 0xc0, 0x00, 0x11, 0x08]);
  sof.writeUInt16BE(height, 5); sof.writeUInt16BE(width, 7);
  return Buffer.concat([Buffer.from([0xff, 0xd8]), sof, Buffer.alloc(extra)]);
}
const PHOTO = jpeg(1500, 2000);

function setup({ authenticated = true, answer = READ as string | Error } = {}) {
  const ai = { complete: jest.fn(async (req: AICompletionRequest) => {
    if (answer instanceof Error) throw answer;
    return { content: answer, model: req.model, usage: { prompt_tokens: 3000, completion_tokens: 300 } };
  }) };
  const app = express(); app.use(express.json());
  app.use((req, _res, next) => { if (authenticated) req.user = { id: USER } as express.Request['user']; next(); });
  app.use('/recipes/scan', createRecipeScanRouter({ ai: ai as never, modelConfig: benchmarkConfig('luna') }));
  return { app, ai };
}
const scan = (app: express.Express, files: Array<[Buffer, string]> = [[PHOTO, 'image/jpeg']]) => {
  const call = request(app).post('/recipes/scan');
  files.forEach(([body, type], index) => call.attach('photo', body, { filename: `page-${index}.jpg`, contentType: type }));
  return call;
};

test('a page photo is read for the session user and comes back as a draft to review, never the photo', async () => {
  const { app, ai } = setup();
  const response = await scan(app).expect(200);
  expect(response.body).toMatchObject({ success: true, code: 'RECIPE_SCANNED' });
  const result = RecipeScanResultSchema.parse(response.body.data);
  expect(result.draft).toMatchObject({ title: 'Tajine de poulet', servings: 4, source: { platform: 'manual', extractionMethod: 'screenshot_ocr' } });
  expect(result.draft.ingredients.map(item => item.name)).toEqual(['poulet', 'citron confit', 'olives']);
  expect(result.adaptations).toEqual([]);
  expect(response.body.data).not.toHaveProperty('model_receipt');
  expect(JSON.stringify(response.body)).not.toContain(PHOTO.toString('base64'));
  expect(ai.complete).toHaveBeenCalledTimes(1);
});

test('a scan is bounded at 20 per hour, 200 premium', () => {
  setup();
  expect(jest.mocked(userRateLimit).mock.calls.map(([options]) => options)).toContainEqual(
    expect.objectContaining({ key: 'recipes.scan', freeMax: 20, premiumMax: 200, windowMs: 3_600_000 }));
});

test('a spent quota refuses before the upload is even read', async () => {
  const { app, ai } = setup();
  limited.now = true;
  try {
    // Two photos: read first, the upload would be refused as 400 RECIPE_PHOTO_INVALID.
    expect((await scan(app, [[PHOTO, 'image/jpeg'], [PHOTO, 'image/jpeg']]).expect(429)).body.code).toBe('RATE_LIMITED');
  } finally { limited.now = false; }
  expect(ai.complete).not.toHaveBeenCalled();
});

test('a photo declared as octet-stream is judged by its bytes', async () => {
  const { app } = setup();
  await scan(app, [[PHOTO, 'application/octet-stream']]).expect(200);
  expect((await scan(app, [[Buffer.from('<html>'), 'application/octet-stream']]).expect(415)).body.code).toBe('UNSUPPORTED_IMAGE');
});

test('no session, no photo, two photos, a heavy file, bytes that are not an image, or a size out of bounds: nothing is read', async () => {
  const { app, ai } = setup();
  await scan(setup({ authenticated: false }).app).expect(401);
  expect((await scan(app, []).expect(400)).body.code).toBe('RECIPE_PHOTO_MISSING');
  expect((await scan(app, [[PHOTO, 'image/jpeg'], [PHOTO, 'image/jpeg']]).expect(400)).body.code).toBe('RECIPE_PHOTO_INVALID');
  expect((await scan(app, [[jpeg(1500, 2000, 4 * 1024 * 1024), 'image/jpeg']]).expect(413)).body.code).toBe('RECIPE_PHOTO_TOO_LARGE');
  expect((await scan(app, [[Buffer.from('<html>'), 'image/jpeg']]).expect(415)).body.code).toBe('UNSUPPORTED_IMAGE');
  expect((await scan(app, [[PHOTO, 'application/pdf']]).expect(415)).body.code).toBe('UNSUPPORTED_IMAGE');
  expect((await scan(app, [[jpeg(150, 900), 'image/jpeg']]).expect(422)).body.code).toBe('RECIPE_SCAN_IMAGE_SIZE');
  expect(ai.complete).not.toHaveBeenCalled();
});

test('a reading that fails is said in words, never in the provider words', async () => {
  for (const [answer, status, code] of [
    [JSON.stringify({ title: '', ingredients: [], instructions: [] }), 422, 'RECIPE_SCAN_UNREADABLE'],
    [Object.assign(new Error('provider down'), { status: 400 }), 502, 'RECIPE_SCAN_FAILED'],
    [new Error('OPENAI_API_KEY_NOT_CONFIGURED'), 503, 'RECIPE_SCAN_UNAVAILABLE'],
  ] as Array<[string | Error, number, string]>) {
    const log = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      const response = await scan(setup({ answer }).app).expect(status);
      expect(response.body).toMatchObject({ success: false, code });
      expect(response.body.error).not.toMatch(/provider|OPENAI/);
    } finally { log.mockRestore(); }
  }
});

test('the logs carry counts, codes and durations, never the text of the recipe', async () => {
  const info = jest.spyOn(logger, 'info').mockImplementation(() => undefined);
  try {
    await scan(setup().app).expect(200);
    await scan(setup({ answer: JSON.stringify({ title: SECRET_STEP, ingredients: [], instructions: [] }) }).app).expect(422);
    const logged = JSON.stringify(info.mock.calls);
    expect(info.mock.calls.map(([entry]) => entry)).toEqual([
      expect.objectContaining({ context: 'recipes.scan', ingredients: 3, steps: 2, adaptations: 0, duration_ms: expect.any(Number) }),
      expect.objectContaining({ context: 'recipes.scan', code: 'RECIPE_SCAN_UNREADABLE', duration_ms: expect.any(Number) }),
    ]);
    expect(logged).not.toContain('Tajine');
    expect(logged).not.toContain(SECRET_STEP);
  } finally { info.mockRestore(); }
});
