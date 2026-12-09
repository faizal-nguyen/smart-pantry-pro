/**
 * Reads photos of groceries and lists the products seen, for the owner to
 * review before anything enters the stock. Writes nothing: the photos are
 * sent to the vision role (store:false at the provider) and dropped with
 * the request.
 *
 * A photo of a dish or of food being cooked is not an error: the same call
 * describes it in a sentence, which goes with the person's question to the
 * chef (owner decision, 2026-12-09: a photo of marinated drumsticks used to
 * stop at « Aucune course reconnue » and the question was never sent).
 */
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { AssistantModelReceipt } from '@smart/shared';

import type { AssistantModelConfig } from '../ai/ModelConfig.js';
import { ModelInvocation } from '../ai/ModelInvocation.js';
import { providerErrorSummary } from '../ai/OpenAITransport.js';
import { sniffImageMime } from '../media/ThumbnailSnapshotService.js';
import { isValidGtin } from '../products/gtin.js';
import type { AICompletionClient } from '../imports/RecipeExtractionService.js';

export const MAX_PHOTOS = 4;
const MAX_ITEMS = 60;
const PROVIDER_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

const PROMPT = `Tu lis des photos de courses alimentaires posees chez quelqu'un, pour remplir son stock.

Reponds UNIQUEMENT en JSON : { "scene": "courses" | "plat" | "autre", "description"?: string, "items": [{ "name": string, "quantity"?: number, "unit"?: string, "brand"?: string, "expiry_date"?: "AAAA-MM-JJ", "photo": number, "barcode"?: string, "confidence": "high" | "medium" | "low" }] }

REGLES :
- Un element par produit distinct ; regroupe les exemplaires identiques et compte-les dans "quantity".
- "name" : le nom du produit tel qu'il est imprime sur l'emballage, dans sa langue d'origine. Ne le traduis JAMAIS. Sans la marque. Garde les precisions imprimees qui distinguent le produit (100 % cacao, de cuisine, demi-ecreme, piquant...). Ex. "Spice Paste for Szechuan Chilli Ginger Garlic Stir Fry", "Mayonnaise", "Cacao en poudre 100 % cacao".
- Produit sans etiquette (fruits, legumes en vrac) : un nom francais court (ex. "Pommes").
- "brand" : la marque imprimee, a part (ex. "Asian Home Gourmet", "Kewpie", "Cailler").
- Lis l'emballage : un poids ou un volume net imprime donne quantity + unit (g, kg, ml, cl, l). Sinon compte les exemplaires avec unit "piece", ou un contenant visible (paquet, boite, sachet, bouteille, pot, brique).
- "brand" et "expiry_date" seulement s'ils sont lisibles sur la photo.
- "photo" : le numero de la photo (1 = la premiere) ou le produit se voit le mieux.
- "barcode" : les chiffres imprimes sous le code-barres (8, 12 ou 13 chiffres), seulement s'ils sont TOUS lisibles. Sinon omets-le.
- "confidence" : high si le produit et sa quantite sont nets, medium si l'un des deux est deduit, low si tu devines.
- Ignore ce qui n'est pas alimentaire (sacs, ticket, ustensiles). N'invente aucun produit cache ou hors champ.
- "scene" : "courses" si des produits a ranger sont visibles (emballages, fruits et legumes crus) ; "plat" si la photo montre un plat, une preparation ou des aliments en train d'etre cuisines (marinade, cuisson, assiette servie) ; "autre" sinon.
- Pour "plat" ou "autre" : "items" vide, et "description" en une ou deux phrases en francais, 300 caracteres au plus, de ce qui est visible et utile pour cuisiner : les aliments, la preparation, l'etat de cuisson, l'ustensile ou l'appareil. Decris seulement ce qui se voit ; n'invente ni ingredient cache ni recette.
- Pour "courses" : pas de "description".`;

export type PhotoRecognitionErrorCode = 'NO_PHOTO' | 'TOO_MANY_PHOTOS' | 'UNSUPPORTED_IMAGE' | 'RECOGNITION_FAILED';
export class PhotoRecognitionError extends Error {
  constructor(readonly code: PhotoRecognitionErrorCode, message: string) { super(message); }
}

export interface RecognizedGrocery {
  name: string;
  quantity: number | null;
  unit: string | null;
  brand: string | null;
  expiry_date: string | null;
  /** 1-based number of the photo the product is best seen on. */
  photo: number | null;
  /** EAN/UPC read under the barcode, check digit verified. */
  barcode: string | null;
  confidence: 'high' | 'medium' | 'low';
}
/** What the photos show: products to put away, a dish or food being cooked, or something else. */
export type PhotoScene = 'groceries' | 'dish' | 'other';
export interface GroceryPhotoRecognition {
  items: RecognizedGrocery[];
  scene: PhotoScene;
  /** A sentence on a dish or another scene, for the chef; null for groceries. */
  description: string | null;
  model_receipt: AssistantModelReceipt;
  duration_ms: number;
}

const text = (max: number) => z.unknown().transform(value => typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : null);
const ItemSchema = z.object({
  name: text(120),
  quantity: z.unknown().transform(value => typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= 1e6 ? value : null),
  unit: text(40),
  brand: text(80),
  expiry_date: z.unknown().transform(value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null),
  photo: z.unknown().transform(value => typeof value === 'number' && Number.isInteger(value) ? value : null),
  barcode: z.unknown().transform(value => {
    const digits = typeof value === 'string' || typeof value === 'number' ? String(value).replace(/\s/g, '') : '';
    return isValidGtin(digits) ? digits : null;
  }),
  confidence: z.unknown().transform(value => value === 'high' || value === 'medium' ? value : 'low' as const),
});
const MAX_DESCRIPTION = 300;
const AnswerSchema = z.object({ items: z.array(z.unknown()), scene: z.unknown().optional(), description: text(MAX_DESCRIPTION).optional() });

/** Products seen make it groceries, whatever the scene says; a description only for a dish or another scene. */
function sceneOf(answer: z.infer<typeof AnswerSchema>, itemCount: number): { scene: PhotoScene; description: string | null } {
  if (itemCount > 0) return { scene: 'groceries', description: null };
  const scene: PhotoScene = answer.scene === 'plat' ? 'dish' : answer.scene === 'courses' ? 'groceries' : 'other';
  return { scene, description: scene === 'groceries' ? null : answer.description ?? null };
}

/** The photo number when it names one of the photos sent; the only photo otherwise. */
function photoNumber(value: number | null, count: number): number | null {
  if (value !== null && value >= 1 && value <= count) return value;
  return count === 1 ? 1 : null;
}

export class GroceryPhotoRecognizer {
  constructor(private readonly ai: AICompletionClient, private readonly modelConfig: AssistantModelConfig) {}

  async recognize(photos: ReadonlyArray<{ buffer: Buffer }>): Promise<GroceryPhotoRecognition> {
    if (photos.length === 0) throw new PhotoRecognitionError('NO_PHOTO', 'Ajoute au moins une photo.');
    if (photos.length > MAX_PHOTOS) throw new PhotoRecognitionError('TOO_MANY_PHOTOS', `${MAX_PHOTOS} photos au plus.`);
    const images = photos.map(({ buffer }) => {
      const mime = sniffImageMime(buffer);
      if (!mime || !PROVIDER_IMAGE_TYPES.has(mime)) throw new PhotoRecognitionError('UNSUPPORTED_IMAGE', 'Photo en JPEG, PNG ou WebP seulement.');
      return { url: `data:${mime};base64,${buffer.toString('base64')}`, detail: 'high' as const };
    });

    const started = Date.now();
    const invocation = new ModelInvocation(randomUUID(), this.modelConfig, this.ai);
    let content: string;
    try {
      const response = await invocation.complete('vision', {
        messages: [
          { role: 'system', content: PROMPT },
          { role: 'user', content: 'Lis ces photos : les courses visibles, ou le plat qu\'elles montrent.', images },
        ],
        response_format: { type: 'json_object' },
        temperature: 0,
      }, 'grocery_photo');
      content = response.content ?? '';
    } catch (error) {
      console.warn('[assistant.photos] recognition failed:', providerErrorSummary(error));
      throw new PhotoRecognitionError('RECOGNITION_FAILED', 'La lecture des photos a échoué. Réessaie.');
    }

    let answer: z.infer<typeof AnswerSchema>;
    try { answer = AnswerSchema.parse(JSON.parse(content)); }
    catch { throw new PhotoRecognitionError('RECOGNITION_FAILED', 'La lecture des photos a échoué. Réessaie.'); }
    const items = answer.items
      .map(item => ItemSchema.safeParse(item && typeof item === 'object' ? item : {}))
      .flatMap((parsed): RecognizedGrocery[] => parsed.success && parsed.data.name ? [{
        name: parsed.data.name, quantity: parsed.data.quantity ?? null, unit: parsed.data.unit ?? null,
        brand: parsed.data.brand ?? null, expiry_date: parsed.data.expiry_date ?? null,
        photo: photoNumber(parsed.data.photo ?? null, photos.length), barcode: parsed.data.barcode ?? null,
        confidence: parsed.data.confidence ?? 'low',
      }] : [])
      .slice(0, MAX_ITEMS);
    return { items, ...sceneOf(answer, items.length), model_receipt: invocation.receipt(), duration_ms: Date.now() - started };
  }
}
