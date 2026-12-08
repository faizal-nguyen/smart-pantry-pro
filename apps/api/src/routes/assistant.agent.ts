import { AssistantSessionMessagesSchema } from '@smart/shared';
import { loadAssistantModelConfig, modelCatalog } from '../services/ai/ModelConfig.js';
import { PRICING_VERSION } from '../services/ai/ModelPricing.js';
/**
 * PRP-221 J5 — Assistant agent routes.
 *
 *   POST /api/assistant/transcribe           multipart audio  → text only (V10-03E)
 *   POST /api/assistant/voice                multipart audio  → plan (historical)
 *   POST /api/assistant/text                 JSON utterance   → plan
 *   POST /api/assistant/actions/execute      confirmation     → exec
 *   POST /api/assistant/actions/:id/undo     undo a row       → exec
 *
 * The chat-streaming router (`assistantRouter` in routes/assistant.ts)
 * stays mounted at the same /api/assistant prefix on path `/`. This
 * router handles distinct sub-paths only, so no collision.
 */
import { createHash, randomUUID } from 'node:crypto';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';

import { Router, type Request, type Response, type NextFunction } from 'express';
import multer from 'multer';
import { z } from 'zod';
import type { SupabaseClient } from '@supabase/supabase-js';

import { createAuthMiddleware } from '../middleware/auth.middleware.js';
import { userRateLimit } from '../middleware/userRateLimit.js';
import { ok, fail } from '../utils/responses.js';

import {
  VoiceAgentService,
  VoiceAgentError,
  type VoiceAgentRequestInput,
} from '../services/assistant/VoiceAgentService.js';
import { ToolRegistry } from '../services/assistant/ToolRegistry.js';
import { ActionLogWriter } from '../services/assistant/ActionLogWriter.js';
import { ConfirmationTokenSigner } from '../services/assistant/ConfirmationTokenSigner.js';
import { MemoryService } from '../services/assistant/MemoryService.js';
import { ContextBuilder } from '../services/assistant/ContextBuilder.js';
import { MemoryExtractor } from '../services/assistant/MemoryExtractor.js';
import { registerMemoryHandlers } from '../services/assistant/handlers/memory.js';
import { CookingJournalService } from '../services/cooking/CookingJournalService.js';
import { StockCommandError, StockCommandService } from '../services/stock/StockCommandService.js';
import type { Database } from '../types/supabase.js';
import { ToolHandlerRegistry, ToolHandlerNotFoundError, type ToolExecutionContext } from '../services/assistant/handlers/types.js';
import { registerReadHandlers } from '../services/assistant/handlers/read.js';
import { registerWriteHandlers } from '../services/assistant/handlers/write.js';
import { registerMenuHandlers } from '../services/assistant/handlers/menu.js';
import { registerInternalHandlers } from '../services/assistant/handlers/internal.js';
import { registerHighHandlers } from '../services/assistant/handlers/high.js';
import { registerMetaHandlers } from '../services/assistant/handlers/meta.js';
import { SocialImportRepository } from '../services/imports/SocialImportRepository.js';
import { SocialImportService } from '../services/imports/SocialImportService.js';
import {
  defaultExtractionService,
  saveImportedDraftAsRecipe,
} from '../services/imports/index.js';
import { ProductResolver } from '../services/assistant/ProductResolver.js';
import { ProductIntelligenceService } from '../services/products/ProductIntelligenceService.js';
import { waitUntil } from '@vercel/functions';
import { GroceryPhotoRecognizer, MAX_PHOTOS, PhotoRecognitionError } from '../services/assistant/GroceryPhotoRecognizer.js';
import { sniffImageMime } from '../services/media/ThumbnailSnapshotService.js';
import { EmbeddingService } from '../services/products/EmbeddingService.js';
import { RecommendationEngine } from '../services/recommendations/RecommendationEngine.js';
import { NutritionProfileService } from '../services/recommendations/NutritionProfileService.js';
import { RecommendationEventWriter } from '../services/recommendations/RecommendationEventWriter.js';
import { RecipePolicySanitizer } from '../services/recipeQuality/RecipePolicySanitizer.js';
import {
  createOpenAICompletionClient,
  type AICompletionClient,
} from '../services/imports/RecipeExtractionService.js';
import {
  createSpeechTranscriber,
  detectAudioFormat,
  type SpeechTranscriber,
} from '../services/media/SpeechTranscriber.js';

const DEFAULT_AUDIO_LIMIT_BYTES = 25 * 1024 * 1024; // provider hard cap
const audioLimitBytes = (() => {
  const raw = process.env.ASSISTANT_AUDIO_MAX_BYTES;
  const parsed = raw ? Number.parseInt(raw, 10) : NaN;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_AUDIO_LIMIT_BYTES;
})();
/**
 * V10-03E — a dictation lasts at most 60 s. Browser recordings carry no
 * reliable duration header (Chrome WebM, fragmented MP4), so the server bound
 * is the size: 3 MB is 60 s at 400 kbps, well above what browsers record, and
 * caps the cost of a forged long upload at a few cents.
 */
const MAX_DICTATION_SECONDS = 60;
const DICTATION_LIMIT_BYTES = Math.min(3 * 1024 * 1024, audioLimitBytes);

const ALLOWED_AUDIO_MIME = new Set([
  'audio/mp4',
  'audio/m4a',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/webm',
  'audio/ogg',
]);

function singleAudio(limitBytes: number) {
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: limitBytes },
    fileFilter: (_req, file, cb) => {
      // The declared type is only a first filter: the content is checked by
      // detectAudioFormat before the file reaches the provider.
      const declared = file.mimetype.split(';')[0].trim();
      if (ALLOWED_AUDIO_MIME.has(declared)) {
        cb(null, true);
        return;
      }
      cb(new Error('Format audio non supporté.'));
    },
  });
  return (req: Request, res: Response, next: NextFunction) => {
    upload.single('audio')(req, res, (error) => {
      if (!error) return next();
      if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
        return fail(res, `Audio trop volumineux (max ${limitBytes} octets).`, 413, 'AUDIO_TOO_LARGE');
      }
      return fail(res, error, 415, 'UNSUPPORTED_AUDIO');
    });
  };
}
const multerSingleAudio = singleAudio(audioLimitBytes);
const multerDictationAudio = singleAudio(DICTATION_LIMIT_BYTES);

// Photos are resized on the phone (~300 KB): 1 MB each keeps 4 of them under
// Vercel's 4.5 MB request limit.
const PHOTO_LIMIT_BYTES = 1024 * 1024;
const photoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: PHOTO_LIMIT_BYTES, files: MAX_PHOTOS },
  fileFilter: (_req, file, cb) => {
    // A first filter only: the content is checked by its bytes before the provider.
    if (['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) { cb(null, true); return; }
    cb(new Error('Photo en JPEG, PNG ou WebP seulement.'));
  },
});
function groceryPhotos(req: Request, res: Response, next: NextFunction) {
  photoUpload.array('photos', MAX_PHOTOS)(req, res, (error) => {
    if (!error) return next();
    if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
      return fail(res, 'Photo trop volumineuse (1 Mo au plus).', 413, 'PHOTO_TOO_LARGE');
    }
    if (error instanceof multer.MulterError) return fail(res, `${MAX_PHOTOS} photos au plus.`, 400, 'TOO_MANY_PHOTOS');
    return fail(res, error, 415, 'UNSUPPORTED_IMAGE');
  });
}

/**
 * Uploads the kept grocery photos into the owner's private folder, with the
 * owner's session (Storage policies, account deletion). Paths depend only on
 * the request, so a replayed add carries the same items; a photo that failed
 * to upload simply shows no picture.
 */
async function keepGroceryPhotos(
  client: ToolExecutionContext['userClient'], userId: string, requestId: string, files: ReadonlyArray<Express.Multer.File>
): Promise<{ paths: Array<string | undefined>; saved: number }> {
  const uploads = await Promise.all(files.map(async (file, index) => {
    if (sniffImageMime(file.buffer) !== 'image/jpeg') return { path: undefined, saved: false };
    const path = `users/${userId}/groceries/${requestId}-${index + 1}.jpg`;
    const { error } = await client.storage.from('grocery-photos').upload(path, file.buffer, { contentType: 'image/jpeg', upsert: true });
    if (error) console.warn('[assistant.photos.add] photo not kept:', error.message);
    return { path: error ? undefined : path, saved: !error };
  }));
  return { paths: uploads.map(upload => upload.path), saved: uploads.filter(upload => upload.saved).length };
}

// ---- Body schemas ---------------------------------------------------

const TextRequestSchema = z.object({
  text: z.string().min(1).max(4000),
  client_request_id: z.string().uuid(),
  language: z.string().regex(/^[a-z]{2}$/i).optional(),
  allowed_tools: z.array(z.string().min(1).max(64)).optional(),
  grocery_review_pending: z.boolean().optional(),
  // PRP-223 PR3 — optional conversation handle. Unknown/cross-user ids
  // fall back to a fresh conversation in the service.
  conversation_id: z.string().uuid().optional(),
  session_messages: AssistantSessionMessagesSchema.optional(),
  session_revision: z.number().int().nonnegative().optional(),
  // A tapped « Laquelle ? » answer or menu offer: its exact action, prepared without a model call.
  choice: z.object({
    tool: z.enum(['cook_recipe', 'add_recipe_to_meal_plan', 'delete_recipe', 'move_meal_plan_entry']),
    args: z.record(z.unknown()),
  }).strict().optional(),
});

const VoiceFormFieldsSchema = z.object({
  client_request_id: z.string().uuid(),
  language: z.string().regex(/^[a-z]{2}$/i).optional(),
  audio_duration_seconds: z.coerce.number().nonnegative().optional(),
  allowed_tools: z.string().optional(), // comma-separated in form data
  conversation_id: z.string().uuid().optional(), // PRP-223 PR3
  session_messages: z.preprocess(value => { if (typeof value !== 'string') return value; try { return JSON.parse(value); } catch { return null; } }, AssistantSessionMessagesSchema.optional()),
  session_revision: z.coerce.number().int().nonnegative().optional(),
});

// V10-03E — dictation form fields. Languages are bounded hints only.
const TranscribeFormFieldsSchema = z.object({
  client_request_id: z.string().uuid(),
  languages: z.string().max(20).optional()
    .transform(value => value?.split(',').map(code => code.trim().toLowerCase()).filter(Boolean) ?? [])
    .refine(codes => codes.length <= 3 && codes.every(code => /^[a-z]{2}$/.test(code)), 'languages'),
  audio_duration_seconds: z.coerce.number().nonnegative().optional(),
});

const ConfirmRequestSchema = z.object({
  confirmation_token: z.string().min(1).max(2000),
});

// PRP-239 PR-D, V11-07 — body for /api/assistant/save-chef-idea. The person reviewed the recipe in
// the dialog (prefilled from the chef's text); the server still sanitizes it (pork, alcohol) before it
// is saved by the save_recipe stock command, atomic and idempotent on command_id.
const ChefIdeaSaveSchema = z.object({
  command_id: z.string().uuid(),
  title: z.string().min(1).max(200),
  description: z.string().max(2000).optional(),
  servings: z.number().int().min(1).max(100),
  minutes: z.number().int().min(0).max(10080).optional(),
  instructions: z.array(z.string().min(1).max(1000)).min(1).max(50),
  ingredients: z
    .array(
      z.object({
        name: z.string().min(1).max(200),
        quantity: z.number().nonnegative().optional(),
        unit: z.string().max(40).optional(),
        notes: z.string().max(200).optional(),
      }),
    )
    .min(1)
    .max(60),
  cuisine_category: z.string().max(50).optional(),
  meal_type: z.string().max(50).optional(),
  conversation_id: z.string().uuid().optional(),
  /** The week-plan slot the idea was written for: the recipe also goes there if it is still empty. */
  slot: z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), meal_type: z.enum(['breakfast', 'lunch', 'dinner', 'snack']) }).strict().optional(),
});
/** A chef idea carries no difficulty: « facile », which the person can change in the recipe. */
const DEFAULT_CHEF_IDEA_DIFFICULTY = 2;
/** The menu command of a save, derived from its command: a retry finds it again. */
function derivedCommandId(commandId: string, step: string): string {
  const hex = createHash('sha256').update(`${commandId}:${step}`).digest('hex').slice(0, 32);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20)}`;
}

// ---- Error mapping --------------------------------------------------

function mapVoiceAgentError(res: Response, err: VoiceAgentError): Response {
  const status = (
    {
      TRANSCRIPTION_FAILED: 422,
      LLM_FAILED: 502,
      NO_TOOL_HANDLER: 501,
      CONFIRMATION_INVALID: 400,
      CONFIRMATION_EXPIRED: 410,
      UNDO_NOT_FOUND: 404,
      UNDO_NOT_REVERSIBLE: 409,
      UNDO_EXPIRED: 410,
      UNDO_HANDLER_MISSING: 501,
      INVALID_ITEMS: 400,
      REQUEST_CONFLICT: 409,
      ACTION_UNVERIFIED: 409,
      EXECUTION_FAILED: 500,
      INTERNAL: 500,
    } as Record<VoiceAgentError['code'], number>
  )[err.code] ?? 500;
  return fail(res, err.message, status, err.code);
}

// ---- Router factory -------------------------------------------------

export interface CreateAssistantAgentRouterOptions {
  /** Inject mocks for tests; defaults pull from env. */
  ai?: AICompletionClient;
  transcriber?: SpeechTranscriber;
  /** Override the HMAC secret (default: process.env.ASSISTANT_HMAC_SECRET). */
  hmacSecret?: string;
}

export function createAssistantAgentRouter(
  adminClient: SupabaseClient<any, any, any>,
  options: CreateAssistantAgentRouterOptions = {}
): Router {
  const router = Router();
  const auth = createAuthMiddleware(adminClient);
  router.use(auth);
  const modelConfig = loadAssistantModelConfig();
  router.get('/models', (_req,res)=>ok(res,{catalog:modelCatalog(modelConfig,PRICING_VERSION)},'OK','ASSISTANT_MODELS'));

  const hmacSecret = options.hmacSecret ?? process.env.ASSISTANT_HMAC_SECRET ?? '';
  if (!hmacSecret || hmacSecret.length < 32) {
    // The router still mounts to keep app boot stable, but every call
    // returns 503 with a clear message until the operator fixes env.
    router.all('/transcribe', notConfigured);
    router.all('/photos/recognize', notConfigured);
    router.all('/photos/add', notConfigured);
    router.all('/voice', notConfigured);
    router.all('/text', notConfigured);
    router.all('/actions/execute', notConfigured);
    router.all('/actions/:id/undo', notConfigured);
    return router;
  }

  const ai = options.ai ?? createOpenAICompletionClient();
  const transcriber = options.transcriber ?? createSpeechTranscriber();
  const writer = new ActionLogWriter(adminClient);
  const productIntelligence = new ProductIntelligenceService(adminClient);
  const signer = new ConfirmationTokenSigner(hmacSecret);

  // PRP-223 PR3 — wire MemoryService so /text and /voice persist
  // conversations + messages. Best-effort: if any memory write fails the
  // service logs and continues, so the assistant path stays available.
  const memoryService = new MemoryService(adminClient as unknown as SupabaseClient<Database>);
  // PRP-223 PR4 — build memory context block (top memories, summary,
  // recent messages, session context) injected into the system prompt.
  // The id passed by VoiceAgentService is the middleware-authenticated owner.
  const contextBuilder = new ContextBuilder(memoryService,userId=>new NutritionProfileService(adminClient).read(userId));

  const handlerRegistry = new ToolHandlerRegistry();
  registerReadHandlers(handlerRegistry);
  registerWriteHandlers(handlerRegistry);
  registerMenuHandlers(handlerRegistry);
  registerInternalHandlers(handlerRegistry);
  // PRP-223 PR4/PR5/PR7 — read + write tools that talk to MemoryService
  // and CookingJournalService.
  const cookingJournalService = new CookingJournalService(
    adminClient as unknown as SupabaseClient<Database>,
  );
  registerMemoryHandlers(handlerRegistry, {
    memoryService,
    cookingJournal: cookingJournalService,
  });
  // J5c HIGH-tier needs SocialImportService for import_recipe_from_url —
  // we build a fresh one per request from the per-request user client +
  // the existing extraction + save dependencies.
  const buildSocialImportService = (uc: SupabaseClient<any, any, any>) =>
    new SocialImportService(new SocialImportRepository(uc), {
      extractionService: defaultExtractionService(),
      saveImportedDraftAsRecipe,
    });
  registerHighHandlers(handlerRegistry, { buildSocialImportService });
  registerMetaHandlers(handlerRegistry);

  // PRP-223 PR5 — rules-based memory extractor, async best-effort per turn.
  const memoryExtractor = new MemoryExtractor();

  const service = new VoiceAgentService(
    ai,
    transcriber,
    new ToolRegistry(),
    handlerRegistry,
    writer,
    signer,
    { memoryService, contextBuilder, memoryExtractor, modelConfig }
  );

  // Phase 3 — singleton EmbeddingService so its LRU cache is shared
  // across requests (dictated requests commonly repeat items). The
  // service is best-effort: a missing OPENAI_API_KEY surfaces at call
  // time as a soft failure, the ProductResolver simply skips the
  // semantic step and falls through to the existing fuzzy path.
  const embeddingService = new EmbeddingService();

  // PRP-226 PR4 — one shared engine (stateless ; safe to reuse across
  // requests). The EventWriter on the other hand is per-request because
  // it binds the user-scoped Supabase client for RLS.
  // PRP-226 PR6 — also thread the existing MemoryService so the
  // PreferenceScorer can pull active memories.
  const recommendationEngine = new RecommendationEngine();
  const buildRecommendationCtx = (uc: SupabaseClient<any, any, any>) => ({
    recommendationEngine,
    eventWriter: new RecommendationEventWriter(
      uc as SupabaseClient<Database>,
      adminClient as SupabaseClient<Database>,
    ),
    memoryService,
  });

  // Conservative rate limits — voice + LLM + transcription makes each call ~$0.01.
  const HOUR = 3_600_000;
  const requestLimiter = userRateLimit({
    key: 'assistant.request',
    freeMax: 30,
    premiumMax: 300,
    windowMs: HOUR,
  });
  const confirmLimiter = userRateLimit({
    key: 'assistant.confirm',
    freeMax: 60,
    premiumMax: 600,
    windowMs: HOUR,
  });
  const undoLimiter = userRateLimit({
    key: 'assistant.undo',
    freeMax: 60,
    premiumMax: 600,
    windowMs: HOUR,
  });
  const transcribeLimiter = userRateLimit({
    key: 'assistant.transcribe',
    freeMax: 60,
    premiumMax: 600,
    windowMs: HOUR,
  });
  const photosLimiter = userRateLimit({
    key: 'assistant.photos',
    freeMax: 20,
    premiumMax: 200,
    windowMs: HOUR,
  });

  // ---- /photos/recognize -------------------------------------------
  // Grocery photos -> the products seen, for the owner to review. No
  // conversation, no tool and no stock command; the photos are not kept.
  const photoRecognizer = new GroceryPhotoRecognizer(ai, modelConfig);
  router.post('/photos/recognize', photosLimiter, groceryPhotos, async (req: Request, res: Response) => {
    if (!req.user?.id) return fail(res, 'Unauthorized', 401, 'UNAUTHORIZED');
    try {
      const result = await photoRecognizer.recognize((req.files as Express.Multer.File[] | undefined) ?? []);
      return ok(res, result, 'OK', 'PHOTOS_RECOGNIZED');
    } catch (error) {
      if (!(error instanceof PhotoRecognitionError)) throw error;
      const status = error.code === 'UNSUPPORTED_IMAGE' ? 415 : error.code === 'RECOGNITION_FAILED' ? 502 : 400;
      return fail(res, error.message, status, error.code);
    }
  });

  // ---- /photos/add -------------------------------------------------
  // The products the owner kept after reviewing the photos: one
  // add_inventory_items action (top-up, action log, undo), no model call.
  const PhotoAddSchema = z.object({ client_request_id: z.string().uuid(), items: z.array(z.record(z.unknown())).min(1).max(50) });
  // Multipart: the kept photos (JPEG, in their order) and a JSON « payload »
  // field. Plain JSON (no photo kept) is still accepted.
  router.post('/photos/add', photosLimiter, groceryPhotos, async (req: Request, res: Response) => {
    let body: unknown = req.body;
    if (typeof req.body?.payload === 'string') {
      try { body = JSON.parse(req.body.payload); } catch { return fail(res, 'Invalid body', 400, 'INVALID_BODY'); }
    }
    const parsed = PhotoAddSchema.safeParse(body);
    if (!parsed.success) return fail(res, 'Invalid body', 400, 'INVALID_BODY');
    if (!req.user?.id || !req.supabaseClient) return fail(res, 'Unauthorized', 401, 'UNAUTHORIZED');
    const userClient = req.supabaseClient as ToolExecutionContext['userClient'];
    const kept = await keepGroceryPhotos(userClient, req.user.id, parsed.data.client_request_id,
      (req.files as Express.Multer.File[] | undefined) ?? []);
    // Items name their photo by number; only the server writes photo paths.
    const items = parsed.data.items.map(({ photo_path: _clientPath, photo, ...item }) => {
      const path = typeof photo === 'number' ? kept.paths[photo - 1] : undefined;
      return path ? { ...item, photo_path: path } : item;
    });
    const ctx = {
      userId: req.user.id, userClient, adminClient,
      productResolver: new ProductResolver(userClient, { embeddingService, catalogClient: adminClient }),
      ...buildRecommendationCtx(userClient),
    };
    try {
      const result = await service.addReviewedGroceries(
        { userId: req.user.id, clientRequestId: parsed.data.client_request_id, items }, ctx);
      const added = (result.action.result as { added?: Array<{ product_id?: string }> } | null)?.added ?? [];
      // Nutri-Score & co. come from Open Food Facts once the answer is sent.
      waitUntil(productIntelligence.enrichAddedProducts(added.flatMap(item => item.product_id ? [item.product_id] : [])));
      return ok(res, { ...result, photos_kept: kept.saved }, 'OK', 'PHOTOS_ADDED');
    } catch (err) {
      if (err instanceof VoiceAgentError) return mapVoiceAgentError(res, err);
      console.error('[assistant.photos.add] error:', err instanceof Error ? err.name : 'AssistantError');
      return fail(res, 'Ajout non confirmé. Vérifie le stock avant de réessayer.', 500, 'PHOTOS_ADD_FAILED');
    }
  });

  // ---- /transcribe (V10-03E) ---------------------------------------
  // Dictation: audio → text the user can correct. No conversation, no
  // memory, no tool and no stock command; the corrected text is then sent
  // through /text like a typed message.
  router.post('/transcribe', transcribeLimiter, multerDictationAudio, async (req: Request, res: Response) => {
    const fields = TranscribeFormFieldsSchema.safeParse(req.body);
    if (!fields.success) return fail(res, 'Invalid form fields', 400, 'INVALID_BODY');
    if (!req.file) return fail(res, 'Aucun audio fourni.', 400, 'NO_FILE');
    if (!req.user?.id) return fail(res, 'Unauthorized', 401, 'UNAUTHORIZED');
    // Client duration is a claim, not a proof: honest clients are stopped
    // here, the byte limit bounds the others.
    if ((fields.data.audio_duration_seconds ?? 0) > MAX_DICTATION_SECONDS + 5) {
      return fail(res, `Dictée trop longue (max ${MAX_DICTATION_SECONDS} s).`, 413, 'AUDIO_TOO_LONG');
    }
    const format = detectAudioFormat(req.file.buffer);
    if (!format) return fail(res, 'Format audio non reconnu.', 415, 'UNSUPPORTED_AUDIO');

    // The audio is deleted before the response leaves, success or not.
    let tmpDir: string | null = null;
    let result: Awaited<ReturnType<SpeechTranscriber['transcribe']>> | null = null;
    try {
      tmpDir = await mkdtemp(path.join(os.tmpdir(), 'assistant-dictation-'));
      const audioPath = path.join(tmpDir, `audio.${format}`);
      await writeFile(audioPath, req.file.buffer);
      result = await transcriber.transcribe({
        audioPath,
        languages: fields.data.languages,
        clientDurationSeconds: fields.data.audio_duration_seconds,
      });
    } catch (err) {
      // Never log the audio or the text.
      console.error('[assistant.transcribe] error:', err instanceof Error ? err.name : 'TranscriptionError');
    } finally {
      if (tmpDir) await rm(tmpDir, { recursive: true, force: true }).catch(() => undefined);
    }
    if (!result) return fail(res, 'Transcription indisponible. Ta saisie au clavier reste possible.', 502, 'TRANSCRIPTION_FAILED');
    return ok(res, { client_request_id: fields.data.client_request_id, ...result }, 'OK', 'ASSISTANT_TRANSCRIBED');
  });

  // ---- /voice -------------------------------------------------------
  // Historical record-and-act route, kept compatible for clients released
  // before V10-03E. The app now dictates through /transcribe then /text.
  router.post('/voice', requestLimiter, multerSingleAudio, async (req: Request, res: Response) => {
    const fields = VoiceFormFieldsSchema.safeParse(req.body);
    if (!fields.success) return fail(res, 'Invalid form fields', 400, 'INVALID_BODY');
    if (!req.file) return fail(res, 'Aucun audio fourni.', 400, 'NO_FILE');
    if (!req.user?.id || !req.supabaseClient) return fail(res, 'Unauthorized', 401, 'UNAUTHORIZED');

    const buffer = req.file.buffer;
    const audioSha256 = createHash('sha256').update(buffer).digest('hex');
    const format = detectAudioFormat(buffer);
    if (!format) return fail(res, 'Format audio non reconnu.', 415, 'UNSUPPORTED_AUDIO');

    // Multer keeps audio in memory; the SDK wants a file so we spool to a
    // temp file. Cleanup is unconditional.
    const tmpDir = await mkdtemp(path.join(os.tmpdir(), 'assistant-voice-'));
    const audioPath = path.join(tmpDir, `audio.${format}`);
    try {
      await writeFile(audioPath, buffer);

      const allowedTools = fields.data.allowed_tools
        ?.split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const input: VoiceAgentRequestInput = {
        source: 'voice',
        audioPath,
        audioSha256,
        audioDurationSeconds: fields.data.audio_duration_seconds,
        userId: req.user.id,
        clientRequestId: fields.data.client_request_id,
        language: fields.data.language,
        allowedTools: allowedTools as readonly any[] | undefined,
        conversationId: fields.data.conversation_id, sessionMessages: fields.data.session_messages, sessionRevision: fields.data.session_revision,
      };
      const ctx = {
        userId: req.user.id,
        userClient: req.supabaseClient as SupabaseClient<any, any, any>,
        adminClient,
        productResolver: new ProductResolver(req.supabaseClient as SupabaseClient<any, any, any>, { embeddingService, catalogClient: adminClient }),
        ...buildRecommendationCtx(req.supabaseClient as SupabaseClient<any, any, any>),
      };

      const result = await service.handleRequest(input, ctx);
      return ok(res, result, 'OK', 'ASSISTANT_OK');
    } catch (err) {
      if (err instanceof VoiceAgentError) return mapVoiceAgentError(res, err);
      console.error('[assistant.voice] error:', err instanceof Error ? err.name : 'AssistantError');
      return fail(res, 'Assistant error', 500, 'ASSISTANT_FAILED');
    } finally {
      await rm(tmpDir, { recursive: true, force: true }).catch(() => undefined);
    }
  });

  // ---- /text --------------------------------------------------------
  router.post('/text', requestLimiter, async (req: Request, res: Response) => {
    const parsed = TextRequestSchema.safeParse(req.body);
    if (!parsed.success) return fail(res, 'Invalid body', 400, 'INVALID_BODY');
    if (!req.user?.id || !req.supabaseClient) return fail(res, 'Unauthorized', 401, 'UNAUTHORIZED');

    const ctx = {
      userId: req.user.id,
      userClient: req.supabaseClient as SupabaseClient<any, any, any>,
      adminClient,
      productResolver: new ProductResolver(req.supabaseClient as SupabaseClient<any, any, any>, { embeddingService, catalogClient: adminClient }),
      ...buildRecommendationCtx(req.supabaseClient as SupabaseClient<any, any, any>),
    };

    try {
      const result = await service.handleRequest(
        {
          source: 'text',
          text: parsed.data.text,
          userId: req.user.id,
          clientRequestId: parsed.data.client_request_id,
          language: parsed.data.language,
          allowedTools: parsed.data.allowed_tools as readonly any[] | undefined,
          groceryReviewPending: parsed.data.grocery_review_pending,
          conversationId: parsed.data.conversation_id, sessionMessages: parsed.data.session_messages, sessionRevision: parsed.data.session_revision, choice: parsed.data.choice as VoiceAgentRequestInput['choice'],
        },
        ctx
      );
      return ok(res, result, 'OK', 'ASSISTANT_OK');
    } catch (err) {
      if (err instanceof VoiceAgentError) return mapVoiceAgentError(res, err);
      console.error('[assistant.text] error:', err instanceof Error ? err.name : 'AssistantError');
      return fail(res, 'Assistant error', 500, 'ASSISTANT_FAILED');
    }
  });

  // ---- /text/stream (PRP-239 PR4 §10.2) ----------------------------
  // SSE wrapper around the same `service.handleRequest`. The service
  // fires `tool_result` and `policy_warning` events through the
  // `onProgress` callback as it walks the tool list; we forward each
  // one as `data: <JSON>\n\n`. The final `done` event carries the
  // full AssistantPlanResponse so the client doesn't need a separate
  // request to fetch the assembled message + action ids.
  //
  // Note: this is incremental streaming at the TOOL granularity, not
  // per-LLM-token. True token streaming requires refactoring the
  // LLM client to use OpenAI's streaming API — deferred to a follow-up.
  router.post('/text/stream', requestLimiter, async (req: Request, res: Response) => {
    const parsed = TextRequestSchema.safeParse(req.body);
    if (!parsed.success) return fail(res, 'Invalid body', 400, 'INVALID_BODY');
    if (!req.user?.id || !req.supabaseClient) return fail(res, 'Unauthorized', 401, 'UNAUTHORIZED');

    const ctx = {
      userId: req.user.id,
      userClient: req.supabaseClient as SupabaseClient<any, any, any>,
      adminClient,
      productResolver: new ProductResolver(req.supabaseClient as SupabaseClient<any, any, any>, { embeddingService, catalogClient: adminClient }),
      ...buildRecommendationCtx(req.supabaseClient as SupabaseClient<any, any, any>),
    };

    // SSE headers — flush immediately so the client opens the stream
    // even before the LLM round-1 returns.
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    // Avoid intermediate proxies buffering small payloads.
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const writeEvent = (event: { type: string; [k: string]: unknown }): void => {
      try {
        res.write(`data: ${JSON.stringify(event)}\n\n`);
      } catch (err) {
        // Client likely disconnected — surface as a warn, the
        // background handleRequest continues to completion to avoid
        // leaving partial state in the action log.
        console.warn('[assistant.text.stream] write failed:', err instanceof Error ? err.name : 'StreamError');
      }
    };

    // Heartbeat every 15s so proxies don't drop the connection during
    // long LLM calls.
    const heartbeat = setInterval(() => {
      try { res.write(': ping\n\n'); } catch { /* ignored */ }
    }, 15_000);

    try {
      const result = await service.handleRequest(
        {
          source: 'text',
          text: parsed.data.text,
          userId: req.user.id,
          clientRequestId: parsed.data.client_request_id,
          language: parsed.data.language,
          allowedTools: parsed.data.allowed_tools as readonly any[] | undefined,
          conversationId: parsed.data.conversation_id, sessionMessages: parsed.data.session_messages, sessionRevision: parsed.data.session_revision, choice: parsed.data.choice as VoiceAgentRequestInput['choice'],
        },
        ctx,
        writeEvent,
      );
      writeEvent({ type: 'done', response: result });
    } catch (err) {
      if (err instanceof VoiceAgentError) {
        writeEvent({
          type: 'error',
          code: err.code,
          message: err.message,
        });
      } else {
        console.error('[assistant.text.stream] error:', err instanceof Error ? err.name : 'AssistantError');
        writeEvent({
          type: 'error',
          code: 'ASSISTANT_FAILED',
          message: 'Assistant error',
        });
      }
    } finally {
      clearInterval(heartbeat);
      res.end();
    }
  });

  // ---- /save-chef-idea (PRP-239 PR-D, V11-07) -----------------------
  // Persist a chef idea the person reviewed as a real recipe.
  //
  //   1. Validate body shape (Zod).
  //   2. Run the draft through RecipePolicySanitizer.run() (defence in
  //      depth — PRP V3.1 mandates every conversion from off-DB ideas
  //      goes through the sanitizer).
  //   3. Save it with the save_recipe stock command, through the user's
  //      client (RLS): recipe and ingredients in one transaction, once per
  //      command_id, ingredients linked to known products.
  //   4. Keep the facets the sanitizer gave it (best effort).
  //   5. With a slot, put the recipe on the menu if the slot is still empty.
  router.post('/save-chef-idea', requestLimiter, async (req: Request, res: Response) => {
    const parsed = ChefIdeaSaveSchema.safeParse(req.body);
    if (!parsed.success) return fail(res, 'Invalid body', 400, 'INVALID_BODY');
    if (!req.user?.id || !req.supabaseClient) return fail(res, 'Unauthorized', 401, 'UNAUTHORIZED');

    const body = parsed.data;
    const userId = req.user.id;
    const client = req.supabaseClient as SupabaseClient<any, any, any>;

    const policyResult = new RecipePolicySanitizer().run({
      name: body.title,
      description: body.description ?? null,
      instructions: body.instructions,
      ingredients: body.ingredients.map((i) => ({
        name: i.name,
        quantity: i.quantity ?? null,
        unit: i.unit ?? null,
        notes: i.notes ?? null,
      })),
    });
    const sanitized = policyResult.sanitized;
    const instructionsText = (sanitized.instructions as string[])
      .map((step, i) => `${i + 1}. ${step}`)
      .join('\n');
    const commands = new StockCommandService(client);

    let recipeId: string;
    try {
      const saved = await commands.execute(userId, {
        command_id: body.command_id,
        command_type: 'save_recipe',
        payload_version: 1,
        payload: {
          recipe: {
            name: sanitized.name,
            description: sanitized.description ?? null,
            instructions: instructionsText,
            cuisine_category: body.cuisine_category ?? null,
            meal_type: body.meal_type ?? null,
            prep_time: body.minutes ?? 0,
            cook_time: 0,
            servings: body.servings,
            difficulty: DEFAULT_CHEF_IDEA_DIFFICULTY,
            tags: [],
            source_type: 'assistant_chef',
          },
          ingredients: sanitized.ingredients.map((ing) => ({
            ingredient_name: ing.name,
            // save_recipe keeps a positive amount or none.
            quantity: ing.quantity && ing.quantity > 0 ? ing.quantity : null,
            unit: ing.unit ?? null,
            is_essential: ing.isEssential ?? true,
            notes: ing.notes ?? null,
          })),
        },
      });
      if (!saved.recipe_id) throw new Error('save_recipe returned no recipe');
      recipeId = saved.recipe_id;
    } catch (err) {
      console.error('[assistant.save-chef-idea] save failed:', err instanceof Error ? err.name : 'AssistantError');
      if (err instanceof StockCommandError) return fail(res, err.message, err.status, err.code);
      return fail(res, 'Impossible d’enregistrer cette recette. Réessaie dans un instant.', 500, 'CHEF_IDEA_SAVE_FAILED');
    }

    const { error: facetsError } = await client.from('recipes').update({
      recipe_facets: {
        protein_families: [],
        protein_cuts: [],
        dietary_flags: ['sans_porcin', 'sans_alcool'],
        quality_flags: [...(policyResult.qualityFlags ?? []), 'assistant_chef_origin'],
        generated_at: new Date().toISOString(),
        generated_by: 'prp-239-prd',
      },
    }).eq('id', recipeId);
    if (facetsError) console.error('[assistant.save-chef-idea] facets not written:', facetsError.code ?? 'unknown');

    let menu: 'planned' | 'slot_taken' | 'failed' | undefined;
    if (body.slot) {
      try {
        await commands.execute(userId, {
          command_id: derivedCommandId(body.command_id, 'menu'),
          command_type: 'update_menu',
          payload_version: 1,
          payload: { operations: [{ op: 'set', date: body.slot.date, meal_type: body.slot.meal_type,
            recipe: { id: recipeId, source: 'recipes' }, servings: body.servings, expected_version: null }] },
        });
        menu = 'planned';
      } catch (err) {
        // The recipe stays saved: only the menu is refused (a meal took the slot since).
        menu = err instanceof StockCommandError && err.code === 'MENU_CHANGED' ? 'slot_taken' : 'failed';
        if (menu === 'failed') console.error('[assistant.save-chef-idea] menu not written:', err instanceof StockCommandError ? err.code : 'unknown');
      }
    }

    return ok(res, {
      recipe_id: recipeId,
      ...(menu ? { menu } : {}),
      sanitization: {
        changes: policyResult.changes,
        quality_flags: policyResult.qualityFlags,
        violations_remaining: policyResult.violationsRemaining,
      },
    }, 'OK', 'CHEF_IDEA_SAVED');
  });

  // ---- /actions/execute --------------------------------------------
  router.post('/actions/execute', confirmLimiter, async (req: Request, res: Response) => {
    const parsed = ConfirmRequestSchema.safeParse(req.body);
    if (!parsed.success) return fail(res, 'Invalid body', 400, 'INVALID_BODY');
    if (!req.user?.id || !req.supabaseClient) return fail(res, 'Unauthorized', 401, 'UNAUTHORIZED');

    const ctx = {
      userId: req.user.id,
      userClient: req.supabaseClient as SupabaseClient<any, any, any>,
      adminClient,
      productResolver: new ProductResolver(req.supabaseClient as SupabaseClient<any, any, any>, { embeddingService, catalogClient: adminClient }),
      ...buildRecommendationCtx(req.supabaseClient as SupabaseClient<any, any, any>),
    };

    try {
      const result = await service.handleConfirm(
        { userId: req.user.id, confirmationToken: parsed.data.confirmation_token },
        ctx
      );
      return ok(res, result, 'OK', 'ASSISTANT_EXEC_OK');
    } catch (err) {
      if (err instanceof VoiceAgentError) return mapVoiceAgentError(res, err);
      if (err instanceof ToolHandlerNotFoundError) {
        return fail(res, err.message, 501, 'NO_TOOL_HANDLER');
      }
      console.error('[assistant.execute] error:', err instanceof Error ? err.name : 'AssistantError');
      return fail(res, 'Execution error', 500, 'EXEC_FAILED');
    }
  });

  // ---- /actions/:id/undo -------------------------------------------
  router.post('/actions/:id/undo', undoLimiter, async (req: Request, res: Response) => {
    const idCheck = z.string().uuid().safeParse(req.params.id);
    if (!idCheck.success) return fail(res, 'Invalid action id', 400, 'INVALID_ACTION_ID');
    if (!req.user?.id || !req.supabaseClient) return fail(res, 'Unauthorized', 401, 'UNAUTHORIZED');

    const ctx = {
      userId: req.user.id,
      userClient: req.supabaseClient as SupabaseClient<any, any, any>,
      adminClient,
      productResolver: new ProductResolver(req.supabaseClient as SupabaseClient<any, any, any>, { embeddingService, catalogClient: adminClient }),
      ...buildRecommendationCtx(req.supabaseClient as SupabaseClient<any, any, any>),
    };

    try {
      const result = await service.handleUndo(
        { userId: req.user.id, actionId: req.params.id },
        ctx
      );
      return ok(res, result, 'Undone', 'ASSISTANT_UNDO_OK');
    } catch (err) {
      if (err instanceof VoiceAgentError) return mapVoiceAgentError(res, err);
      console.error('[assistant.undo] error:', err instanceof Error ? err.name : 'AssistantError');
      return fail(res, 'Undo error', 500, 'UNDO_FAILED');
    }
  });

  // Quick getter so the frontend (or curl) can mint a client_request_id
  // without needing crypto on the client.
  router.get('/request-id', (_req, res) => {
    return ok(res, { client_request_id: randomUUID() }, 'OK', 'ASSISTANT_REQUEST_ID');
  });

  return router;
}

function notConfigured(_req: Request, res: Response) {
  return fail(
    res,
    'Assistant non configuré (ASSISTANT_HMAC_SECRET manquant ou < 32 chars).',
    503,
    'ASSISTANT_NOT_CONFIGURED'
  );
}
