import { benchmarkConfig } from '../../ai/ModelConfig.js';
import { GroceryPhotoRecognizer, PhotoRecognitionError } from '../GroceryPhotoRecognizer.js';
import type { AICompletionRequest } from '../../imports/RecipeExtractionService.js';

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
function recognizer(answer: string | Error) {
  const ai = { complete: jest.fn(async (req: AICompletionRequest) => {
    if (answer instanceof Error) throw answer;
    return { content: answer, model: req.model, usage: { prompt_tokens: 2500, completion_tokens: 300 } };
  }) };
  return { ai, service: new GroceryPhotoRecognizer(ai, benchmarkConfig('baseline')) };
}

test('sends the photos to the vision role and returns a clean French list', async () => {
  const { ai, service } = recognizer(JSON.stringify({ items: [
    { name: ' Lait demi-écrémé ', quantity: 6, unit: 'bouteille', brand: 'Lactel', expiry_date: '2026-11-20', confidence: 'high' },
    { name: 'Pommes', quantity: 0, unit: 'kg', confidence: 'medium' },
    { name: '', quantity: 2 },
    { name: 'Riz', quantity: 1, unit: 'kg', expiry_date: 'bientôt', confidence: 'sure' },
  ] }));
  const result = await service.recognize([{ buffer: JPEG }]);
  expect(result.items).toEqual([
    { name: 'Lait demi-écrémé', quantity: 6, unit: 'bouteille', brand: 'Lactel', expiry_date: '2026-11-20', photo: 1, barcode: null, confidence: 'high' },
    { name: 'Pommes', quantity: null, unit: 'kg', brand: null, expiry_date: null, photo: 1, barcode: null, confidence: 'medium' },
    { name: 'Riz', quantity: 1, unit: 'kg', brand: null, expiry_date: null, photo: 1, barcode: null, confidence: 'low' },
  ]);
  const request = ai.complete.mock.calls[0][0];
  expect(request.model).toBe('gpt-6-luna');
  // Pack names stay in their language; the brand comes apart (« Mayonnaise » + « Kewpie »).
  expect(request.messages[0].content).toContain('Ne le traduis JAMAIS');
  expect(request.messages[1].images).toEqual([{ url: `data:image/jpeg;base64,${JPEG.toString('base64')}`, detail: 'high' }]);
  expect(result.model_receipt.calls[0]).toMatchObject({ role: 'vision', purpose: 'grocery_photo', status: 'completed' });
});

describe('a photo of a dish is described for the chef instead of failing (owner decision, 2026-12-09)', () => {
  test('a dish: no products, a short description, and the prompt says how to tell them apart', async () => {
    const { ai, service } = recognizer(JSON.stringify({ scene: 'plat', items: [],
      description: ' Des pilons de poulet crus, enrobés d’une marinade rouge type tandoori, dans le panier d’un air fryer. ' }));
    const result = await service.recognize([{ buffer: JPEG }]);
    expect(result).toMatchObject({ items: [], scene: 'dish',
      description: 'Des pilons de poulet crus, enrobés d’une marinade rouge type tandoori, dans le panier d’un air fryer.' });
    expect(ai.complete.mock.calls[0][0].messages[0].content).toContain('"plat" si la photo montre un plat');
  });
  test('products seen make it groceries, and a grocery photo carries no description', async () => {
    const { service } = recognizer(JSON.stringify({ scene: 'plat', description: 'Une table', items: [{ name: 'Pommes', confidence: 'high' }] }));
    expect(await service.recognize([{ buffer: JPEG }])).toMatchObject({ scene: 'groceries', description: null });
  });
  test('an older answer without a scene, or nothing seen, is « other » without a description; a long one is cut', async () => {
    expect(await recognizer(JSON.stringify({ items: [] })).service.recognize([{ buffer: JPEG }])).toMatchObject({ scene: 'other', description: null });
    const long = await recognizer(JSON.stringify({ scene: 'autre', items: [], description: 'x'.repeat(400) })).service.recognize([{ buffer: JPEG }]);
    expect(long.description).toHaveLength(300);
  });
});

test('each product names the photo it is seen on and keeps a barcode only with a right check digit', async () => {
  const { service } = recognizer(JSON.stringify({ items: [
    { name: 'Mayonnaise', brand: 'Kewpie', quantity: 310, unit: 'ml', photo: 2, barcode: '3017620422003', confidence: 'high' },
    { name: 'Riz', quantity: 1, unit: 'kg', photo: 7, barcode: '3017620422004', confidence: 'high' },
    { name: 'Thé', quantity: 1, unit: 'boîte', barcode: ' 96385074 ', confidence: 'high' },
  ] }));
  const { items } = await service.recognize([{ buffer: JPEG }, { buffer: JPEG }]);
  expect(items.map(({ name, photo, barcode }) => ({ name, photo, barcode }))).toEqual([
    { name: 'Mayonnaise', photo: 2, barcode: '3017620422003' },
    { name: 'Riz', photo: null, barcode: null },
    { name: 'Thé', photo: null, barcode: '96385074' },
  ]);
});

test('refuses no photo, more than 4 photos, or a file that is not an image, before any model call', async () => {
  const { ai, service } = recognizer('{"items":[]}');
  await expect(service.recognize([])).rejects.toMatchObject({ code: 'NO_PHOTO' });
  await expect(service.recognize(Array.from({ length: 5 }, () => ({ buffer: JPEG })))).rejects.toMatchObject({ code: 'TOO_MANY_PHOTOS' });
  await expect(service.recognize([{ buffer: Buffer.from('<html>') }])).rejects.toMatchObject({ code: 'UNSUPPORTED_IMAGE' });
  expect(ai.complete).not.toHaveBeenCalled();
});

test('a provider failure or an unreadable answer is a recognition failure', async () => {
  await expect(recognizer(new Error('AuthenticationError')).service.recognize([{ buffer: JPEG }])).rejects.toBeInstanceOf(PhotoRecognitionError);
  await expect(recognizer('pas du json').service.recognize([{ buffer: JPEG }])).rejects.toMatchObject({ code: 'RECOGNITION_FAILED' });
});
