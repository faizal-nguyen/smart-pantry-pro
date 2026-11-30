/**
 * V11-06 S3 — `POST /api/v1/recipes/scan`: one photo of a recipe page (multipart field `photo`, 4 MB at
 * most, under Vercel's 4.5 MB request limit), checked by its bytes and size, read by the vision role
 * into a draft. Nothing is stored: neither the photo nor the draft, which comes back to the form for
 * the user to check before saving. 20 scans per hour free, 200 premium, like a receipt.
 * Logs carry counts, codes and durations, never the text of a recipe.
 */
import { Router, type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import type { RecipeScanResult } from '@smart/shared';
import { logError, logger } from '../config/logger.js';
import { userRateLimit } from '../middleware/userRateLimit.js';
import { loadAssistantModelConfig, type AssistantModelConfig } from '../services/ai/ModelConfig.js';
import { createOpenAICompletionClient } from '../services/ai/OpenAITransport.js';
import { RecipePhotoReader, RecipeScanError } from '../services/imports/RecipePhotoReader.js';
import type { AICompletionClient } from '../services/imports/RecipeExtractionService.js';
import { fail, ok } from '../utils/responses.js';

const HOUR = 3_600_000;
const PHOTO_LIMIT_BYTES = 4 * 1024 * 1024;
const UNSUPPORTED = 'Photo en JPEG, PNG ou WebP seulement.';

const photoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: PHOTO_LIMIT_BYTES, files: 1, fields: 0 },
  fileFilter: (_req, file, cb) => {
    // A first filter only: the content is checked by its bytes before the provider (some phones
    // declare a photo as octet-stream).
    if (['image/jpeg', 'image/png', 'image/webp', 'application/octet-stream'].includes(file.mimetype)) { cb(null, true); return; }
    cb(new Error(UNSUPPORTED));
  },
});
function pagePhoto(req: Request, res: Response, next: NextFunction) {
  photoUpload.single('photo')(req, res, (error: unknown) => {
    if (!error) return next();
    if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
      return fail(res, 'Photo trop volumineuse (4 Mo au plus).', 413, 'RECIPE_PHOTO_TOO_LARGE');
    }
    if (error instanceof multer.MulterError) return fail(res, 'Envoie une seule photo de la page.', 400, 'RECIPE_PHOTO_INVALID');
    return fail(res, UNSUPPORTED, 415, 'UNSUPPORTED_IMAGE');
  });
}

export interface RecipeScanRouterOptions {
  /** The provider client and model configuration, injected in tests. */
  ai?: AICompletionClient;
  modelConfig?: AssistantModelConfig;
}

export function createRecipeScanRouter(options: RecipeScanRouterOptions = {}): Router {
  const router = Router();
  const reader = new RecipePhotoReader(options.ai ?? createOpenAICompletionClient(), options.modelConfig ?? loadAssistantModelConfig());

  router.post('/', userRateLimit({ key: 'recipes.scan', freeMax: 20, premiumMax: 200, windowMs: HOUR }), pagePhoto, async (req: Request, res: Response) => {
    if (!req.user?.id) return fail(res, 'Unauthorized', 401, 'UNAUTHORIZED');
    if (!req.file) return fail(res, 'Ajoute la photo de la page.', 400, 'RECIPE_PHOTO_MISSING');
    const started = Date.now();
    try {
      const { draft, adaptations, model_receipt } = await reader.read(req.file.buffer);
      logger.info({ context: 'recipes.scan', ingredients: draft.ingredients.length, steps: draft.instructions.length,
        adaptations: adaptations.length, confidence: draft.confidence, llm_usd: model_receipt.llm_usd, duration_ms: Date.now() - started });
      const result: RecipeScanResult = { draft, adaptations };
      return ok(res, result, 'OK', 'RECIPE_SCANNED');
    } catch (error) {
      if (error instanceof RecipeScanError) {
        logger.info({ context: 'recipes.scan', code: error.code, llm_usd: error.modelReceipt?.llm_usd ?? null, duration_ms: Date.now() - started });
        return fail(res, error.message, error.status, error.code);
      }
      logError(error, { context: 'recipes.scan' });
      return fail(res, 'La lecture de la recette a échoué. Réessaie dans un instant.', 500, 'RECIPE_SCAN_FAILED');
    }
  });

  return router;
}
