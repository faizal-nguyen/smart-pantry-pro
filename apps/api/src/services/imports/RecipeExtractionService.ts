/**
 * OpenAI-backed implementation of the RecipeExtractionService contract
 * (PRP-220.11 interface, PRP-220.13 implementation).
 *
 * Pipeline:
 *   import row -> platform adapter -> PlatformContext
 *               -> system prompt + user payload
 *               -> OpenAI chat completion in JSON mode
 *               -> Zod-validated ImportedRecipeDraft
 *               -> confidence + warnings + cost
 *
 * The OpenAI client is injected (not constructed inline) so unit
 * tests can swap a mock and so PRP-220.15 can wrap it with a rate-
 * limiting / observability layer without touching this file.
 */
import {
  ImportedRecipeDraftSchema,
  type SocialPlatform,
} from '@smart/shared';

import { measureCost } from '../ai/ModelPricing.js';
import { shapeDraft, withConfidence } from './draftShaping.js';
import type { SocialImportRow } from './SocialImportRepository.js';
import type {
  ExtractionRequest,
  ExtractionResult,
  RecipeExtractionService,
} from './extractionContract.js';
import {
  findAdapter,
  type PlatformAdapter,
  type PlatformContext,
} from './platforms/types.js';

// ---- AI client contract ---------------------------------------------

/**
 * Minimal subset of the OpenAI SDK's chat completion shape we depend
 * on. Keeping it narrow lets tests mock with a one-liner and lets a
 * future swap to another provider (Anthropic, Mistral, ...) reuse the
 * same orchestration.
 */
export interface AICompletionMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
  /** Images sent with this message (data or https URLs); vision models only. */
  images?: ReadonlyArray<{ url: string; detail?: 'low' | 'high' }>;
}

/**
 * Function-calling support (PRP-221 J4). The shape mirrors OpenAI's
 * `tools` parameter without coupling to the SDK so the same orchestration
 * could swap to Anthropic / Mistral.
 */
export interface AICompletionTool {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

export interface AICompletionToolCall {
  id: string;
  name: string;
  /** JSON string as emitted by the model. The caller parses + validates. */
  arguments: string;
}

export interface AICompletionRequest {
  /** Bounded source discovery; never mixed with function tools. Responses only. */
  webSearch?: { allowedDomains:string[];maxCalls:number };
  model: string;
  messages: AICompletionMessage[];
  temperature?: number;
  max_tokens?: number;
  response_format?: { type: 'json_object' };
  /** PRP-221 J4: function-calling tool catalog. */
  tools?: AICompletionTool[];
  /** Default 'auto'. 'none' forces text-only, 'required' forces a tool. */
  tool_choice?: 'auto' | 'none' | 'required';
  /** Per-call transport budget, used by awaited conversation summaries. */
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
  transport?: 'chat_completions' | 'responses';
  reasoningEffort?: 'none' | 'low';
  continuation?: Array<Record<string, unknown>>;
}

export interface AICompletionResponse {
  webSearch?: { citations:Array<{url:string;title:string}>;searchCalls:number };
  content: string;
  model: string;
  usage: {
    prompt_tokens: number;
    completion_tokens: number;
    cached_tokens?: number;
    cache_write_tokens?: number;
    reasoning_tokens?: number;
  };
  usageKnown?: boolean;
  serviceTier?: string;
  continuation?: Array<Record<string, unknown>>;
  /** Present iff the model decided to call one or more tools. */
  tool_calls?: AICompletionToolCall[];
}

/**
 * PRP-239 PR-C — incremental text chunk yielded by `completeStream`.
 * `done: false` means more chunks are coming; `done: true` is the
 * single terminal event that carries the full accumulated content +
 * usage for cost accounting.
 */
export type AICompletionStreamEvent =
  | { delta: string; done: false }
  | {
      content: string;
      model: string;
      usage: { prompt_tokens: number; completion_tokens: number };
      done: true;
      usageKnown?: boolean;
      serviceTier?: string;
    };

export interface AICompletionClient {
  complete(req: AICompletionRequest): Promise<AICompletionResponse>;
  /**
   * Optional. Implementations that wire OpenAI streaming yield text
   * deltas as they arrive. Tools are unsupported here — round-1
   * tool-call assembly stays on the non-streaming `complete()` path
   * because reassembling streamed tool-call JSON is brittle and
   * delivers no UX win.
   */
  completeStream?(req: AICompletionRequest): AsyncIterable<AICompletionStreamEvent>;
}

// ---- Cost table (USD per 1M tokens) ---------------------------------

const DEFAULT_MODEL = 'gpt-4o-mini';

// ---- Prompt ---------------------------------------------------------

const SYSTEM_PROMPT = `Tu es un expert en extraction de recettes a partir de contenu social (Instagram, TikTok, YouTube, blogs, sites web).

Reponds UNIQUEMENT en JSON valide avec cette structure :

{
  "title": string,
  "description"?: string,
  "ingredients": [{ "name": string, "quantity"?: number, "unit"?: string, "notes"?: string }],
  "instructions": [{ "step": number, "description": string, "durationSeconds"?: number }],
  "prepTimeMinutes"?: number,
  "cookTimeMinutes"?: number,
  "servings"?: number,
  "tags": string[],
  "cuisineCategory"?: string,
  "mealType"?: string
}

REGLES :
- Si une information n'est pas explicitement dans le texte, OMET le champ.
- N'INVENTE rien. Ne fais pas de suppositions.
- Si le contenu n'est manifestement pas une recette, retourne { "title": "", "ingredients": [], "instructions": [], "tags": [] }.
- Redige TOUJOURS la recette en francais, quelle que soit la langue du contenu : traduis le titre, la description, les noms d'ingredients, les etapes et les tags. Garde tels quels les noms propres et les plats sans equivalent francais (ex. kimchi, ramen).
- Quantites en nombres decimaux (0.5 plutot que "1/2").
- Unites en abregees standard (g, kg, ml, l, c.s., c.c., tasse) : tbsp -> c.s., tsp -> c.c., cup -> tasse.
- "step" est 1-indexed et incrementiel.`;

// ---- Service --------------------------------------------------------

export interface OpenAIRecipeExtractionServiceOptions {
  model?: string;
  /** Override the default temperature (kept low to discourage hallucination). */
  temperature?: number;
  /** Override the default max tokens. */
  maxTokens?: number;
}

export class OpenAIRecipeExtractionService implements RecipeExtractionService {
  private readonly model: string;
  private readonly temperature: number;
  private readonly maxTokens: number;

  constructor(
    private readonly adapters: readonly PlatformAdapter[],
    private readonly ai: AICompletionClient,
    options: OpenAIRecipeExtractionServiceOptions = {}
  ) {
    this.model = options.model ?? DEFAULT_MODEL;
    this.temperature = options.temperature ?? 0.2;
    this.maxTokens = options.maxTokens ?? 2048;
  }

  async extract(imp: SocialImportRow, opts: ExtractionRequest = {}): Promise<ExtractionResult> {
    const adapter = findAdapter(imp.source_url, this.adapters);
    if (!adapter) {
      throw new Error(`No platform adapter for URL: ${imp.source_url}`);
    }

    const context = await adapter.fetchContext(imp.source_url);
    // Seed the context with metadata that may already be on the import
    // row (e.g. captured by a previous oEmbed call).
    if (!context.metadata.title && imp.title) context.metadata.title = imp.title;
    if (!context.metadata.authorName && imp.author_name) {
      context.metadata.authorName = imp.author_name;
    }
    if (!context.metadata.authorHandle && imp.author_handle) {
      context.metadata.authorHandle = imp.author_handle;
    }
    if (!context.metadata.thumbnailUrl && imp.thumbnail_url) {
      context.metadata.thumbnailUrl = imp.thumbnail_url;
    }

    const start = Date.now();
    const userMessage = this.buildUserMessage(context, opts.hint);

    const aiResponse = await this.ai.complete({
      model: this.model,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: userMessage },
      ],
      temperature: this.temperature,
      max_tokens: this.maxTokens,
      response_format: { type: 'json_object' },
    });

    let parsed: unknown;
    try {
      parsed = JSON.parse(aiResponse.content);
    } catch (err) {
      throw new Error(
        `OpenAI returned non-JSON content (model=${aiResponse.model}): ${
          err instanceof Error ? err.message : String(err)
        }`
      );
    }

    const draft = shapeDraft(parsed, context);
    const validated = ImportedRecipeDraftSchema.parse(draft);
    const enriched = withConfidence(validated, context.extractionMethod);

    return {
      draft: enriched,
      modelUsed: aiResponse.model || undefined,
      durationMs: Date.now() - start,
      cost: this.computeCost(aiResponse),
    };
  }

  // ---- helpers ------------------------------------------------------

  private buildUserMessage(ctx: PlatformContext, hint?: string): string {
    const parts: string[] = [];
    parts.push(`Source platform: ${ctx.platform}`);
    parts.push(`Source URL: ${ctx.sourceUrl}`);
    if (ctx.metadata.title) parts.push(`Title: ${ctx.metadata.title}`);
    if (ctx.metadata.authorName) parts.push(`Author: ${ctx.metadata.authorName}`);
    if (ctx.metadata.description) {
      parts.push('');
      parts.push('Description / Caption:');
      parts.push(ctx.metadata.description.slice(0, 4000));
    }
    if (ctx.transcript) {
      parts.push('');
      parts.push('Transcript:');
      parts.push(ctx.transcript.slice(0, 6000));
    }
    if (ctx.rawText) {
      parts.push('');
      parts.push('Page text:');
      parts.push(ctx.rawText.slice(0, 6000));
    }
    if (hint) {
      parts.push('');
      parts.push(`User hint: ${hint.slice(0, 1000)}`);
    }
    return parts.join('\n');
  }

  private computeCost(result: AICompletionResponse) {
    const measured = measureCost(result);
    return { inputTokens:result.usage.prompt_tokens,outputTokens:result.usage.completion_tokens,
      usd:measured.usd,quality:measured.quality };
  }

}

// ---- Default OpenAI-backed AICompletionClient -----------------------

/**
 * Build a thin AICompletionClient that wraps the official `openai`
 * SDK (v4). Reads OPENAI_API_KEY at first call so a missing key does
 * not block module import; the failure surfaces as
 * `EXTRACTION_FAILED` with a clear message.
 */
export { createOpenAICompletionClient } from '../ai/OpenAITransport.js';

export type { SocialPlatform };
