/**
 * PRP-221 J4 — VoiceAgentService.
 *
 * Synchronous orchestrator for /api/assistant/voice + /text + /confirm
 * + /undo. Pure logic; HTTP wiring lives in J5.
 *
 * Flow (per /voice or /text request) :
 *   1. (voice) transcribe (SpeechTranscriber; the app now dictates via
 *      /transcribe and sends the corrected text to /text)
 *   2. (voice) audio_sha256 dedup window 10min
 *   3. GPT-4o-mini with the tool catalog (whitelist optional)
 *   4. For each tool_call returned by the model :
 *        a. Zod-validate args via ToolRegistry
 *        b. Classify risk via RiskClassifier (server-side, never trust LLM)
 *        c. INSERT assistant_action_log row, status='planned'
 *        d. read/low → execute immediately, mark executed + reversibility
 *           medium/high → leave planned, return for client confirmation
 *   5. If any pending actions, sign a confirmation_token referencing
 *      their action_log_ids
 *   6. Synthesize a user-facing message from the LLM `content` (when
 *      provided) or a deterministic summary
 *   7. Return the structured AssistantPlanResponse
 *
 * Caps :
 *   - maxToolCalls (default 6) — the orchestrator only honours the first
 *     N tool_calls from the model, ignoring extras. PRP-221 §17.
 *   - On invalid args (Zod fail), retry the LLM ONCE with gpt-4o + an
 *     "Previous response failed validation" hint (PRP-221 §18 Q4).
 */
import { createHash, randomUUID } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../../types/supabase.js';
import { calendarDate, calendarWeekStart, formatDate, PANTRY_TIME_ZONE, memoryHistoryFloor, MemoryWriteResultSchema, withinMemoryHistory, type MemoryPolicy, type MemoryWriteResult, type AssistantSessionMessage } from '@smart/shared';
import { recipeWordsMatched } from './handlers/read.js';
import { checkedWebRecipeSources } from './handlers/webRecipes.js';
import { StockCommandError } from '../stock/StockCommandService.js';
import { sameMemoryPolicy } from './MemoryPolicy.js';
import { memoryModelToolResult } from './MemoryModelOutput.js';
import { ConversationSummaryService, type SummaryResult } from './ConversationSummaryService.js';
import { modelServings,recommendationModelContext,recommendationProfileChanged,recommendationUsesCardPortions } from '../recommendations/RecommendationModelContext.js';

import type {
  AICompletionClient,
  AICompletionRequest,
  AICompletionResponse,
  AICompletionToolCall,
} from '../imports/RecipeExtractionService.js';
import {
  ToolRegistry,
  ToolArgsValidationError,
  type ToolName,
} from './ToolRegistry.js';
import { classifyRisk, type RiskClassification } from './RiskClassifier.js';
import { ActionLogWriter, type ActionLogRow } from './ActionLogWriter.js';
import {
  ConfirmationTokenSigner,
  ConfirmationTokenError,
} from './ConfirmationTokenSigner.js';
import {
  ToolHandlerRegistry,
  ToolHandlerNotFoundError,
  DEFAULT_UNDO_WINDOW_MS,
  type ToolExecutionContext,
  type ToolExecutionResult,
} from './handlers/types.js';
import { performUndo, UndoFailedError } from './undo.js';
import type { SpeechTranscriber } from '../media/SpeechTranscriber.js';
import type { RiskTier } from './schemas/tools.js';
import { assistantConversationTitle,type AssistantModelReceipt, type AssistantRole } from '@smart/shared';
import { loadAssistantModelConfig, freezeConfig, type AssistantModelConfig } from '../ai/ModelConfig.js';
import { ModelInvocation } from '../ai/ModelInvocation.js';
import { providerErrorSummary } from '../ai/OpenAITransport.js';

// PRP-239 PR4 — chef agent helpers (round-2 escalation + post-check).
import {
  isRecipeTool,
  isStockMealRequest,
  isPantryRecipeRequest,
  isMealFollowUp,
  asksAllInStock,
  onlyCookable,
  stockMealTimeLimit,
  withTimeLimit,
  askedServings,
  isGuestMeal,
  emptyRecipeDiscovery,
  chefSystemPrompt,
  CHEF_ROUND2_INSTRUCTION,
  postcheckChefOutput,
  type AssistantStreamEvent,
} from './chefAgent.js';

import { ASSISTANT_VOICE, VOICE_REMINDER } from './assistantVoice.js';
import { parisDay, parseWeekPlanRequest } from './weekPlan/weekPlanRequest.js';
import { WEEK_PLAN_INSTRUCTION, WEEK_PLAN_PROMPT } from './weekPlan/weekPlanPrompt.js';
import { keptLibraryMeals, mealSlotLabel, type WeekPlanApply } from './weekPlan/weekPlanApply.js';
import { weekPlanModelResult } from './handlers/weekPlan.js';
import { withoutChangeClaims } from './changeClaims.js';
import { adviceTurn } from './adviceIntent.js';
import { APOLOGY_REWRITE_INSTRUCTION, apologyOnly } from './apologyGuard.js';
import { doubtAsked, looksLikeRecipe, previousReplyText, repeatedSentences, repetitionAsked, repetitionRewriteInstruction } from './repeatGuard.js';
import { MENU_CHANGE_CLAIM, MENU_STATE_CLAIM, MENU_WRITE_TOOLS, answersMenuChoice, lastAssistantReply, menuAddedLine, messageBeforeLastReply, menuChangeRequested, menuProposal, type MenuAddResult, type MenuProposal } from './menuIntent.js';
import { readUpcomingMenu, upcomingMenuContext, type UpcomingMeal, type UpcomingWeek } from './upcomingMenu.js';
import { asksForMenu, librarySlotOffer, namesDish, type SlotOffer, type SlotOfferInput } from './menuSlotOffer.js';
import { findPastExchanges, pastExchangeAsked, pastExchangesContext, type PastMatch } from './pastExchange.js';
import { excludedMentions, exclusionFallback, exclusionRewriteInstruction } from './exclusionGuard.js';
import { asksBeyondLibrary, libraryMatchNames, withoutOffLibraryIdeas } from './offLibraryIdeas.js';
import { calorieRecipeToRead } from './calorieQuestion.js';
import { libraryRecipesToRead } from './libraryRecipeRead.js';
import { markRequestedDishes } from './requestedDish.js';
import { absentPulsesForToday, asksForPulses, asksForToday, dryPulsesForToday, dryPulsesRewriteInstruction, readyPulsesInStock } from './dryPulsesGuard.js';
import { stockClaimRewriteInstruction, unsupportedStockClaims } from './stockClaimGuard.js';

const DEFAULT_MAX_TOOL_CALLS = 6;
const DEFAULT_CONFIRMATION_TTL_MS = 5 * 60_000;
// Shown as is by the client for EXECUTION_IN_PROGRESS / EXECUTION_UNVERIFIED.
const CONFIRMATION_IN_PROGRESS_REASON = 'Cette action est déjà en cours. Vérifie son résultat dans un instant avant de la recommencer.';
const CONFIRMATION_UNVERIFIED_REASON = 'Cette action n’a pas pu être confirmée. Vérifie son résultat avant de la recommencer.';

const AGENT_SYSTEM_PROMPT = `${ASSISTANT_VOICE}

The user speaks to you in French (default) or English: answer in their language, in the voice above. In French, always use « tu », never « vous ».

You act on their inventory, shopping list, recipes and meal plan through tool calls. The rules below say which tool reads or writes what; they never change how you speak.

COOKING KNOWLEDGE AND FOLLOW-UPS:
- A cooking question (technique, why a dish fails, a cooking term, how long cooked or raw food keeps) is answered from your own cooking knowledge, directly and without any tool. read_food_guidance is not for these.
- A substitution (« je n'ai pas de crème, je mets quoi ? ») depends on what is in the kitchen: call read_inventory once, then propose first what they already have, with proportions. Never recommend an expired product without saying so.
- A follow-up on a dish already detailed in this conversation (a swap, other portions, a step, a doubt) is answered from that conversation. Do not run a new recipe search for it; call read_recipe only when you need the exact saved quantities.
- The memories and profile above are already known to you: use them silently. Call read_user_memories only when the user asks what you remember.

OFF-TOPIC: a request outside cooking, groceries and the household's food (weather, news, maths…) gets one short sentence saying you cannot help with that, without any tool, then one line on what you can do for their meals. Never ask for details you could not use.

GROUND your suggestions in real state: call read_inventory / read_shopping_list / read_recent_recipes BEFORE suggesting recipes or purchases that depend on stock.
DIRECT COMMANDS are not suggestions:
- Adding by name with its destination (« mets des œufs sur ma liste », « ajoute 2 kg de riz au stock ») → call add_shopping_items / add_inventory_items directly, without reading first. Without a destination (« ajoute des tomates »), call ask_clarification with the question « Sur ta liste de courses ou dans ton stock ? » and the options « Sur ma liste de courses » and « Dans mon stock ».
- A wish, an intention or a question (« pour jeudi soir, j’ai envie de ramen », « je pense faire le poulet demain », « qu’est-ce que je pourrais faire samedi ? ») is not a command: propose, then ask whether to put it on the menu. Change the menu only on an explicit order (« mets… au menu », « décale… », « retire… ») or a yes to your question.
- A recipe command (« j’ai cuisiné X », « mets X au menu demain soir », « supprime la recette X ») needs the recipe id: first call search_recipes with { "query": "<X>" } (it tolerates typos), then cook_recipe / add_recipe_to_meal_plan / delete_recipe with the id from that result. If several recipes match, ask_clarification with their names; if none matches, say so.
- Acting on something already there (« j’ai utilisé / mangé / jeté 200 g de riz », « retire le lait de ma liste », « coche le pain », « corrige la date du yaourt ») needs that row's id: first call read_inventory with { "search": "<product>" } or read_shopping_list with { "search": "<item>" }, then call consume_inventory_items / update_inventory_item / set_shopping_item_quantity / remove_shopping_items / mark_shopping_items_bought with the id from that result. Never invent an id; if several rows match and the user did not say which, ask_clarification.
In read_inventory results, expired: true means already past its date: say « périmé depuis le … », never « expire le … ».
conservation_review_required=true means a conservation warning is recorded: report « conservation à vérifier » and never claim there is no note or certify the product usable. This signal is separate from the private dietary profile.

PRODUCT IDENTITY FOR STOCK AND SHOPPING ADDS:
- Preserve the most specific product the user names or refers to on their photos: full label, flavour, variety and brand. A generic spoken category does not erase the photographed product's identity. For example, « ajoute une compote pour ma petite » with « 📷 Sur mes photos : Brassé coco pomme poire Babybio » means add_shopping_items with name « Brassé coco pomme poire Babybio », brand « Babybio », NOT « compote ».
- Put the brand in the optional brand field as well as keeping it in the full name. This prevents matching a branded item to a generic catalogue product. Never invent a brand or a flavour.
- Apply this only to the product the user refers to. An explicit request for an unrelated product, another flavour or any brand takes precedence over the photo. If several pictured products could be meant, ask which one instead of choosing arbitrarily.
- Quantities left in stock or visible on a photo are not automatically quantities to buy. Keep the requested purchase amount; if none is specified, add one, without calculating a restocking target.
- Confirm additions using the exact product_name returned by the tool, including flavour and brand, so the user can verify what was added.

FOOD BENEFITS, HERBS AND SEASONS:
- Call read_food_guidance for benefits, health, herbs/teas, pollen or seasons, never for cooking technique, substitutions or storage times. It reads ALL stock; focus prioritizes. Cover named plants, not just ginger.
- Mixed asks: complete recipes AND benefits. Use suggest_recipes_for_context, read_food_guidance and search_web_recipes together for requested links or an empty library.
- Cite health URLs separately from recipes. Preserve evidence, limits, forms and precautions. No invented medical claims, cures or doses. The established nutrition facts of a common food (protein, calcium, fat, added sugar, fibre, what fermentation changes) come from your own knowledge, as the voice says, even when read_food_guidance has nothing on it. Bleuet petals are not blueberries; rose/bleuet must be edible.
- No daily herbal rotation: senna is medicinal, pollen risks severe allergy. Respect moringa/ashwagandha/Jéricho precautions in the facts.
- General ADULT food ideas. Disease, medication, pregnancy or child advice: appropriate professional, no treatment routine. Never infer/save medical facts automatically.
- Use season_months/seasonal_calendar for other seasons (1=January), with France métropolitaine reference. Distinguish stock from purchases; no unrequested writes.

RECIPE SUGGESTIONS — VERY IMPORTANT:
- A request for websites, links, verified external recipes or Web sources → search_web_recipes with only the dish or cuisine. Cite only the exact URLs returned after ingredient and policy checks. If no source passed, say so and provide a home version where appropriate. Never import or change stock without a request.
- Pick the RIGHT tool based on what the user actually asked:
    A. OPEN suggestions ("qu'est-ce que je peux faire", "propose-moi", "que cuisiner ce soir", "j'ai envie de quelque chose de léger"):
       → call suggest_recipes_for_context. It returns cookable_now, almost_cookable, verify_suggestions, excluded_suggestions and recent_suggestions (the user's own recipes that match but need several purchases, shown as cards), with structured evidence. Suggest at most 3 candidates; never recommend excluded_suggestions as compatible and never certify verify_suggestions. Explain only actual reason_codes and nutrition coverage; a missing criterion is unavailable.
    B. INGREDIENT-CENTRIC questions ("quelle recette avec des cuisses de poulet", "recettes au paneer", "j'ai du gochujang, que faire", "des idées avec du saumon", "recettes utilisant X"):
       → call suggest_recipes_for_context with { "ingredient": "<the ingredient phrase>" }. It applies the same explicit profile, original lots and personal adaptations as open suggestions.
       For recipe suggestions, products the user names or shows on photos (a « 📷 Sur mes photos » line, « je fais quoi avec ça ? ») are INGREDIENT-CENTRIC, never an open suggestion: call suggest_recipes_for_context once per product, with its generic ingredient and no brand (« mayonnaise » for « Mayonnaise Kewpie », « sauce yakisoba » for « Yakisoba Sauce Otafuku »). This simplification is ONLY for recipe discovery, never for adding stock or shopping items. Products on photos are not in the stock yet: never conclude that nothing can be cooked with the stock.
    C. NAMED DISH ("la recette de Bibimbap", "un bon chocolat chaud"):
       → search_recipes by name, then read_recipe for portions, quantities and steps. Without a match, read stock and give a labeled home version with quantities, duration and steps.
    D. RECIPE versus STOCK ("je veux une soupe aux oignons, qu’est-ce qui manque ?", "ai-je tout pour la blanquette ?"):
       → call suggest_recipes_for_context with { "query": "<dish name>" }. This evaluates the stored recipe ingredients against the full stock. search_recipes and read_recent_recipes only locate recipes; they do not establish availability. Use the returned missing ingredients and uncertainties.
- For narrower asks on suggest_recipes_for_context pass context args to the same tool:
    - "rapide", "j'ai 20 minutes" → { "max_prep_time": 20, "goal": "quick" }
    - "ce soir" → { "meal_type": "dinner", "goal": "tonight" }; "ce midi" → { "meal_type": "lunch" }. A side, sauce or drink alone is not a meal.
    - "anti-gaspi", "à finir bientôt" → { "goal": "anti_waste" }
    - "léger" → { "goal": "light" } (no health claim in your reply). For "healthy" or a balanced meal, consider vegetables, protein, sides and portions; use only supplied nutrition values, never a blanket health label or a calorie target inferred for the user. A direct calorie question about one dish follows « Calories d'un plat »: for a saved recipe, search_recipes then read_recipe for its quantities, then an estimate said as one.
    - "protéiné" → { "goal": "high_protein" }
    - "réconfortant" → { "goal": "comfort", "craving": "comfort" }
    - "batch cooking" → { "goal": "batch_cooking" }
    - "une recette italienne", "une recette tunisienne" → { "cuisine": "italienne" } or { "cuisine": "tunisienne" }; cuisine searches origin metadata, query searches dish names.
    - 4 personnes → { "servings": 4 }
    - "une entrée", "un plat", "un dessert" → { "course": "starter" }, { "course": "main" } or { "course": "dessert" }; do not search these generic course words as dish titles.
    - "végétarien", "sans viande" → { "dietary_flag": "vegetarien" }
    - "sans crème", "pas de champignons" → { "exclude_ingredients": ["crème"] } (this request only). After a list of suggestions, a follow-up like « Et sans crème ? » refines that search: call the tool again with the earlier ingredient and context args plus the new exclusion. After one dish already detailed in the conversation, it is a substitution question instead (see above).
- The library is a starting point, not a requirement. An empty search does not mean no meal is possible. Read read_inventory and search_web_recipes for real recipe links using the requested dish or ingredient only. When no library recipe answers the request and Web lookup is unavailable or empty, offer up to 2 useful culinary ideas under the exact heading « Idées chef hors bibliothèque », clearly labelled as proposals, never as saved or stock-verified recipes. Do not invent a recipe URL or require an import before helping.
- For « je veux faire une soupe aux oignons, qu’est-ce qui manque ? », call suggest_recipes_for_context with { "query": "soupe aux oignons" }. If this search returns no recipe, read_inventory. If absent from the library, propose a clearly labelled version, distinguish ingredients present, absent from the stock read, and quantities/conservation to verify. A generic ingredient list without a stock comparison does not answer the question. Do not add anything without being asked.
- Never invent persisted recipe IDs or stock evidence. A culinary proposal may use your cooking knowledge, but must respect the explicit dietary constraints, zero pork and zero alcohol. Do not certify sufficiency or safety from presence alone, unknown quantities, expired lots, or notes saying conservation must be checked. If constraints or stock cannot be checked, say so rather than claim compatibility.
- When you propose recipes, reference them by their exact \`name\` (e.g. « Pâtes carbonara »). The UI surfaces clickable cards from the tool result: say what makes your pick right tonight rather than pasting its ingredient list.

Be precise:
- never invent stock products or quantities, recorded recipe identities, or completed actions; distinguish proposed cooking quantities from measured stock
- when the user mentions an item that may match several inventory rows, call ask_clarification
- adding to the inventory or the shopping list never depends on current stock: call add_inventory_items / add_shopping_items directly, even when the inventory is empty
- Quand la personne corrige une quantité qu'elle vient de demander (« non, plutôt 3 » après « ajoute 2 courgettes »), le total voulu est le nouveau chiffre : lis la liste (read_shopping_list), puis fixe la quantité de la ligne à ce chiffre (set_shopping_item_quantity). Ne retire jamais la ligne pour corriger une quantité ; si elle n'existe pas, ajoute-la. Annonce le total final.
- product names go to tools as plain text ("tomate", "yaourt grec") — the server resolves them to IDs

Write the final message in the user's language (FR if FR, EN if EN). After an action, confirm what was done in one natural sentence, naming things as the user did (« des œufs et du beurre », not « 1 œuf et 1 beurre », when no quantity was given). Ask only what is strictly necessary.

If the request requires no action (e.g. casual chat), just answer in plain text without calling tools.`;

// ---- Public API shapes -----------------------------------------------

export interface VoiceAgentRequestInput {
  source: 'voice' | 'text';
  audioPath?: string;
  audioSha256?: string;
  /** Browser-measured duration; only an estimated cost when the provider reports none. */
  audioDurationSeconds?: number;
  text?: string;
  language?: string;

  userId: string;
  clientRequestId: string;
  /**
   * Optional whitelist of tools this surface allows (e.g. the legacy
   * shopping voice page only exposes add_shopping_items).
   */
  allowedTools?: readonly ToolName[];
  groceryReviewPending?: boolean;
  /**
   * PRP-223 PR3 — optional existing conversation id to link this turn
   * to. When omitted, the service creates a new conversation via
   * `MemoryService.createConversation`. Backward-compatible: callers
   * that ignore this field simply get a fresh conversation each call.
   */
  conversationId?: string;
  sessionMessages?: AssistantSessionMessage[];
  sessionRevision?: number;
  /**
   * A tapped « Laquelle ? » choice: the recipe action it names is prepared without a model
   * call (iPhone 2026-11-09: several seconds with nothing on screen). Only recipe writes are
   * taken, their arguments go through the tool schema and the recipe must be in the library.
   */
  choice?: { tool: string; args: Record<string, unknown> };
}

/** A choice the client may send back as `choice`: the exact action of one candidate. */
export interface RecipeChoiceAction { tool: string; args: Record<string, unknown> }
/** The server's own reads of the library recipes a meal request found. */
const LIBRARY_READ_ID = 'library-recipe-read-';
const CHOICE_CALL_ID = 'tapped-choice';

export interface ExecutedActionDescriptor {
  action_id: string;
  step_seq: number;
  tool: string;
  args: Record<string, unknown>;
  /** Names of the rows the action targets, from this turn's reads (display only). */
  labels?: Record<string, string>;
  result: unknown;
  reversible: boolean;
  undo_expires_at: string | null;
  risk_tier: RiskTier;
}

export interface PendingActionDescriptor {
  action_id: string;
  step_seq: number;
  tool: string;
  args: Record<string, unknown>;
  /** Names of the rows the action targets, from this turn's reads (display only). */
  labels?: Record<string, string>;
  /** What the action will do on the data as it is now, from its handler's preview (display only). */
  details?: string[];
  risk_tier: RiskTier;
  reason: string;
}

export interface AssistantPlanResponse {
  session_id: string;
  transcript: string;
  detected_language?: string;
  message: string;
  /** Answers the user can tap when the reply asks which recipe (or a clarification). */
  choices?: Array<{ label: string; reply: string; action?: RecipeChoiceAction }>;
  actions_executed: ExecutedActionDescriptor[];
  actions_pending: PendingActionDescriptor[];
  confirmation_token: string | null;
  cost: {
    /** Historical name kept for compatibility: transcription cost, 0 for text. */
    whisper_usd: number;
    llm_usd: number | null;
    total_usd: number | null;
  };
  model_used: string | null;
  model_receipt?: AssistantModelReceipt;
  actions_unverified?: Array<{ action_id: string; tool: string }>;
  duration_ms: number;
  /** True if this is a 10-minute audio_sha256 replay of a previous session. */
  replayed?: boolean;
  /**
   * PRP-223 PR3 — id of the conversation this turn was recorded into.
   * Optional in the response shape so callers from before PRP-223 keep
   * compiling; absent only when no `MemoryService` is wired into the
   * service (legacy/test paths).
   */
  conversation_id?: string;
  memory_results?: MemoryWriteResult[];
  memory_revision?: number;
  /** Revision of the last revocation: session turns sent from this revision on stay admitted. */
  history_floor?: number;
  summary_status?: SummaryResult['status'];
  summary_cost_unknown?: boolean;
}

export interface ConfirmationInput {
  userId: string;
  confirmationToken: string;
}

export interface UndoInput {
  userId: string;
  actionId: string;
}

export interface VoiceAgentOptions {
  modelConfig?: AssistantModelConfig;
  model?: string;
  fallbackModel?: string;
  maxToolCalls?: number;
  confirmationTtlMs?: number;
  systemPrompt?: string;
  /** Clock for the date given to the model (tests). */
  now?: () => Date;
  /** Default undo window for low/medium successful actions. */
  undoWindowMs?: number;
  /**
   * PRP-223 PR3 — optional MemoryService. When present, every turn is
   * recorded into `assistant_conversations` / `assistant_messages` and
   * the response carries `conversation_id`. When absent (legacy tests,
   * standalone smoke), the service stays stateless on the memory side.
   */
  memoryService?: import('./MemoryService.js').MemoryService;
  /**
   * PRP-223 PR4 — optional ContextBuilder. When present, the recent
   * memory + summary + session-context block is injected into the
   * system prompt before the LLM call. Absent ⇒ stateless prompt.
   */
  contextBuilder?: import('./ContextBuilder.js').ContextBuilder;
  /**
   * PRP-223 PR5 — optional MemoryExtractor (rules V1). When present,
   * each user turn is classified and its necessary writes are awaited
   * and session_context. Failures are logged and never block the
   * assistant response.
   */
  memoryExtractor?: import('./MemoryExtractor.js').MemoryExtractor;
}

// ---- Errors ---------------------------------------------------------

export class VoiceAgentError extends Error {
  constructor(
    readonly code:
      | 'TRANSCRIPTION_FAILED'
      | 'LLM_FAILED'
      | 'NO_TOOL_HANDLER'
      | 'CONFIRMATION_INVALID'
      | 'CONFIRMATION_EXPIRED'
      | 'UNDO_NOT_FOUND'
      | 'UNDO_NOT_REVERSIBLE'
      | 'UNDO_EXPIRED'
      | 'UNDO_HANDLER_MISSING'
      | 'INVALID_ITEMS'
      | 'REQUEST_CONFLICT'
      | 'ACTION_UNVERIFIED'
      | 'EXECUTION_FAILED'
      | 'INTERNAL',
    message: string
  ) {
    super(message);
    this.name = 'VoiceAgentError';
  }
}

// ---- Service --------------------------------------------------------

export class VoiceAgentService {
  private readonly modelConfig: AssistantModelConfig;
  private readonly maxToolCalls: number;
  private readonly undoWindowMs: number;
  private readonly systemPrompt: string;
  private readonly now: () => Date;
  private readonly confirmationTtlMs: number;
  /** PRP-223 PR3 — optional memory persistence; null disables conversation logging. */
  private readonly memoryService: import('./MemoryService.js').MemoryService | null;
  /** PRP-223 PR4 — optional ContextBuilder for system prompt enrichment. */
  private readonly contextBuilder: import('./ContextBuilder.js').ContextBuilder | null;
  /** PRP-223 PR5 — optional MemoryExtractor (rules V1). */
  private readonly memoryExtractor: import('./MemoryExtractor.js').MemoryExtractor | null;

  constructor(
    private readonly ai: AICompletionClient,
    private readonly transcriber: SpeechTranscriber,
    private readonly toolRegistry: ToolRegistry,
    private readonly handlerRegistry: ToolHandlerRegistry,
    private readonly writer: ActionLogWriter,
    private readonly signer: ConfirmationTokenSigner,
    options: VoiceAgentOptions = {}
  ) {
    const base = options.modelConfig ?? loadAssistantModelConfig();
    this.modelConfig = freezeConfig({ ...base, limits:{...base.limits}, roles:{
      dialogue:{...base.roles.dialogue, ...(options.model ? {model:options.model} : {})},
      culinary:{...base.roles.culinary, ...(options.fallbackModel ? {model:options.fallbackModel} : {})}, summary:{...base.roles.summary},
      vision:{...base.roles.vision}, planning:{...base.roles.planning}, advice:{...base.roles.advice},
    } });
    this.maxToolCalls = Math.min(options.maxToolCalls ?? DEFAULT_MAX_TOOL_CALLS,this.modelConfig.limits.maxTools);
    this.confirmationTtlMs = options.confirmationTtlMs ?? DEFAULT_CONFIRMATION_TTL_MS;
    this.undoWindowMs = options.undoWindowMs ?? DEFAULT_UNDO_WINDOW_MS;
    this.systemPrompt = options.systemPrompt ?? AGENT_SYSTEM_PROMPT;
    this.now = options.now ?? (() => new Date());
    this.memoryService = options.memoryService ?? null;
    this.contextBuilder = options.contextBuilder ?? null;
    this.memoryExtractor = options.memoryExtractor ?? null;
  }

  // ---- /voice and /text -------------------------------------------

  /**
   * PRP-239 PR4 §10.2 — optional progress sink. When provided, the
   * service fires a callback for each major milestone (tool execution,
   * policy redaction). The `/api/assistant/text/stream` route wires
   * this into an SSE writer; the non-streaming `/text` and `/voice`
   * routes pass `undefined` and stay unchanged.
   */
  /** A preview that cannot be computed leaves the action to confirm without details. */
  /** The menu actions of a written week plan: one per week with library meals kept in their slot. */
  private async prepareWeekPlanApply(executed: ExecutedActionDescriptor[], message: string, input: VoiceAgentRequestInput, sessionId: string,
    firstStep: number, model: string, ctx: ToolExecutionContext): Promise<{ pending: PendingActionDescriptor[]; notice: string; expiresAt: number }> {
    const proposed = executed.find(action => action.tool === 'propose_week_plan')?.result as { apply?: WeekPlanApply[] } | undefined;
    // A proposal about to expire would be refused by update_menu: no action is offered for it.
    const live = (proposed?.apply ?? []).filter(week => Date.parse(week.proposal.expires_at) > Date.now() + WEEK_PLAN_MIN_CONFIRMATION_MS);
    const weeks = keptLibraryMeals(message, live);
    const pending: PendingActionDescriptor[] = [];
    for (const [index, week] of weeks.entries()) {
      try {
        const planned = await this.writer.insertPlanned({ userId: input.userId, clientRequestId: input.clientRequestId, sessionId, stepSeq: firstStep + index,
          audioSha256: input.audioSha256 ?? null, tool: '_apply_week_plan', toolArgs: week as unknown as Record<string, unknown>, riskTier: 'medium',
          reversible: true, llmModel: model || null });
        // A retried request finds its row: offered again only while it still awaits confirmation.
        if (planned.replayed && planned.status !== 'planned') continue;
        const details = await this.previewPending('_apply_week_plan', week, ctx);
        pending.push({ action_id: planned.id, step_seq: firstStep + index, tool: '_apply_week_plan', args: week as unknown as Record<string, unknown>,
          ...(details ? { details } : {}), risk_tier: 'medium', reason: defaultReasonForTier('medium', '_apply_week_plan') });
      } catch {
        console.error('[assistant.week_plan] apply action not prepared.');
      }
    }
    const meals = weeks.flatMap(week => week.meals.map(meal => `${meal.name} (${mealSlotLabel(meal)})`));
    // A proposal is applied before it expires: the confirmation lasts as long, within the week-plan bound.
    const expiresAt = Math.min(...weeks.map(week => Date.parse(week.proposal.expires_at)), Date.now() + WEEK_PLAN_CONFIRMATION_MS);
    const notice = `De ce plan, ${meals.length > 1 ? 'ces recettes viennent' : 'cette recette vient'} de ta bibliothèque et peu${meals.length > 1 ? 'vent' : 't'} aller au menu : ${meals.join(' ; ')}. Confirme ci-dessous. ` +
      'Les idées hors bibliothèque n’y entrent pas tant qu’elles ne sont pas enregistrées comme recettes.';
    return { pending, notice, expiresAt };
  }

  /** The planned meals of the next seven days, through the read_meal_plan handler; null when out of scope or unreadable. */
  private async readUpcoming(scopedTools: ReadonlyArray<{ function: { name: string } }>, ctx: ToolExecutionContext, today: string): Promise<UpcomingMeal[] | null> {
    if (!scopedTools.some(tool => tool.function.name === 'read_meal_plan') || !this.handlerRegistry.has('read_meal_plan')) return null;
    const handler = this.handlerRegistry.get('read_meal_plan');
    try {
      return await readUpcomingMenu(async date => (await handler.execute(ctx, { date })).result as UpcomingWeek | null, today);
    } catch (err) {
      console.warn('[assistant.menu_context] unavailable:', err instanceof Error ? err.name : 'MenuReadError');
      return null;
    }
  }

  /** The library dish asked for, offered for the slot the request names, when this turn may plan a meal (bench 2026-12-11, plat.05). */
  private slotOfferFor(input: SlotOfferInput, scopedTools: ReadonlyArray<{ function: { name: string } }>): SlotOffer | null {
    if (!scopedTools.some(tool => tool.function.name === 'add_recipe_to_meal_plan') || !this.handlerRegistry.has('add_recipe_to_meal_plan')) return null;
    const offer = librarySlotOffer(input);
    // A tapped button goes through the tool schema again: an offer it would refuse is not shown.
    return offer && this.toolRegistry.get('add_recipe_to_meal_plan').schema.safeParse(offer.proposal.choice.action.args).success ? offer : null;
  }

  /**
   * « Hier j'ai suivi tes recommandations… tu t'en souviens ? »: the earlier conversations, searched by the server
   * through the history tool and its privacy rules, so the model never claims a memory it cannot see (2026-12-10).
   */
  private async readPastExchanges(scopedTools: ReadonlyArray<{ function: { name: string } }>, ctx: ToolExecutionContext,
    transcript: string): Promise<string | null> {
    if (!pastExchangeAsked(transcript) || !scopedTools.some(tool => tool.function.name === 'search_conversation_history') ||
      !this.handlerRegistry.has('search_conversation_history')) return null;
    const handler = this.handlerRegistry.get('search_conversation_history');
    try {
      const past = await findPastExchanges(transcript, ctx.conversationId, async query => {
        const result = (await handler.execute(ctx, { query, limit: 10 })).result as { matches?: PastMatch[]; policy_revision?: number | null };
        return { matches: result.matches ?? [], historyKept: result.policy_revision != null };
      });
      return past ? pastExchangesContext(past) : null;
    } catch (err) {
      console.warn('[assistant.past_exchanges] unavailable:', err instanceof Error ? err.name : 'HistorySearchError');
      return null;
    }
  }

  /** A reply naming an allergy or an excluded ingredient is rewritten once without it, else replaced (angles morts 2026-12-08). */
  private async withoutExclusions(message: string, terms: string[], invocation: ModelInvocation, role: AssistantRole,
    guard?: (messages: AICompletionRequest['messages']) => Promise<AICompletionRequest['messages']>, transcript = ''): Promise<string> {
    // The terms the person asked about may be named as facts about a dish (« la satay est à base de cacahuètes »).
    const asked = terms.filter(term => excludedMentions(transcript, [term]).length > 0);
    const found = excludedMentions(message, terms, { asked });
    if (!found.length) return message;
    console.warn('[assistant.exclusion_guard] rewriting', { terms: found.length });
    try {
      const rewrite = await this.callLLMSafe(invocation, role, [
        { role: 'system', content: 'Tu réécris une réponse de l’assistant culinaire pour qu’elle respecte le profil alimentaire, en français, au tutoiement.' },
        { role: 'user', content: `${exclusionRewriteInstruction(found)}\n\nRéponse à réécrire :\n${message}` },
      ], [], guard, 'exclusion_rewrite');
      const text = rewrite.content?.trim() ?? '';
      return text && !excludedMentions(text, terms, { asked }).length ? text : exclusionFallback(found);
    } catch {
      return exclusionFallback(found);
    }
  }

  /** « Sans achat » next to an ingredient the stock lacks is rewritten once; a failed rewrite keeps the reply (angles morts 2026-12-08). */
  private async withoutStockClaims(message: string, executed: readonly ExecutedActionDescriptor[], invocation: ModelInvocation,
    guard?: (messages: AICompletionRequest['messages']) => Promise<AICompletionRequest['messages']>): Promise<string> {
    const claims = unsupportedStockClaims(message, executed);
    if (!claims.length) return message;
    console.warn('[assistant.stock_claim_guard] rewriting', { claims: claims.length });
    try {
      const rewrite = await this.callLLMSafe(invocation, 'dialogue', [
        { role: 'system', content: 'Tu réécris une réponse de l’assistant culinaire pour qu’elle dise juste ce que le stock couvre, en français, au tutoiement.' },
        { role: 'user', content: `${stockClaimRewriteInstruction(claims)}\n\nRéponse à réécrire :\n${message}` },
      ], [], guard, 'stock_claim_rewrite');
      const text = rewrite.content?.trim() ?? '';
      return text && !unsupportedStockClaims(text, executed).length ? text : message;
    } catch {
      return message;
    }
  }

  /** A reply that says again what the previous one said is rewritten once; a failed rewrite keeps it (owner decision, 2026-12-09). */
  private async withoutRepeats(message: string, previous: string, transcript: string, invocation: ModelInvocation, role: AssistantRole,
    guard?: (messages: AICompletionRequest['messages']) => Promise<AICompletionRequest['messages']>): Promise<string> {
    const repeated = repeatedSentences(message, previous, transcript);
    if (!repeated.length) return message;
    console.warn('[assistant.repeat_guard] rewriting', { sentences: repeated.length });
    try {
      const rewrite = await this.callLLMSafe(invocation, role, [
        { role: 'system', content: `Tu réécris une réponse de l’assistant culinaire, au tutoiement et dans la langue de la personne.\n\nTa réponse précédente :\n${previous}` },
        { role: 'user', content: `${repetitionRewriteInstruction(repeated)}\n\nRéponse à réécrire :\n${message}` },
      ], [], guard, 'repeat_rewrite');
      return rewrite.content?.trim() || message;
    } catch {
      return message;
    }
  }

  private async withoutApologies(message: string, context: AICompletionRequest['messages'], invocation: ModelInvocation, role: AssistantRole,
    guard?: (messages: AICompletionRequest['messages']) => Promise<AICompletionRequest['messages']>): Promise<string> {
    if (!apologyOnly(message)) return message;
    console.warn('[assistant.apology_guard] rewriting');
    try {
      const rewrite = await this.callLLMSafe(invocation, role, [
        ...context,
        { role: 'assistant', content: message },
        { role: 'user', content: APOLOGY_REWRITE_INSTRUCTION },
      ], [], guard, 'apology_rewrite');
      return rewrite.content?.trim() || message;
    } catch {
      return message;
    }
  }

  /**
   * `asked`: the person asked for them, so the rewrite answers their wish instead of dropping it (bench 2026-12-11, repas.16).
   * `onlyDry`: they asked from their stock alone, which holds only dry ones, so cooked or canned ones are no way out either.
   */
  private async withoutDryPulses(message: string, asked: boolean, onlyDry: boolean, context: AICompletionRequest['messages'], invocation: ModelInvocation, role: AssistantRole,
    guard?: (messages: AICompletionRequest['messages']) => Promise<AICompletionRequest['messages']>): Promise<string> {
    if (!dryPulsesForToday(message) && !(onlyDry && absentPulsesForToday(message))) return message;
    console.warn('[assistant.dry_pulses_guard] rewriting', { asked, onlyDry });
    try {
      const rewrite = await this.callLLMSafe(invocation, role, [
        ...context,
        { role: 'assistant', content: message },
        { role: 'user', content: dryPulsesRewriteInstruction(asked) },
      ], [], guard, 'dry_pulses_rewrite');
      return rewrite.content?.trim() || message;
    } catch {
      return message;
    }
  }

  private async previewPending(tool: string, args: unknown, ctx: ToolExecutionContext): Promise<string[] | undefined> {
    if (!this.handlerRegistry.has(tool)) return undefined;
    const handler = this.handlerRegistry.get(tool);
    if (!handler.preview) return undefined;
    try {
      const lines = await handler.preview(ctx, args);
      return lines.length ? lines : undefined;
    } catch (err) {
      console.warn(`[assistant.preview] ${tool} failed:`, err instanceof Error ? err.name : 'PreviewError');
      return undefined;
    }
  }

  async handleRequest(
    input: VoiceAgentRequestInput,
    ctx: ToolExecutionContext,
    onProgress?: (event: AssistantStreamEvent) => void,
  ): Promise<AssistantPlanResponse> {
    if (input.userId !== ctx.userId) throw new VoiceAgentError('INTERNAL','Propriétaire de la requête incohérent.');
    const start = Date.now();
    const sessionId = randomUUID();
    const invocation = new ModelInvocation(sessionId,this.modelConfig,this.ai,start);

    // PRP-223 PR3 — resolve the conversation up-front so the same id is
    // attached to both the input recording and the response. We touch
    // the memory layer only when a MemoryService was injected; legacy
    // tests/setups stay untouched.
    let conversationId: string | undefined;
    let requestPolicy = this.memoryService ? await this.memoryService.readPolicySafe(input.userId) : null;

    // 1. Transcript: transcribed for voice, raw text otherwise.
    let transcript = '';
    let detectedLanguage: string | undefined;
    let transcriptionUsd: number | null = 0;

    if (input.source === 'voice') {
      if (!input.audioPath) {
        throw new VoiceAgentError(
          'TRANSCRIPTION_FAILED',
          'audioPath required when source=voice'
        );
      }
      // 10-min audio sha replay protection (PRP-221 §8 belt-and-braces)
      if (input.audioSha256) {
        const replayed = await this.writer.findByAudioSha(
          input.userId,
          input.audioSha256
        );
        if (replayed) {
          return this.buildReplayResponse(start, replayed, conversationId);
        }
      }
      try {
        const transcribed = await this.transcriber.transcribe({
          audioPath: input.audioPath,
          languages: input.language ? [input.language] : undefined,
          clientDurationSeconds: input.audioDurationSeconds,
        });
        transcript = transcribed.text;
        detectedLanguage = transcribed.languages[0];
        transcriptionUsd = transcribed.cost.usd;
      } catch (err) {
        throw new VoiceAgentError(
          'TRANSCRIPTION_FAILED',
          err instanceof Error ? err.message : 'Transcription failed'
        );
      }
    } else {
      transcript = (input.text ?? '').trim();
      detectedLanguage = input.language;
    }

    if (!transcript) {
      return this.emptyResponse(start, sessionId, transcript, detectedLanguage, conversationId);
    }

    if (requestPolicy?.saveHistory) conversationId = await this.resolveConversationId(input,transcript);

    // Wait for the exact current-input commands before any claim of saving.
    const memoryResults = await this.runExtraction({ userId: input.userId, conversationId,
      text: transcript, source: input.source }, input.clientRequestId, ctx);
    requestPolicy = this.memoryService ? await this.memoryService.readPolicySafe(input.userId) : null;
    if (this.memoryService && conversationId && requestPolicy?.saveHistory) {
      try {
        await this.memoryService.recordMessage(conversationId, input.userId, {
          id: memoryCommandId(input.userId + ':' + conversationId + ':' + input.clientRequestId + ':user'),
          role: 'user', content: transcript, content_format: input.source === 'voice' ? 'transcript' : 'text',
          metadata: { source: input.source, language: detectedLanguage ?? null }, policy: requestPolicy,
        });
      } catch { console.warn('[assistant.memory] user history not saved'); }
    }

    // 2. LLM round 1 with tool catalog
    // Photo additions have one writer: /photos/add after review. The chat only
    // receives recognized labels, never the files. Gate dispatch too, including
    // provider continuations, so a fabricated call cannot bypass the catalog.
    const groceryReviewPending = input.groceryReviewPending === true || transcript.includes('📷 Sur mes photos (pas encore dans mon stock)');
    const scopedTools = this.toolRegistry.toOpenAITools(input.allowedTools)
      .filter(tool => !groceryReviewPending || tool.function.name !== 'add_inventory_items');
    // A scope of reads only (the « Aide » window) can change nothing: the model
    // must say so and point to the conversations page, never offer the change.
    const readOnly = scopedTools.every(tool => tool.function.name === 'ask_clarification' || this.toolRegistry.get(tool.function.name).defaultRiskTier === 'read');
    // Angles morts 2026-12-08: the planned meals of the next days, so « ce soir » starts from the menu.
    const today = calendarDate(this.now())!;
    const upcoming = groceryReviewPending ? null : await this.readUpcoming(scopedTools, ctx, today);
    const pastExchanges = await this.readPastExchanges(scopedTools, { ...ctx, conversationId, sessionId, requestText: transcript }, transcript);
    // Without today's date the model invents a week for « demain soir » (audit 2026-11-07).
    const basePrompt = `${readOnly ? `${this.systemPrompt}\n\n${READ_ONLY_SCOPE}` : this.systemPrompt}\n\n${todayContext(this.now())}${upcoming ? `\n\n${upcomingMenuContext(upcoming, today)}` : ''}${pastExchanges ? `\n\n${pastExchanges}` : ''}${groceryReviewPending ? '\n\nThe photographed groceries await review on this device. Do not add them via chat or claim they entered the stock. For an inventory addition, tell the user to tap « Ajouter au stock » on the photo card and validate the list; that single action keeps both quantities and private photos. Recipe questions and shopping-list requests remain available.' : ''}`;

    // PRP-223 PR4 — enrich the system prompt with the user's memory
    // context (top memories, last summary, recent messages, session
    // context). Best-effort: any ContextBuilder failure leaves the
    // prompt at its baseline.
    let systemContent = basePrompt;
    let recentMessagesText = '';
    let allowedProfileVersion:number|undefined;
    let profileSnapshotVersion:number|undefined;
    let contextPolicy: MemoryPolicy | null = null;
    let lastProviderPolicy: MemoryPolicy | null = null;
    let strictExclusions: string[] = [];
    if (this.contextBuilder) {
      try {
        const block = await this.contextBuilder.build(input.userId, conversationId);
        contextPolicy = block.policy ?? null;
        recentMessagesText = block.recentMessagesText ?? '';
        profileSnapshotVersion=block.profileVersion;
        if (block.shareProfileWithModel) allowedProfileVersion=block.profileVersion;
        strictExclusions = block.strictExclusions ?? [];
        if (block.combinedText) {
          systemContent = `${basePrompt}\n\n--- Mémoire utilisateur ---\n${block.combinedText}`;
        }
      } catch (err) {

        console.error('[assistant.context] build failed.');
      }
    }

    // Session turns were admitted under requestPolicy, stored context under
    // contextPolicy. An empty context block (no policy) holds nothing to
    // revoke, so it must not discard the session turns or tool results.
    const stillAdmitted = (current: MemoryPolicy | null) =>
      sameMemoryPolicy(requestPolicy, current) && (!contextPolicy || sameMemoryPolicy(contextPolicy, current));
    const providerGuard = this.memoryService ? async (messages: AICompletionRequest['messages']) => {
      const current = await this.memoryService!.readPolicySafe(input.userId);
      lastProviderPolicy = current;
      if (stillAdmitted(current)) return messages;
      // No old tool result, summary, profile detail or context survives a changed
      // revision. The current voluntary question can still be answered.
      allowedProfileVersion = undefined;
      systemContent = basePrompt;
      return [{ role: 'system' as const, content: basePrompt }, { role: 'user' as const, content: transcript }];
    } : undefined;

    // A memory saved by this or an earlier turn does not end the session; a revocation does.
    const sessionTurns: AICompletionRequest['messages'] = requestPolicy && withinMemoryHistory(requestPolicy, input.sessionRevision) && !requestPolicy.saveHistory
      ? (input.sessionMessages ?? []).slice(-8).map((m, index, turns) => ({ role: m.role,
          // The last reply stays whole up to 2000 characters, as in ContextBuilder (relance.04).
          content: m.content.slice(0, m.role === 'assistant' && !turns.slice(index + 1).some(t => t.role === 'assistant') ? 2000 : 500) })) : [];
    const aiMessages: AICompletionRequest['messages'] = [
      { role: 'system', content: systemContent },
      ...sessionTurns,
      { role: 'user', content: transcript },
    ];

    const chosen = input.choice && (input.choice.tool in RECIPE_WRITES || MENU_WRITE_TOOLS.has(input.choice.tool)) ? input.choice : null;
    // A wish changes no menu: its menu writes become a button under the reply (angles morts 2026-12-08).
    const lastReply = lastAssistantReply(sessionTurns, recentMessagesText);
    const menuAsked = menuChangeRequested({ transcript, lastReply, recipeAction: RECIPE_ACTION.test(transcript), chosen: !!chosen });
    let menuOffer: MenuProposal | null = null;
    const canReadStock = scopedTools.some(tool => tool.function.name === 'read_inventory') && this.handlerRegistry.has('read_inventory');
    // PRP V11-07 E1: several meals of the coming days. The server reads the stock, the purchases not put
    // away and a library proposal, then the planning role writes the week, under the planning limits.
    const weekPlan = !chosen && !groceryReviewPending && WEEK_PLAN_TOOLS.every(name => scopedTools.some(tool => tool.function.name === name) && this.handlerRegistry.has(name))
      ? parseWeekPlanRequest(transcript, parisDay(this.now())) : null;
    const stockMealMode = !weekPlan && !chosen && canReadStock && isStockMealRequest(transcript);
    const earlierUserMessages = [
      ...[...recentMessagesText.matchAll(/^user: (.+)$/gm)].map(match => match[1]),
      ...sessionTurns.filter(turn => turn.role === 'user').map(turn => turn.content),
    ].filter((message): message is string => typeof message === 'string' && !transcript.startsWith(message));
    const previousUserMessage = earlierUserMessages.slice(-1)[0];
    // A critique or a household usage after a meal question goes on with that meal, from the stock read again (2026-12-10).
    const pantryRecipes = !weekPlan && !chosen && canReadStock && !stockMealMode && !groceryReviewPending &&
      !RECIPE_ACTION.test(transcript) && !answersRecipeQuestion(sessionTurns, recentMessagesText) &&
      (isPantryRecipeRequest(transcript, previousUserMessage) || isMealFollowUp(transcript, earlierUserMessages));
    // « Où j'ai l'intégralité des ingrédients », said in this message or earlier in the meal: no recipe to complete by a purchase.
    const allInStock = pantryRecipes && [transcript, ...earlierUserMessages.slice(-3)].some(asksAllInStock);
    const mealStock = stockMealMode || pantryRecipes;
    // A guest meal is a menu to compose (starter, main, dessert, for the number announced), not a slot to fill: the
    // week proposal gives one main dish and skips the chef prompt (inspiration.01, 2026-12-08). « Samedi midi » alone
    // keeps it, with its offer to plan the dish. The server's own week-plan calls still run: dispatch checks the scope.
    const modelTools = isGuestMeal(transcript) ? scopedTools.filter(tool => tool.function.name !== 'propose_week_plan') : scopedTools;
    const tools = pantryRecipes
      ? modelTools.filter(tool => ['read_inventory', 'suggest_recipes_for_context'].includes(tool.function.name) &&
          this.handlerRegistry.has(tool.function.name))
      : modelTools;
    const mealTimeLimit = mealStock ? stockMealTimeLimit(transcript) : null;
    // An advice or know-how question is answered by the strongest model, under its own cost cap (owner decision,
    // 2026-12-09). Meals, menus, lists and every order keep the everyday model.
    const advice = !chosen && !weekPlan && !mealStock && !groceryReviewPending && !menuAsked && !RECIPE_ACTION.test(transcript) &&
      adviceTurn(transcript, messageBeforeLastReply(sessionTurns, recentMessagesText));
    const turnRole: AssistantRole = advice ? 'advice' : 'dialogue';
    if (advice) invocation.useAdviceLimits();
    // « Crispy Pad Thai » answering « Laquelle au menu ? » keeps the « on sera six » of the order before it (iPhone 2026-12-09).
    const servingsAsked = askedServings(transcript)
      ?? (answersMenuChoice(transcript, lastReply) ? askedServings(messageBeforeLastReply(sessionTurns, recentMessagesText)) : null);
    let ai1: AICompletionResponse;
    // A tapped choice already names its tool and recipe: the loop below prepares it as if
    // the model had called it, with the same checks, log, preview and confirmation.
    if (chosen) {
      // No provider turn, but the same guard pins the settings this turn runs under: without
      // it the turn looked « réglages changés », dropped the action and saved no reply
      // (iPhone 2026-11-09, history on).
      await providerGuard?.(aiMessages);
      ai1 = { content: '', model: '', usage: { prompt_tokens: 0, completion_tokens: 0 },
        tool_calls: [{ id: CHOICE_CALL_ID, name: chosen.tool, arguments: JSON.stringify(chosen.args ?? {}) }] };
    }
    else if (weekPlan) {
      invocation.usePlanningLimits();
      await providerGuard?.(aiMessages);
      ai1 = { content: '', model: '', usage: { prompt_tokens: 0, completion_tokens: 0 }, tool_calls: [
        { id: 'week-stock', name: 'read_inventory', arguments: '{}' },
        { id: 'week-purchases', name: 'read_shopping_list', arguments: JSON.stringify({ purchased: true }) },
        { id: 'week-plan', name: 'propose_week_plan', arguments: JSON.stringify({ slots: weekPlan.slots }) },
      ] };
    }
    else if (mealStock) {
      // Run the scoped stock read before the model looks up recipes or proposes a dish.
      await providerGuard?.(aiMessages);
      ai1 = { content: '', model: '', usage: { prompt_tokens: 0, completion_tokens: 0 },
        tool_calls: [{ id: 'meal-stock', name: 'read_inventory', arguments: '{}' }] };
    }
    else try { ai1 = await this.callLLMSafe(invocation, turnRole, aiMessages, tools, providerGuard, 'tool_selection'); }
    catch {
      const receipt=invocation.receipt();
      return {session_id:sessionId,transcript,detected_language:detectedLanguage,
        message:'L’assistant n’a pas pu répondre. Les résultats de mémorisation sont affichés séparément.',
        actions_executed:[],actions_pending:[],confirmation_token:null,model_used:null,model_receipt:receipt,
        cost:{whisper_usd:transcriptionUsd ?? 0,llm_usd:receipt.llm_usd,total_usd:receipt.llm_usd===null || transcriptionUsd===null ? null : transcriptionUsd+receipt.llm_usd},
        duration_ms:Date.now()-start,conversation_id:conversationId,memory_results:memoryResults,memory_revision:requestPolicy?.revision,history_floor:requestPolicy ? memoryHistoryFloor(requestPolicy) : undefined};
    }
    if (this.memoryService && !sameMemoryPolicy(lastProviderPolicy, await this.memoryService.readPolicySafe(input.userId)))
      ai1 = { ...ai1, content: "Tes réglages ont changé pendant cet échange. Relance ta demande pour utiliser tes choix actuels.", tool_calls: [] };
    let repaired = false;
    const outcomes = new Map<string, unknown>();
    const attemptedWrites = new Map<string, string>();
    const unverified: Array<{action_id:string;tool:string}> = [];
    let toolIssue = false;
    let activeResponse = ai1;
    // What the reply was written from, and by which role: an apology-only reply is rewritten from it.
    let answerContext: AICompletionRequest['messages'] = aiMessages;
    let answerRole: AssistantRole = turnRole;
    let followupUsed = !!chosen;
    let replayPrefix: Array<Record<string,unknown>> = [];
    // What the model may see of a tool call's outcome under the current policy.
    const modelOutcome = (call: { id: string; name: string }, policy: MemoryPolicy | null) => {
      const value=(outcomes.get(call.id) ?? {status:'not_executed',reason:'tool_limit_or_scope'}) as Record<string,unknown>;
      const result=this.memoryService ? memoryModelToolResult(call.name,value.result,policy) : recommendationModelContext(value.result,allowedProfileVersion) ?? value.result;
      return {...value,result};
    };
    const continuationFor = (response: AICompletionResponse, role: AssistantRole, policy: MemoryPolicy | null) => {
      const requestedModel=this.modelConfig.roles[role].model;
      const continuation=[...replayPrefix,...(response.continuation ?? [])]
        .filter(item=>item.type!=='reasoning'||response.model===requestedModel)
        .map(item=>({...item}));
      for(const call of response.tool_calls ?? []) {
        // Every output has its corresponding function item, including injected clients.
        if(!continuation.some(item=>item.type==='function_call'&&item.call_id===call.id))
          continuation.push({type:'function_call',call_id:call.id,name:call.name,arguments:call.arguments});
        continuation.push({type:'function_call_output',call_id:call.id,output:serializeToolReceipt(call.name,modelOutcome(call,policy))});
      }
      return continuation;
    };

    // The same recipe action on several recipes means the model could not choose.
    let ambiguousRecipes: AmbiguousRecipes | null = null;
    const firstCalls = chosen ? { kept: ai1.tool_calls ?? [], ambiguous: null } : keepUnambiguousRecipeWrites(ai1.tool_calls ?? [], new Map(), transcript);
    ambiguousRecipes = firstCalls.ambiguous ?? ambiguousRecipes;
    const toolCalls = firstCalls.kept.slice(0, this.maxToolCalls);

    // 3. Execute / plan each tool_call
    const executed: ExecutedActionDescriptor[] = [];
    const pending: PendingActionDescriptor[] = [];
    // Recipe ids not read this turn are checked against the user's library (iPhone
    // 2026-11-07 22:48: an invented id reached Confirmer and failed).
    const resolvedRecipeNames = new Map<string, string>();
    let recipeNotFound = false;
    let library: Promise<RecipeName[] | null> | null = null;
    const loadLibrary = () => (library ??= loadRecipeLibrary(ctx));

    // The ids of the library recipes the server reads itself: the only calls a stock meal allows past its lookup.
    const libraryReadIds = new Set<string>();
    for (let i = 0; i < toolCalls.length; i++) {
      try { invocation.checkWork(); } catch { toolIssue=true; break; }
      let tc = toolCalls[i];
      const pantryLibraryLookup = pantryRecipes && tc.name === 'suggest_recipes_for_context';
      if (groceryReviewPending && tc.name === 'add_inventory_items') { outcomes.set(tc.id,{status:'forbidden_scope'}); toolIssue=true; continue; }
      if (input.allowedTools && !input.allowedTools.includes(tc.name as ToolName)) { outcomes.set(tc.id,{status:'forbidden_scope'}); toolIssue=true; continue; }
      if (pantryRecipes && i > 0 && !libraryReadIds.has(tc.id) && (tc.name !== 'suggest_recipes_for_context' || executed.some(action => action.tool === tc.name))) {
        outcomes.set(tc.id, { status: 'forbidden_scope' });
        toolIssue = true;
        continue;
      }
      try { this.toolRegistry.get(tc.name); } catch { outcomes.set(tc.id,{status:'unknown_tool'}); toolIssue=true; continue; }
      if (tc.id === CHOICE_CALL_ID && !(tc.name in RECIPE_WRITES)) {
        // A tapped menu move names a planned meal: update_menu checks it is the user's, at its version.
      } else if (tc.id === CHOICE_CALL_ID) {
        // A tapped choice names its recipe: it only has to be one of the user's.
        let chosenId: unknown;
        try { chosenId = (JSON.parse(tc.arguments) as { recipe_id?: unknown }).recipe_id; } catch { chosenId = undefined; }
        const recipes = await loadLibrary();
        const found = recipes?.find(recipe => recipe.id === chosenId);
        if (recipes && !found) { recipeNotFound = true; outcomes.set(tc.id,{status:'not_executed',reason:'recipe_not_found'}); continue; }
        if (found) resolvedRecipeNames.set(found.id, found.name);
      } else if (tc.name in RECIPE_WRITES) {
        const resolution = await resolveRecipeWrite(tc.name, tc.arguments, transcript, recipeNames(executed), loadLibrary);
        for (const [id, name] of resolution.names) resolvedRecipeNames.set(id, name);
        if (resolution.ambiguous) { ambiguousRecipes ??= resolution.ambiguous; outcomes.set(tc.id,{status:'not_executed',reason:'ambiguous_recipe'}); continue; }
        if (resolution.notFound) { recipeNotFound = true; outcomes.set(tc.id,{status:'not_executed',reason:'recipe_not_found'}); continue; }
        if (resolution.arguments !== tc.arguments) { tc = { ...tc, arguments: resolution.arguments }; toolCalls[i] = tc; }
      }
      const stepSeq = i;

      let parsedArgs: unknown;
      try {
        parsedArgs = this.parseToolArgs(tc);
      } catch (err) {
        if (err instanceof ToolArgsValidationError) {
          outcomes.set(tc.id,{status:'invalid_arguments'});
          if (repaired) { toolIssue=true; break; }
          repaired = true;
          // Round 2 escalation : retry on fallback model with the same
          // user message + a hint about the invalid args (§18 Q4).
          const retryMessages: AICompletionRequest['messages'] = [
            // PRP-223 PR4 — keep the enriched system prompt on retry so
            // the fallback model sees the same memory context.
            { role: 'system', content: systemContent },
            ...sessionTurns,
            { role: 'user', content: transcript },
            {
              role: 'assistant',
              content:
                `Previous response had invalid args for tool "${err.toolName}": ` +
                err.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') +
                '. Please reformat the call carefully.',
            },
          ];
          let ai2: AICompletionResponse;
          // Reformatting JSON needs no culinary model; an advice turn keeps its own, whose response it continues.
          try { ai2 = await this.callLLMSafe(invocation, turnRole, retryMessages, tools.filter(t=>t.function.name===tc.name), providerGuard, 'argument_repair'); }
          catch { toolIssue=true; break; }
          if (this.memoryService && !sameMemoryPolicy(lastProviderPolicy, await this.memoryService.readPolicySafe(input.userId))) {
            activeResponse = { ...ai2, content: 'Tes réglages ont changé pendant cet échange. Relance ta demande.', tool_calls: [] };
            break;
          }
          activeResponse = ai2;
          // Restart the loop with the retried tool_calls (only the failed
          // step; previously executed steps stay).
          const retriedCalls = (ai2.tool_calls ?? []).filter(call=>call.name===tc.name).slice(0,1);
          if (retriedCalls.length === 0) {
            toolIssue=true;
            // Retry produced no tool calls — surface the error and bail.
            break;
          }
          // Re-enter the loop from this index with the retry's calls.
          // Simpler model: replace the rest of toolCalls with retry's.
          toolCalls.splice(i, toolCalls.length - i, ...retriedCalls);
          i--; // re-process at this index
          continue;
        }
        throw err;
      }

      // The time the person gave bounds the library lookup, whatever the model passed (contrainte.02).
      if (pantryLibraryLookup && mealTimeLimit && parsedArgs && typeof parsedArgs === 'object') {
        parsedArgs = withTimeLimit(parsedArgs as Record<string, unknown>, mealTimeLimit);
      }

      // « On sera six »: the meal goes on the menu for them when the model left the count out (portions.01).
      if (tc.name === 'add_recipe_to_meal_plan' && servingsAsked && parsedArgs && typeof parsedArgs === 'object'
        && (parsedArgs as Record<string, unknown>).servings === undefined) {
        parsedArgs = { ...(parsedArgs as Record<string, unknown>), servings: servingsAsked };
      }

      if (MENU_WRITE_TOOLS.has(tc.name) && !menuAsked && tc.id !== CHOICE_CALL_ID) {
        const args = parsedArgs as Record<string, unknown>;
        const planned = tc.name === 'move_meal_plan_entry' ? upcoming?.find(meal => meal.entry_id === args.entry_id) : undefined;
        const name = tc.name === 'move_meal_plan_entry' ? planned?.recipe_name ?? 'Ce repas'
          : resolvedRecipeNames.get(String(args.recipe_id)) ?? recipeNames(executed).get(String(args.recipe_id)) ?? 'cette recette';
        menuOffer ??= menuProposal(tc.name, args, name, today, planned);
        outcomes.set(tc.id, { status: 'not_executed', reason: 'menu_not_requested' });
        continue;
      }
      const spec = this.toolRegistry.get(tc.name);
      const risk = classifyRisk(spec, parsedArgs, ctx);

      const writeKey = tc.name + ':' + hashArgs(parsedArgs);
      if (risk.tier !== 'read' && attemptedWrites.has(writeKey)) {
        outcomes.set(tc.id,{status:'already_attempted',action_id:attemptedWrites.get(writeKey)});
        continue;
      }

      // INSERT planned row
      let planned: ActionLogRow;
      try {
        planned = await this.writer.insertPlanned({
          userId: input.userId,
          clientRequestId: input.clientRequestId,
          sessionId,
          stepSeq,
          audioSha256: input.audioSha256 ?? null,
          tool: tc.name,
          toolArgs: ['remember_preference','update_response_style','read_user_memories','search_conversation_history'].includes(tc.name)
            ? { memory_command: true } : parsedArgs as Record<string, unknown>,
          riskTier: risk.tier,
          reversible: spec.reversible,
          llmModel: activeResponse.model || null,
        });
      } catch (err) {

        console.error(
          `[assistant.insertPlanned] failed for tool=${tc.name}:`,
          err instanceof Error ? err.name : 'ActionLogError'
        );
        outcomes.set(tc.id,{status:'not_executed',reason:'action_log_unavailable'});
        toolIssue=true;
        continue;
      }

      if (risk.tier !== 'read') attemptedWrites.set(writeKey,planned.id);
      if (planned.replayed) {
        const privateCommand = ['remember_preference','update_response_style','read_user_memories','search_conversation_history'].includes(tc.name);
        if (planned.tool !== tc.name || (!privateCommand && hashArgs(planned.tool_args) !== hashArgs(parsedArgs))) {
          outcomes.set(tc.id,{status:'not_executed',reason:'request_identity_conflict'});
          toolIssue=true;
          continue;
        }
        if (planned.status === 'executed') {
          // A receipt saved before the source check has no usable web links.
          const sources = tc.name === 'search_web_recipes' ? checkedWebRecipeSources(planned.result) : null;
          const result = sources ? { status: sources.length ? 'found' : 'empty', sources } : planned.result;
          outcomes.set(tc.id,{status:'executed',action_id:planned.id,result,replayed:true});
          executed.push({action_id:planned.id,step_seq:stepSeq,tool:planned.tool,args:parsedArgs as Record<string,unknown>,
            result,reversible:Boolean(planned.reversible_action),undo_expires_at:planned.undo_expires_at,risk_tier:planned.risk_tier});
        } else if (planned.status === 'planned' && ['medium','high'].includes(planned.risk_tier)) {
          outcomes.set(tc.id,{status:'awaiting_confirmation',action_id:planned.id});
          const details = await this.previewPending(planned.tool,parsedArgs,ctx);
          pending.push({action_id:planned.id,step_seq:stepSeq,tool:planned.tool,args:parsedArgs as Record<string,unknown>,
            ...(details ? {details} : {}),risk_tier:planned.risk_tier,reason:risk.reason ?? defaultReasonForTier(planned.risk_tier,planned.tool)});
        } else if (planned.risk_tier !== 'read') {
          outcomes.set(tc.id,{status:'verification_required',action_id:planned.id});
          unverified.push({action_id:planned.id,tool:planned.tool});
        } else {
          outcomes.set(tc.id,{status:'not_executed',reason:'previous_read_incomplete'});
          toolIssue=true;
        }
        continue;
      }
      if (risk.tier === 'read' || risk.tier === 'low') {
        // Execute immediately
        try {
          const handler = this.handlerRegistry.get(tc.name);

          console.log(`[assistant.handler] executing ${tc.name}`);
          const exec = await handler.execute(
            { ...ctx, commandId: planned.id, sessionId, conversationId, requestText: transcript,modelInvocation:invocation },
            parsedArgs,
          );
          // « Où j'ai l'intégralité des ingrédients »: a recipe that needs a purchase is neither offered nor shown (2026-12-10).
          // The recipes the request names come first and reach the model (bench 2026-12-11, plat.05).
          const named = tc.name === 'suggest_recipes_for_context' ? markRequestedDishes(exec.result, transcript) : exec.result;
          const execResult = pantryLibraryLookup && allInStock ? onlyCookable(named) : named;
          if(exec.extraCostUsd!==undefined) invocation.addToolCost(planned.id,tc.name,exec.extraCostUsd);
          await this.writer.markExecuted(planned.id, {
            result: ['read_user_memories','search_conversation_history'].includes(tc.name)
              ? { status: 'read', count: Array.isArray((exec.result as Record<string, unknown>)?.memories) ? ((exec.result as Record<string, unknown>).memories as unknown[]).length : 0 }
              : execResult as Record<string, unknown>,
            reversibleAction: spec.reversible
              ? exec.reversibleAction ?? null
              : undefined,
            undoExpiresAt:
              spec.reversible && exec.reversibleAction
                ? new Date(Date.now() + this.undoWindowMs)
                : null,
            costUsd: exec.extraCostUsd,
          });
          outcomes.set(tc.id,{status:'executed',action_id:planned.id,result:execResult});
          executed.push({
            action_id: planned.id,
            step_seq: stepSeq,
            tool: tc.name,
            args: parsedArgs as Record<string, unknown>,
            result: execResult,
            reversible: Boolean(exec.reversibleAction),
            undo_expires_at:
              exec.reversibleAction
                ? new Date(Date.now() + this.undoWindowMs).toISOString()
                : null,
            risk_tier: risk.tier,
          });
          // PRP-239 PR4 §10.2 — stream the tool result as it lands so
          // the UI can render intermediate progress (recipe cards,
          // inventory rows) before the LLM finishes the synthesis.
          onProgress?.({ type: 'tool_result', tool: tc.name, payload: execResult });
        } catch (err) {
          if (err instanceof ToolHandlerNotFoundError) {
            await this.writer.markFailed(planned.id,'NO_TOOL_HANDLER','Handler indisponible.').catch(()=>undefined);
            outcomes.set(tc.id,{status:'not_executed',reason:'handler_unavailable'});
            if (!pantryLibraryLookup) toolIssue=true;
            continue;
          }

          console.error(
            `[assistant.handler] ${tc.name} failed:`,
            err instanceof Error ? err.name : 'ToolExecutionError'
          );
          await this.writer.markFailed(planned.id,'EXECUTION_FAILED','Résultat à vérifier.').catch(()=>undefined);
          outcomes.set(tc.id,{status:risk.tier==='read' ? 'failed' : 'verification_required',action_id:planned.id});
          if (risk.tier !== 'read') unverified.push({action_id:planned.id,tool:tc.name});
          else if (!pantryLibraryLookup) toolIssue=true;
          // Other distinct commands may complete; this command is never replayed blindly.
        }
      } else {
        // medium / high : keep planned, return for confirmation
        outcomes.set(tc.id,{status:'awaiting_confirmation',action_id:planned.id});
        const details = await this.previewPending(tc.name,parsedArgs,ctx);
        pending.push({
          action_id: planned.id,
          step_seq: stepSeq,
          tool: tc.name,
          args: parsedArgs as Record<string, unknown>,
          ...(details ? { details } : {}),
          risk_tier: risk.tier,
          reason: risk.reason ?? defaultReasonForTier(risk.tier, tc.name),
        });
      }
      // Empty discovery still has a useful answer: read the stock through the
      // normal scoped/logged executor, without spending a model call to request it.
      // Never extend a cook/plan/delete command or a restricted tool surface.
      if (i===toolCalls.length-1 && !chosen && !RECIPE_ACTION.test(transcript) && !answersRecipeQuestion(sessionTurns,recentMessagesText) && !toolIssue && !pending.length && !unverified.length &&
          executed.length>0 && executed.every(action=>action.risk_tier==='read') && executed.some(action=>emptyRecipeDiscovery(action.tool,action.result)) &&
          !toolCalls.some(call=>call.name==='read_inventory') && toolCalls.length<this.maxToolCalls &&
          tools.some(tool=>tool.function.name==='read_inventory') && this.handlerRegistry.has('read_inventory')) {
        toolCalls.push({ id:'recipe-fallback-stock',name:'read_inventory',arguments:'{}' });
        continue;
      }
      // A calorie question about a found recipe needs its quantities: read it through the same
      // scoped, logged executor rather than let the reply ask for the recipe (angles morts 2026-12-08).
      const calorieRecipe=i===toolCalls.length-1 && !chosen && !toolIssue && !pending.length && !unverified.length &&
        executed.length>0 && executed.every(action=>action.risk_tier==='read') && toolCalls.length<this.maxToolCalls &&
        !toolCalls.some(call=>call.name==='read_recipe') && tools.some(tool=>tool.function.name==='read_recipe') && this.handlerRegistry.has('read_recipe')
        ? calorieRecipeToRead(transcript,executed) : null;
      if (calorieRecipe) {
        toolCalls.push({ id:'calorie-recipe-read',name:'read_recipe',arguments:JSON.stringify(calorieRecipe) });
        continue;
      }
      // The library recipes a meal request found are read too, so the reply gives their quantities and steps
      // instead of sending the person to the card (bench 2026-12-11, owner's go).
      const libraryReads=i===toolCalls.length-1 && !chosen && !weekPlan && !toolIssue && !pending.length && !unverified.length &&
        !RECIPE_ACTION.test(transcript) && !libraryReadIds.size && !toolCalls.some(call=>call.name==='read_recipe') &&
        executed.length>0 && executed.every(action=>action.risk_tier==='read') && (!input.allowedTools || input.allowedTools.includes('read_recipe')) && this.handlerRegistry.has('read_recipe') &&
        // Private portions stay on the cards, whose reply replaces the model's: that path is left as it was.
        !executed.some(action=>recommendationUsesCardPortions(action.result,allowedProfileVersion))
        ? libraryRecipesToRead(executed,recipe=>modelServings(recipe,allowedProfileVersion),transcript).slice(0, Math.max(0, this.maxToolCalls - toolCalls.length)) : [];
      if (libraryReads.length) {
        libraryReads.forEach((recipe, index) => {
          libraryReadIds.add(`${LIBRARY_READ_ID}${index}`);
          toolCalls.push({ id:`${LIBRARY_READ_ID}${index}`,name:'read_recipe',arguments:JSON.stringify(recipe) });
        });
        continue;
      }
      // Permit one bounded follow-up after reads, so read → write ("ajoute…"
      // after read_inventory) and inventory → recommendation finish in one
      // turn. Chat Completions gets the receipts as text and skips the hop
      // after a recipe tool, whose synthesis already runs.
      // Once a write was attempted, only the later text synthesis can run.
      const chatTransport=this.modelConfig.roles.dialogue.transport!=='responses';
      // « J'ai cuisiné les carbonara » needs the recipe id read here to call cook_recipe; so does
      // « le Lamb Biryani » answering our « Laquelle as-tu cuisinée ? » (live repro 2026-11-08).
      if (i===toolCalls.length-1 && !stockMealMode && !weekPlan && (!pantryRecipes || tools.some(tool => tool.function.name === 'suggest_recipes_for_context')) &&
          !followupUsed && (!chatTransport || !executed.some(action=>isRecipeTool(action.tool)) || executed.some(action=>action.tool==='read_inventory') || RECIPE_ACTION.test(transcript)
          || answersRecipeQuestion(sessionTurns, recentMessagesText)) &&
          executed.length>0 && executed.every(action=>action.risk_tier==='read') && !pending.length && !unverified.length && !toolIssue &&
          toolCalls.length<this.maxToolCalls && invocation.calls.length<this.modelConfig.limits.maxCalls-1) {
        followupUsed=true;
        const policy=this.memoryService ? await this.memoryService.readPolicySafe(input.userId) : null;
        const continuation=pantryRecipes ? [] : continuationFor(activeResponse,turnRole,policy);
        const receipts=toolCalls.filter(call=>outcomes.has(call.id)).map(call=>'• '+call.name+' → '+serializeToolReceipt(call.name,modelOutcome(call,policy)));
        const messages:AICompletionRequest['messages']=[
          {role:'system',content:pantryRecipes ? `${systemContent}\n\n${chefSystemPrompt(false, mealTimeLimit, true)}` : systemContent},...aiMessages.slice(1),
          // Include the synthetic stock read as text too: it has no provider call_id.
          {role:'assistant',content:`J'ai déjà exécuté ces outils :\n${receipts.join('\n')}`},
          {role:'user',content:pantryRecipes
            ? 'Le stock de ce tour est fourni. Consulte la bibliothèque avec suggest_recipes_for_context pour la cuisine, les ingrédients et les contraintes de ce repas établis dans le fil. Une seule recherche suffit.'
            : 'Les résultats des outils sont fournis. Appelle les outils distincts encore nécessaires pour terminer toutes les parties de cette demande (recettes, liens Web, bienfaits et plantes inclus), sinon réponds en utilisant ces reçus. Ne répète aucune action.'},
        ];
        // The hop exists to act on what was read: offer writes, clarification
        // and the recipe engine (inventory → recommendation), never a tool that
        // already ran nor another plain read, which would spend the hop the
        // requested write needs (prod log 2026-11-04: a second read_inventory
        // at 18:45, read_shopping_list at 19:50).
        // A dish the library already answers needs read_recipe, not a Web search: an empty one brought
        // back generic ideas and « pas de recette externe » (angles morts 2026-12-08, auto.01).
        const libraryAnswered=executed.some(action=>action.tool==='suggest_recipes_for_context' && libraryMatchNames(action.result).length>0);
        const followupTools=tools.filter(tool=>{
          const name=tool.function.name;
          if(executed.some(action=>action.tool===name)) return false;
          if(name==='search_web_recipes' && libraryAnswered && !asksBeyondLibrary(transcript)) return false;
          return this.toolRegistry.get(name).defaultRiskTier!=='read' || isRecipeTool(name) || name==='read_food_guidance';
        });
        try {
          const next=await this.callLLMSafe(invocation,turnRole,messages,followupTools,providerGuard,'tool_followup',continuation,pantryRecipes);
          if(this.memoryService&&!sameMemoryPolicy(lastProviderPolicy,await this.memoryService.readPolicySafe(input.userId))) {toolIssue=true;break;}
          replayPrefix=continuation;
          activeResponse=next;
          const nextCalls=keepUnambiguousRecipeWrites(next.tool_calls ?? [],recipeNames(executed),transcript);
          ambiguousRecipes=nextCalls.ambiguous ?? ambiguousRecipes;
          toolCalls.push(...nextCalls.kept.slice(0,this.maxToolCalls-toolCalls.length));
        } catch { if (!pantryRecipes) toolIssue=true; }
      }
    }

    // « Pour jeudi soir, j'ai envie de ramen »: the library dish asked for is offered for the slot named, as a button
    // (bench 2026-12-11, plat.05). A menu proposal of the model, an order or a write of this turn keeps its own path.
    const slotOffer = !menuOffer && !chosen && !weekPlan && !menuAsked && !toolIssue && !pending.length && !unverified.length &&
      !RECIPE_ACTION.test(transcript) && executed.every(action => action.risk_tier === 'read' || asksForMenu(action))
      ? this.slotOfferFor({ transcript, executed, upcoming, today, now: this.now(), servings: servingsAsked }, scopedTools) : null;
    menuOffer ??= slotOffer?.proposal ?? null;

    // 4. Sign confirmation_token if pending
    let confirmationToken: string | null = null;
    if (pending.length > 0) {
      confirmationToken = this.signer.sign({
        userId: input.userId,
        sessionId,
        actionLogIds: pending.map((p) => p.action_id),
        expiresAt: Date.now() + this.confirmationTtlMs,
      });
    }

    // PRP-239 PR4 §10.3 — recipe-tool detection drives BOTH the round-2
    // chef escalation (gpt-4o + policy prompt) AND the post-check
    // redaction (detectOnly). Hoisting it here so the post-check can
    // run on the final message regardless of whether round-2 fired —
    // QA suite (recipe.002) revealed that a round-1-with-content path
    // could leak "porc" from a recipe description without ever entering
    // the chef branch.
    const weekPlanned = !!weekPlan && executed.some(a=>a.tool==='propose_week_plan');
    const chefMode = executed.some((a) => isRecipeTool(a.tool)) || (mealStock && executed.some(a=>a.tool==='read_inventory')) || weekPlanned;

    // PRP-224 follow-up — LLM Round 2 synthesis. The Round 1 call often
    // returns only tool_calls and an empty `content`. Without a second
    // round the user just sees "1 action exécutée." which is useless.
    // We feed the executed tool results back to the LLM (as text-encoded
    // assistant + user messages so we don't have to extend the OpenAI
    // client to support the `tool` role) and ask for the final answer
    // in the user's language. `tool_choice='none'` prevents another
    // tool-call hop.
    if (
      !chosen &&
      // A proposed menu change alone still gets a written reply, not only the fallback line.
      (executed.length > 0 || !!menuOffer) &&
      pending.length === 0 &&
      (!activeResponse.content || activeResponse.content.trim().length === 0 ||
        (pantryRecipes && (activeResponse.tool_calls?.length ?? 0) > 0) ||
        executed.some(action=>action.tool==='search_web_recipes' || emptyRecipeDiscovery(action.tool,action.result) || recommendationModelContext(action.result,allowedProfileVersion)!==null))
    ) {
      try {
        const currentPolicy = this.memoryService ? await this.memoryService.readPolicySafe(input.userId) : null;
        const summaryParts = executed.map(a => {
          const result = this.memoryService ? memoryModelToolResult(a.tool, a.result,
            stillAdmitted(currentPolicy) ? currentPolicy : null)
            : recommendationModelContext(a.result, allowedProfileVersion) ?? a.result;
          // Tool arguments can contain private preferences. Results are enough.
          return '• ' + a.tool + ' → ' + serializeToolReceipt(a.tool,result);
        });

        // PRP-239 PR4 §10.3 — escalate to the quality model when a
        // recipe-centric tool ran. The chef synthesis benefits from
        // gpt-4o's richer reasoning + the explicit policy + structure
        // injected in `chefSystemPrompt`. For non-recipe turns (e.g.
        // shopping list ack, confirmation) we keep gpt-4o-mini.
        // `chefMode` is computed at the outer scope above so the
        // post-check after round-2 can use the same signal.
        // Preserve the old chef baseline for a fair comparison. Candidates only
        // escalate explicitly for a complex menu; ordinary recipes stay economical.
        const synthesisRole: AssistantRole = weekPlanned ? 'planning' : advice ? 'advice' : chefMode && (this.modelConfig.preset === 'baseline' || /batch|menu|plusieurs repas|adapter.*plusieurs/iu.test(transcript)) ? 'culinary' : 'dialogue';
        // The stock read was chosen by the server, not returned by a provider call.
        const continuation = stockMealMode || weekPlan ? [] : continuationFor(activeResponse,synthesisRole,currentPolicy);
        const currentSystem=executed.some(action=>recommendationProfileChanged(action.result,profileSnapshotVersion)) ? basePrompt : systemContent;
        const synthesisSystem = weekPlanned ? `${currentSystem}\n\n${WEEK_PLAN_PROMPT}` : chefMode
          ? `${currentSystem}\n\n${chefSystemPrompt(stockMealMode, mealTimeLimit, pantryRecipes)}`
          : currentSystem;
        const synthesisInstruction = weekPlanned ? WEEK_PLAN_INSTRUCTION : chefMode
          ? CHEF_ROUND2_INSTRUCTION
          : `Maintenant rédige ta réponse finale dans la langue de ma question, à la longueur que la question demande. Appuie-toi sur les résultats ci-dessus, ne ré-invoque pas d'outil. ${VOICE_REMINDER}`;

        const synthesisMessages: AICompletionRequest['messages'] = [
          { role: 'system', content: synthesisSystem },
          // Without the earlier turns « Et sans crème ? » is answered as a new question.
          ...sessionTurns,
          { role: 'user', content: transcript },
          {
            role: 'assistant',
            content:
              `J'ai déjà exécuté ces outils pour répondre :\n${summaryParts.join('\n')}`,
          },
          { role: 'user', content: menuOffer ? `${synthesisInstruction}\n\n${menuOffer.note}` : synthesisInstruction },
        ];

        // PRP-239 PR-C — stream the chef synthesis token-by-token when
        // the caller subscribed to onProgress AND the configured AI
        // client supports completeStream. Falls back to the
        // non-streaming path transparently otherwise (legacy tests,
        // mock clients, /text and /voice routes that don't pass
        // onProgress).
        let synthesis: AICompletionResponse;
        const wantStream = chefMode && Boolean(onProgress) && Boolean(this.ai.completeStream);
        if (wantStream) {
          try {
            synthesis = await this.callLLMStreamSafe(
              invocation, synthesisRole,
              synthesisMessages,
              (delta) => onProgress?.({ type: 'delta', text: delta }),
              providerGuard, continuation,
            );
          } catch (err) {
            // Graceful degradation — if streaming throws (e.g. the
            // injected AICompletionClient doesn't implement
            // completeStream), retry once on the non-streaming path so
            // we never lose the synthesis to a transient stream error.

            console.warn('[assistant.chef.stream] falling back to non-stream.');
            synthesis = await this.callLLMSafe(invocation, synthesisRole, synthesisMessages, [], providerGuard, 'synthesis_fallback', continuation);
          }
        } else {
          synthesis = await this.callLLMSafe(invocation, synthesisRole, synthesisMessages, [], providerGuard, 'synthesis', continuation);
        }
        if (synthesis.content && synthesis.content.trim()) {
          activeResponse = synthesis;
          answerContext = synthesisMessages.slice(0, -1);
          answerRole = synthesisRole;
        }

        // Post-check moved out of the round-2 branch (see below) so it
        // fires even when round-2 was skipped because round-1 already
        // returned content.
      } catch (err) {

        console.error('[assistant.synthesis] round 2 failed, falling back.');
      }
    }

    // PRP-239 PR4 §10.4 — deterministic post-check on chef-mode output.
    // detectOnly runs ONLY when a recipe tool fired (`chefMode`), so
    // pedagogical answers like "explique le mirin" on non-recipe turns
    // are not redacted. Hoisted out of the round-2 branch so it ALSO
    // fires when round-1 already produced content (QA suite caught a
    // `Kimchi Jjigae … et du porc.` leak coming straight from a recipe
    // description echoed by the LLM without the chef synthesis).
    if (!pending.length && !toolIssue && executed.every(action => ['read_inventory', 'suggest_recipes_for_context'].includes(action.tool)) &&
        executed.some(action => recommendationUsesCardPortions(action.result, allowedProfileVersion))) {
      // The private portion figures are already computed for the cards.
      // Render facts from those cards after the provider call.
      const cardReply = replyFromRecipeCards(executed, activeResponse.content);
      if (cardReply) activeResponse = { ...activeResponse, content: cardReply };
    }
    // A dish the library answers gets that recipe, not a list of ideas (angles morts 2026-12-08, auto.01).
    // Requests about an ingredient to use keep their ideas, as the prompt asks.
    const ingredientAsk = executed.some(action => action.tool === 'find_recipes_using_ingredient' || typeof action.args?.ingredient === 'string');
    if (!mealStock && !weekPlan && !ingredientAsk && activeResponse.content && !asksBeyondLibrary(transcript)) {
      const matched = executed.filter(action => action.tool === 'suggest_recipes_for_context').flatMap(action => libraryMatchNames(action.result));
      if (matched.length) activeResponse = { ...activeResponse, content: withoutOffLibraryIdeas(activeResponse.content, matched) };
    }
    const webSearches = executed.filter(action => action.tool === 'search_web_recipes');
    const webSources = webSearches.flatMap(action => checkedWebRecipeSources(action.result))
      .filter((source, index, sources) => sources.findIndex(candidate => candidate.url === source.url) === index);
    const unsafeLink = webSearches.length > 0 && !executed.some(action => action.tool === 'read_food_guidance') &&
      [...(activeResponse.content ?? '').matchAll(/https?:\/\/[^\s<>)]+/gi)].some(([url]) => !webSources.some(source => source.url === url));
    const guard = chefMode ? postcheckChefOutput(activeResponse.content, transcript) : null;
    if (guard || unsafeLink || (webSearches.length && !activeResponse.content?.trim())) {
      const source = webSources[0];
      const minutes = source?.duration_minutes;
      const content = source
        ? `Je te propose **${source.title}**.${Number.isFinite(minutes) && minutes > 0 ? ` La fiche indique ${minutes} min au total.` : ''} Ouvre la recette pour les quantités et la préparation.`
        : webSearches.length ? 'Je n’ai trouvé aucune fiche Web vérifiable pour ce plat.' : guard?.redacted ?? '';
      activeResponse = { ...activeResponse, content };
      if (guard) {
        console.warn(
          '[assistant.chef.policy_postcheck_blocked]',
          guard.violations.map((v) => v.ruleId),
        );
        // Surface the redaction event for streaming clients.
        onProgress?.({
          type: 'policy_warning',
          violations: guard.violations,
          action: 'redacted',
        });
      }
    }

    // The server's offer stays only under a reply that names its dish; an empty reply gets the offer's own line, which does.
    if (slotOffer && activeResponse.content?.trim() && !namesDish(activeResponse.content, slotOffer.dish)) menuOffer = null;

    // 5. Build user-facing message
    let message =
      activeResponse.content && activeResponse.content.trim().length > 0
        ? activeResponse.content.trim()
        : menuAddedMessage(executed, pending, today, resolvedRecipeNames) ?? synthesizeMessage(executed, pending);
    const uncited=webSources.filter(s=>!message.includes(s.url));
    if(uncited.length) message+='\n\nSources :\n'+uncited.map(s=>`- [${(s.title ?? 'Recette source').replace(/[[\]\n]/g,' ')}](${s.url})`).join('\n');

    for (const action of executed) {
      const result = MemoryWriteResultSchema.safeParse(action.result);
      if (result.success && !memoryResults.some(r => r.command_id === result.data.command_id)) memoryResults.push(result.data);
    }
    // Only a memory request gets the memory notice as its whole reply. A cooking question the extractor also read
    // (« quel poids de pâtes », « j'ai un air fryer… ») keeps its answer, with the notice after it (blind spots, 2026-12-08).
    const memoryAsked = executed.some(a => MEMORY_TOOLS.has(a.tool)) || EXPLICIT_MEMORY.test(memoryText(transcript));
    const memoryOnly = memoryAsked && memoryResults.length > 0 && executed.every(a => MEMORY_TOOLS.has(a.tool)) && pending.length === 0;
    // Otherwise the reply stays as written: the app shows memory_results in their own box under it, with the link to
    // confirm (AssistantMemoryNotice). Copied into the reply, « Proposition enregistrée » read as an invented action
    // under a cooking answer (blind spots 2026-12-08, memoire.02).
    if (memoryOnly) message = memoryResults.map(memoryResultNotice).filter(Boolean).filter((v,i,a) => a.indexOf(v) === i).join(' ');
    if (pending.length) message = synthesizeMessage(executed, withLabels(pending, executed, resolvedRecipeNames));
    // iPhone 2026-11-07: « j'ai cuisiné byriani » prepared cook_recipe on all 5 biryani.
    const knownRecipes = new Map([...recipeNames(executed), ...resolvedRecipeNames]);
    if (ambiguousRecipes && !pending.length) message = ambiguityQuestion(ambiguousRecipes, knownRecipes);
    else if (recipeNotFound && !pending.length && !executed.some(action => action.risk_tier !== 'read'))
      message = 'Je n’ai pas retrouvé cette recette dans ta bibliothèque : je n’ai rien changé. Redis son nom tel qu’il apparaît dans Recettes.';
    const choices = ambiguousRecipes && !pending.length ? recipeChoices(ambiguousRecipes, knownRecipes, transcript)
      : menuOffer && !pending.length ? [menuOffer.choice] : clarificationChoices(executed);
    if (toolIssue) {
      const statuses = [...outcomes.values()].map(outcome => (outcome as { status?: string; reason?: string } | null));
      const outOfScope = statuses.some(outcome => outcome?.status === 'forbidden_scope');
      const unavailable = statuses.some(outcome => outcome?.status === 'unknown_tool' || outcome?.reason === 'handler_unavailable');
      const changed = executed.some(action => action.risk_tier !== 'read') || pending.length > 0;
      message = (outOfScope ? 'Une action n’est pas disponible sur cette page'
        : unavailable ? 'Cette action n’est pas encore disponible' : 'Une action n’a pas pu être préparée')
        // Worded so the change-claim guard below does not read « a été modifié ».
        + (changed ? '. ' + synthesizeMessage(executed, pending)
          : unavailable ? ' : je n’ai rien changé.' : ' : je n’ai rien changé. Précise le produit et redis-le-moi.');
      if (weekPlan && !weekPlanned)
        message = 'Je n’ai pas pu préparer ta semaine : la lecture du stock ou de tes recettes a échoué. Réessaie dans un instant.';
      else if (mealStock && !executed.some(action=>action.tool==='read_inventory'))
        message = 'Je n’ai pas pu lire ton stock pour ce repas. Réessaie dans un instant pour que je te propose des idées avec tes ingrédients.';
    }
    // PRP V11-07 E1b: the library meals the chef kept in their slot can go on the menu, after confirmation.
    // The server prepares the action from its own proposal: the model transmits nothing.
    if (weekPlanned && !toolIssue && !pending.length && !unverified.length) {
      const prepared = await this.prepareWeekPlanApply(executed, message, input, sessionId, toolCalls.length, activeResponse.model, ctx);
      if (prepared.pending.length) {
        pending.push(...prepared.pending);
        message = `${message}\n\n${prepared.notice}`;
        confirmationToken = this.signer.sign({ userId: input.userId, sessionId, actionLogIds: pending.map(p => p.action_id), expiresAt: prepared.expiresAt });
      }
    }
    if (unverified.length) message = 'Une action n’a pas pu être confirmée. Vérifie son résultat avant de la répéter. ' + synthesizeMessage(executed,pending);
    // A proposed menu change is a button, never a claim (angles morts 2026-12-08).
    if (menuOffer && !pending.length && (!activeResponse.content?.trim() || MENU_CHANGE_CLAIM.test(message))) message = menuOffer.fallback;
    // A model can announce a change no write tool made ("J'ai ajouté…" after
    // a read only). Only an executed, pending or unverified write backs it.
    const menuClaim = menuAsked && !menuOffer && MENU_STATE_CLAIM.test(message);
    if (!executed.some(a => a.risk_tier !== 'read') && !pending.length && !unverified.length && (CHANGE_CLAIM.test(message) || menuClaim)) {
      // Only the announcing sentences go when a real answer is left (multi.01); else the whole reply, as before.
      const kept = readOnly ? null : withoutChangeClaims(message, menuClaim ? [CHANGE_CLAIM, MENU_STATE_CLAIM] : [CHANGE_CLAIM]);
      console.warn(`[assistant.claim_without_write] ${kept ? 'claim removed' : 'replaced'}`);
      message = kept ? `${kept}\n\n${NO_CHANGE_NOTE}` : readOnly ? READ_ONLY_MESSAGE : NO_CHANGE_MESSAGE;
    }
    if (groceryReviewPending && (toolCalls.some(call => call.name === 'add_inventory_items') || message === NO_CHANGE_MESSAGE))
      message = 'Pour ajouter ces produits avec leurs photos, touche « Ajouter au stock » sur la carte des photos, puis valide la liste. Ils ne sont pas encore ajoutés.';
    // A menu add that took a slot's meal names it, and how to get it back (audit 2026-11-07).
    for (const action of executed) {
      const replaced = action.tool === 'add_recipe_to_meal_plan' ? (action.result as { replaced_recipe_name?: unknown } | null)?.replaced_recipe_name : undefined;
      if (typeof replaced === 'string' && replaced && !message.includes(replaced))
        message = `${message} Ça remplace « ${replaced} » dans ton menu : touche « Annuler » pour le remettre.`.trim();
    }
    // A reply that only owns a mistake is rewritten into the corrected answer (owner decision, 2026-12-10).
    if (!memoryOnly && !weekPlanned && !pending.length && !executed.some(action => action.risk_tier !== 'read'))
      message = await this.withoutApologies(message, answerContext, invocation, answerRole, providerGuard);
    // A meal for today built on dry chickpeas or beans is rewritten under the rule on the announced time (owner, 2026-12-11).
    // The newest request naming a day decides; a meal from the stock without one is for today.
    const mealRequests = [transcript, ...earlierUserMessages.slice(-3).reverse()];
    if (!memoryOnly && !weekPlanned && !pending.length && !executed.some(action => action.risk_tier !== 'read') &&
        asksForToday(mealRequests, mealStock)) {
      const asked = asksForPulses(mealRequests);
      // « Avec ce que j'ai » and only dry ones in the stock read: the validated note asks for a dish the stock allows.
      const onlyDry = asked && mealRequests.some(asksAllInStock) && readyPulsesInStock(executed) === false;
      message = await this.withoutDryPulses(message, asked, onlyDry, answerContext, invocation, answerRole, providerGuard);
    }
    // A week plan is rewritten by its own role, whose output limit fits it.
    if (!memoryOnly && !weekPlanned && executed.length) message = await this.withoutStockClaims(message, executed, invocation, providerGuard);
    // A reply that only says again what the last one said is rewritten; a confirmed change, a recipe given
    // again (« pour six ? ») or a repeat the person asked for keeps it (owner decision, 2026-12-09).
    if (!memoryOnly && !weekPlanned && !pending.length && !executed.some(action => action.risk_tier !== 'read') &&
      !repetitionAsked(transcript) && !doubtAsked(transcript) && !looksLikeRecipe(message))
      message = await this.withoutRepeats(message, previousReplyText(sessionTurns, recentMessagesText), transcript, invocation, turnRole, providerGuard);
    if (strictExclusions.length && !memoryOnly) message = await this.withoutExclusions(message, strictExclusions, invocation, weekPlanned ? 'planning' : turnRole, providerGuard, transcript);
    let currentAfterProvider = this.memoryService ? await this.memoryService.readPolicySafe(input.userId) : null;
    let canRecordResponse = !this.memoryService || sameMemoryPolicy(lastProviderPolicy, currentAfterProvider);
    if (!canRecordResponse && !memoryOnly) message = 'Tes réglages ou tes souvenirs ont changé pendant cet échange. Relance ta demande pour utiliser tes choix actuels.';

    let summaryResult: SummaryResult = { status: 'disabled', costUsd: 0 };
    if (this.memoryService && conversationId && canRecordResponse && lastProviderPolicy?.saveHistory) {
      summaryResult = await new ConversationSummaryService(this.memoryService, this.ai, invocation)
        .maintain(input.userId, conversationId, lastProviderPolicy);
    }
    // Summary generation is another awaited provider turn. A revocation during
    // it must also suppress the previous context before persistence or streaming.
    if(this.memoryService) {
      currentAfterProvider=await this.memoryService.readPolicySafe(input.userId);
      canRecordResponse=sameMemoryPolicy(lastProviderPolicy,currentAfterProvider);
      if(!canRecordResponse&&!memoryOnly) message='Tes réglages ou tes souvenirs ont changé pendant cet échange. Relance ta demande pour utiliser tes choix actuels.';
    }
    if(onProgress&&message) onProgress({type:'delta',text:message});

    // PRP-223 PR3 — record the assistant turn. Aggregate the action_log
    // ids on the assistant message so the chat history can link back to
    // the audit log. Pending actions are also referenced because they
    // produced log rows in `planned` status.
    //
    // Sprint 2 (recipe-anchor follow-up) — also persist the recipe bucket
    // proposals into metadata.recipe_proposals so reload of historical
    // conversations re-renders the clickable cards instead of losing
    // them when the live response goes out of scope.
    if (this.memoryService && conversationId && canRecordResponse && lastProviderPolicy?.saveHistory) {
      try {
        const actionLogIds = [
          ...executed.map(e => e.action_id),
          ...pending.map(p => p.action_id),
        ];
        // A search made to cook, plan or delete one recipe is not a list of ideas: its cards
        // open the recipe, so under « Laquelle ? » or a pending cook they hid the choices and
        // Confirmer (iPhone 2026-11-08).
        const recipeWrite = !!ambiguousRecipes || recipeNotFound || [...executed, ...pending].some(action => action.tool in RECIPE_WRITES);
        const recipeProposals = recipeWrite ? null : extractRecipeProposalsFromExecuted(executed);
        const messageMetadata: Record<string, unknown> = {
          model: activeResponse.model || null,
          model_receipt: invocation.receipt(),
        };
        if (recipeProposals) {
          messageMetadata.recipe_proposals = recipeProposals;
        }
        // PRP V11-07: the slots of a written week plan, which date its ideas when the app offers to save them.
        const weekSlots = weekPlanned ? weekPlanSlotsOf(executed) : [];
        if (weekSlots.length) messageMetadata.week_plan_slots = weekSlots;
        await this.memoryService.recordMessage(conversationId, input.userId, {
          id: memoryCommandId(input.userId + ':' + conversationId + ':' + input.clientRequestId + ':assistant'),
          role: 'assistant',
          content: message,
          policy: lastProviderPolicy!,
          content_format: 'text',
          tool_calls: toolCalls.map(tc => ({ name: tc.name })),
          action_log_ids: actionLogIds,
          metadata: messageMetadata,
        });
      } catch (err) {

        console.error('[assistant.memory] recordMessage(assistant) failed.');
      }
    }

    const modelReceipt = invocation.receipt();
    return {
      session_id: sessionId,
      transcript,
      detected_language: detectedLanguage,
      message,
      ...(choices.length ? { choices } : {}),
      actions_executed: withLabels(executed, executed, resolvedRecipeNames),
      actions_pending: withLabels(pending, executed, resolvedRecipeNames),
      confirmation_token: confirmationToken,
      cost: {
        whisper_usd: transcriptionUsd ?? 0,
        llm_usd: modelReceipt.llm_usd,
        // No exact total when one component is unknown.
        total_usd: modelReceipt.llm_usd === null || transcriptionUsd === null ? null : transcriptionUsd + modelReceipt.llm_usd,
      },
      model_used: activeResponse.model || null,
      model_receipt: modelReceipt, actions_unverified: unverified,
      duration_ms: Date.now() - start,
      conversation_id: conversationId,
      memory_results: memoryResults, memory_revision: currentAfterProvider?.revision,
      history_floor: currentAfterProvider ? memoryHistoryFloor(currentAfterProvider) : undefined, summary_status: summaryResult.status, summary_cost_unknown: summaryResult.costUnknown,
    };
  }

  /**
   * PRP-223 PR5 — runs the rules-based MemoryExtractor and writes the
   * candidates via MemoryService. Always best-effort: nothing here can
   * propagate up to the assistant response.
   */
  private async runExtraction(input: import('./MemoryExtractor.js').MemoryExtractionInput,
    requestId: string, ctx: ToolExecutionContext): Promise<MemoryWriteResult[]> {
    if (!this.memoryExtractor || !this.memoryService) return [];
    const receipts: MemoryWriteResult[] = [];
    for (const result of this.memoryExtractor.extract(input)) {
      if (result.kind === 'session') {
        if (input.conversationId) try {
          await this.memoryService.setSessionContext(input.userId, result.candidate.key, result.candidate.value,
            new Date(Date.now() + result.candidate.ttlMs), { conversationId: input.conversationId });
        } catch { /* the current utterance still supplies the temporary request */ }
        continue;
      }
      const candidate = result.candidate;
      const commandId = memoryCommandId(input.userId + ':' + requestId + ':' + candidate.fact.semanticSubject);
      try {
        receipts.push(await this.memoryService.saveExtractedFact(input.userId, commandId, candidate.content,
          candidate.kind, candidate.source, ctx.userClient as SupabaseClient<Database>, input.source === 'voice' ? 'voice' : 'text'));
      } catch {
        receipts.push({ command_id: commandId, operation: 'save', status: 'not_saved', memory_id: null,
          version: null, destination: candidate.fact.destination, policy_revision: 0, profile_version: null, reason: 'permissions_or_write_unavailable' });
      }
    }
    return receipts;
  }

  /**
   * PRP-223 PR3 — fetches/creates the conversation. If the input carries
   * a `conversationId`, we verify it belongs to the user via
   * `MemoryService.getConversation`; on cross-user or missing row we
   * fall back to a fresh conversation (rather than throwing, to keep
   * the assistant available).
   */
  private async resolveConversationId(input: VoiceAgentRequestInput,transcript:string): Promise<string | undefined> {
    if (!this.memoryService) return undefined;
    if (input.conversationId) {
      try {
        const existing = await this.memoryService.getConversation(input.conversationId, input.userId);
        if (existing.status !== 'deleted') return existing.id;
      } catch (err) {

        console.warn('[assistant.memory] getConversation failed, opening new one.');
      }
    }
    try {
      const created = await this.memoryService.createConversation(input.userId, {
        mode: 'general',
        title:assistantConversationTitle(transcript) || undefined,
      });
      return created.id;
    } catch (err) {

      console.error('[assistant.memory] createConversation failed.');
      return undefined;
    }
  }

  // ---- /confirm ---------------------------------------------------

  async handleConfirm(
    input: ConfirmationInput,
    ctx: ToolExecutionContext
  ): Promise<{
    actions_executed: ExecutedActionDescriptor[];
    actions_failed: Array<{ action_id: string; tool: string; error_code: string; reason?: string }>;
  }> {
    let payload;
    try {
      payload = this.signer.verify(input.confirmationToken, input.userId);
    } catch (err) {
      if (err instanceof ConfirmationTokenError) {
        // The client shows this text as is.
        if (err.code === 'EXPIRED') throw new VoiceAgentError('CONFIRMATION_EXPIRED', 'Cette confirmation a expiré : redis-moi ta demande pour la préparer à nouveau.');
        throw new VoiceAgentError('CONFIRMATION_INVALID', 'Cette confirmation n’est plus valable : redis-moi ta demande.');
      }
      throw err;
    }

    const rows = await this.writer.claimPlanned(input.userId, payload.actionLogIds);
    const executed: ExecutedActionDescriptor[] = [];
    const failed: Array<{ action_id: string; tool: string; error_code: string; reason?: string }> = [];
    // Rows another confirmation already took: report what that run did instead of « 0 exécutée ».
    // A row still `executing` is never reported done: in progress, or settled first
    // against its stock receipt once it is no longer awaited.
    const claimed = new Set(rows.map(row => row.id));
    const earlier = await this.writer.fetchByIds(input.userId, payload.actionLogIds.filter(id => !claimed.has(id)));
    for (const found of earlier) {
      const row = await this.writer.reconcileExecuting(input.userId, found);
      if (row.status === 'executed') executed.push({ action_id: row.id, step_seq: row.step_seq, tool: row.tool, args: row.tool_args,
        result: row.result, reversible: Boolean(row.reversible_action), undo_expires_at: row.undo_expires_at, risk_tier: row.risk_tier });
      else if (row.status === 'failed') failed.push({ action_id: row.id, tool: row.tool, error_code: row.error_code ?? 'EXECUTION_FAILED',
        ...(row.error_code === 'EXECUTION_UNVERIFIED' ? { reason: CONFIRMATION_UNVERIFIED_REASON } : {}) });
      else if (row.status === 'executing') failed.push({ action_id: row.id, tool: row.tool, error_code: 'EXECUTION_IN_PROGRESS', reason: CONFIRMATION_IN_PROGRESS_REASON });
      // A status this version does not know (a later one) is not a success either.
      else if (row.status !== 'undone' && row.status !== 'cancelled' && row.status !== 'planned') {
        failed.push({ action_id: row.id, tool: row.tool, error_code: 'EXECUTION_UNVERIFIED', reason: CONFIRMATION_UNVERIFIED_REASON });
      }
    }

    for (const row of rows) {
      let exec: ToolExecutionResult;
      try {
        const handler = this.handlerRegistry.get(row.tool);
        exec = (await handler.execute(
          { ...ctx, commandId: row.id, sessionId: row.session_id },
          row.tool_args
        )) as ToolExecutionResult;
      } catch (err) {
        const code = err instanceof Error ? 'EXECUTION_FAILED' : 'UNKNOWN';
        // If this write fails too, the row stays `executing` and is settled later.
        await this.writer.markFailed(
          row.id,
          code,
          err instanceof Error ? err.message : 'unknown'
        ).catch(() => undefined);
        // StockCommandError messages are written for the user; anything else stays generic.
        failed.push({ action_id: row.id, tool: row.tool, error_code: code, ...(err instanceof StockCommandError ? { reason: err.message } : {}) });
        continue;
      }
      const undoExpiresAt = row.reversible && exec.reversibleAction ? new Date(Date.now() + this.undoWindowMs) : null;
      try {
        await this.writer.markExecuted(row.id, {
          result: exec.result as Record<string, unknown>,
          reversibleAction: row.reversible ? exec.reversibleAction ?? null : undefined,
          undoExpiresAt,
        });
      } catch {
        // The action ran but its result is not recorded: it stays `executing`,
        // to be settled against its receipt, and is reported to verify, not failed.
        console.error('[assistant.confirm] result not recorded:', row.tool);
        failed.push({ action_id: row.id, tool: row.tool, error_code: 'EXECUTION_UNVERIFIED', reason: CONFIRMATION_UNVERIFIED_REASON });
        continue;
      }
      executed.push({
        action_id: row.id,
        step_seq: row.step_seq,
        tool: row.tool,
        args: row.tool_args,
        result: exec.result,
        reversible: Boolean(exec.reversibleAction),
        undo_expires_at: exec.reversibleAction
          ? new Date(Date.now() + this.undoWindowMs).toISOString()
          : null,
        risk_tier: row.risk_tier,
      });
    }

    return { actions_executed: executed, actions_failed: failed };
  }

  // ---- /photos/add ------------------------------------------------

  /**
   * Adds the products the owner kept from a grocery photo: the same
   * add_inventory_items action as a typed request (product matching, lot
   * top-up, action log, undo), without a model call. A retried request
   * returns its first result instead of adding twice.
   */
  async addReviewedGroceries(
    input: { userId: string; clientRequestId: string; items: unknown },
    ctx: ToolExecutionContext
  ): Promise<{ action: ExecutedActionDescriptor }> {
    const tool = 'add_inventory_items';
    let args: Record<string, unknown>;
    try { args = this.toolRegistry.parseArgs(tool, { items: input.items }); }
    catch { throw new VoiceAgentError('INVALID_ITEMS', 'Chaque produit gardé doit avoir un nom et une quantité positive.'); }
    if ((args.items as Array<{ quantity: number }>).some(item => item.quantity <= 0)) {
      throw new VoiceAgentError('INVALID_ITEMS', 'Chaque produit gardé doit avoir un nom et une quantité positive.');
    }
    const spec = this.toolRegistry.get(tool);
    const planned = await this.writer.insertPlanned({
      userId: input.userId, clientRequestId: input.clientRequestId, sessionId: input.clientRequestId,
      stepSeq: 0, tool, toolArgs: args, riskTier: 'low', reversible: spec.reversible,
    });
    const action = (result: unknown, undoExpiresAt: string | null): ExecutedActionDescriptor => ({
      action_id: planned.id, step_seq: 0, tool, args, result,
      reversible: undoExpiresAt !== null, undo_expires_at: undoExpiresAt, risk_tier: planned.risk_tier,
    });
    if (planned.replayed) {
      if (planned.tool !== tool || hashArgs(planned.tool_args) !== hashArgs(args)) {
        throw new VoiceAgentError('REQUEST_CONFLICT', 'Cette demande a déjà servi à un autre ajout. Recommence la lecture des photos.');
      }
      if (planned.status === 'executed') return { action: action(planned.result, planned.reversible_action ? planned.undo_expires_at : null) };
      throw new VoiceAgentError('ACTION_UNVERIFIED', 'Cet ajout reste à vérifier dans le stock avant de recommencer.');
    }
    try {
      const exec = (await this.handlerRegistry.get(tool).execute(
        { ...ctx, commandId: planned.id, sessionId: input.clientRequestId }, args)) as ToolExecutionResult;
      const undoExpiresAt = spec.reversible && exec.reversibleAction ? new Date(Date.now() + this.undoWindowMs) : null;
      await this.writer.markExecuted(planned.id, {
        result: exec.result as Record<string, unknown>,
        reversibleAction: spec.reversible ? exec.reversibleAction ?? null : undefined,
        undoExpiresAt,
      });
      return { action: action(exec.result, undoExpiresAt?.toISOString() ?? null) };
    } catch (err) {
      await this.writer.markFailed(planned.id, 'EXECUTION_FAILED', err instanceof Error ? err.message : 'unknown');
      throw new VoiceAgentError('EXECUTION_FAILED', 'L’ajout au stock n’a pas abouti. Vérifie le stock avant de réessayer.');
    }
  }

  // ---- /undo ------------------------------------------------------

  async handleUndo(
    input: UndoInput,
    ctx: ToolExecutionContext
  ): Promise<{ undone: boolean; result?: unknown }> {
    try {
      const outcome = await performUndo(
        ctx,
        input.actionId,
        this.writer,
        this.handlerRegistry
      );
      return { undone: outcome.undone, result: outcome.result };
    } catch (err) {
      if (err instanceof UndoFailedError) {
        const code: VoiceAgentError['code'] =
          err.code === 'NOT_FOUND'
            ? 'UNDO_NOT_FOUND'
            : err.code === 'NOT_REVERSIBLE'
              ? 'UNDO_NOT_REVERSIBLE'
              : err.code === 'EXPIRED'
                ? 'UNDO_EXPIRED'
                : err.code === 'HANDLER_MISSING'
                  ? 'UNDO_HANDLER_MISSING'
                  : 'INTERNAL';
        throw new VoiceAgentError(code, err.message);
      }
      throw err;
    }
  }

  // ---- helpers ----------------------------------------------------

  private parseToolArgs(tc: AICompletionToolCall): unknown {
    let raw: unknown;
    try {
      raw = JSON.parse(tc.arguments || '{}');
    } catch (err) {
      throw new ToolArgsValidationError(tc.name, [
        {
          code: 'custom',
          path: [],
          message: `tool_call.arguments not JSON: ${
            err instanceof Error ? err.message : String(err)
          }`,
        },
      ]);
    }
    return this.toolRegistry.parseArgs(tc.name, raw);
  }

  private async callLLMSafe(
    invocation: ModelInvocation, role: AssistantRole,
    messages: AICompletionRequest['messages'], tools: AICompletionRequest['tools'],
    guard?: (messages: AICompletionRequest['messages']) => Promise<AICompletionRequest['messages']>,
    purpose = 'synthesis', continuation: Array<Record<string,unknown>> = [], requireTool = false,
  ): Promise<AICompletionResponse> {
    const safe = guard ? await guard(messages) : messages;
    try {
      const toolChoice = tools?.length ? (requireTool ? 'required' : 'auto') : 'none';
      return await invocation.complete(role,{messages:safe,temperature:0.2,tools,tool_choice:toolChoice,
        ...(safe === messages && invocation.config.roles[role].transport === 'responses' ? {continuation} : {})},purpose);
    } catch (error) {
      console.warn('[assistant.llm] call failed:', { role, purpose, model: invocation.config.roles[role].model, ...providerErrorSummary(error) });
      throw new VoiceAgentError('LLM_FAILED','Appel du modèle indisponible ou limite atteinte.');
    }
  }
  private async callLLMStreamSafe(
    invocation: ModelInvocation, role: AssistantRole, messages: AICompletionRequest['messages'],
    _onDelta: (text:string)=>void,
    guard?: (messages: AICompletionRequest['messages']) => Promise<AICompletionRequest['messages']>,
    continuation: Array<Record<string,unknown>> = [],
  ): Promise<AICompletionResponse> {
    const safe=guard ? await guard(messages) : messages;
    return invocation.complete(role,{messages:safe,temperature:0.2,
      ...(safe === messages && invocation.config.roles[role].transport === 'responses' ? {continuation} : {})},'synthesis_stream',true);
  }

  private buildReplayResponse(
    start: number,
    row: ActionLogRow,
    conversationId?: string,
  ): AssistantPlanResponse {
    return {
      session_id: row.session_id,
      transcript: '',
      message: 'Action déjà exécutée (réplique audio détectée).',
      actions_executed: [],
      actions_pending: [],
      confirmation_token: null,
      cost: { whisper_usd: 0, llm_usd: 0, total_usd: 0 },
      model_used: null,
      duration_ms: Date.now() - start,
      replayed: true,
      conversation_id: conversationId,
    };
  }

  private emptyResponse(
    start: number,
    sessionId: string,
    transcript: string,
    detectedLanguage?: string,
    conversationId?: string,
  ): AssistantPlanResponse {
    return {
      session_id: sessionId,
      transcript,
      detected_language: detectedLanguage,
      message: "Je n'ai pas compris, redis ?",
      actions_executed: [],
      actions_pending: [],
      confirmation_token: null,
      cost: { whisper_usd: 0, llm_usd: 0, total_usd: 0 },
      model_used: null,
      duration_ms: Date.now() - start,
      conversation_id: conversationId,
    };
  }
}

// ---- helpers --------------------------------------------------------

// What a confirmation is about, in the user's words: « ton stock », not « l'état ».
const CONFIRMATION_TARGET: Record<string, string> = {
  consume_inventory_items: 'ton stock', update_inventory_item: 'ton stock', clear_inventory_category: 'ton stock', cook_recipe: 'ton stock',
  remove_shopping_items: 'ta liste de courses', clear_shopping_list: 'ta liste de courses',
  delete_recipe: 'tes recettes', import_recipe_from_url: 'tes recettes', _apply_week_plan: 'ton menu',
};
function defaultReasonForTier(tier: RiskTier, tool?: string): string {
  const target = (tool && CONFIRMATION_TARGET[tool]) ?? 'tes données';
  switch (tier) {
    case 'medium':
      return `Cette action modifie ${target} : vérifie-la avant de confirmer.`;
    case 'high':
      return `Action sensible sur ${target} : vérifie-la avant de confirmer.`;
    default:
      return '';
  }
}

const CHANGE_CLAIM = /(?:\bj['’]ai|\bje viens d['’]|\bc['’]est|\b(?:a|ont|est|sont) été)\s+(?:bien\s+)?(?:ajout|retir|supprim|modifi|mis à jour|mise à jour|enregistr|marqu|coch|consomm|vid|déplac)|\bI(?:['’]ve| have)?\s+(?:just\s+)?(?:added|removed|deleted|updated|marked|cleared)\b/iu;
const NO_CHANGE_NOTE = 'Je n’ai rien modifié pour l’instant : redis-moi ce que tu veux ajouter ou changer.';
const NO_CHANGE_MESSAGE = 'Je n’ai encore rien modifié. Redis-moi ce que tu veux ajouter ou changer, par exemple « ajoute 2 kg de pommes de terre au stock ».';
const READ_ONLY_MESSAGE = 'Je n’ai rien modifié : cette fenêtre d’aide peut seulement consulter ton stock, ta liste et tes recettes. Pour ajouter ou changer quelque chose, touche « Ouvrir les conversations » et redis-le-moi.';
const READ_ONLY_SCOPE = `READ-ONLY WINDOW: here you can only read (stock, shopping list, recipes, memories). Never offer, promise or announce a change. If the user asks to add, remove, update or mark anything, answer in one short sentence, in their language, that this help window can only consult and that the « Ouvrir les conversations » button opens the assistant that makes changes.`;

// Past cooking or a meal to plan: the recipe tool only finds the id, a write must follow.
// \b ignores accented letters (« cuisiné »), hence the \p{L} lookarounds.
export const RECIPE_ACTION = new RegExp(['(?:j[\'’]ai|on a|nous avons)\\s+(?:cuisiné|préparé|fait|mangé|terminé)',
  // « Tu peux mettre le curry au menu de jeudi ? » is an order said politely; « met » is a common dictation of « mets » (blind spots 2026-12-08).
  '(?:(?:tu peux|peux[- ]tu|pourrais[- ]tu|tu pourrais|est[- ]ce que tu peux|tu veux bien)\\s+(?:me\\s+|le\\s+|la\\s+|les\\s+)?(?:mettre|ajouter|rajouter|placer|planifier|programmer|prévoir)|mets|met|ajoute|rajoute|place|planifie|programme|prévois)[^.?!]{0,60}(?:menu|planning|programme|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|demain)',
  'supprim\\p{L}*[^.?!]{0,40}recette'].map(part => `(?<![\\p{L}\\p{N}])${part}(?![\\p{L}\\p{N}])`).join('|'), 'iu');

// The model copies one date per meal-plan call; the server derives week and day.
// Given week_start + day_of_week to fill in, gpt-4o-mini mixed them up (live repro 2026-11-07).
const noon = (iso: string) => new Date(`${iso}T12:00:00Z`);
function shiftDate(iso: string, days: number): string {
  return new Date(noon(iso).getTime() + days * 86400000).toISOString().slice(0, 10);
}
function todayContext(now: Date): string {
  const today = calendarDate(now)!, weekStart = calendarWeekStart(now)!;
  const week = (start: string) => Array.from({ length: 7 }, (_, i) => `${formatDate(shiftDate(start, i), 'weekday')} ${shiftDate(start, i)}`).join(', ');
  return `TODAY (${PANTRY_TIME_ZONE}): Aujourd’hui : ${formatDate(today, 'weekdayDayMonthYear')} (${today}). Demain : ${formatDate(shiftDate(today, 1), 'weekdayDayMonthYear')} (${shiftDate(today, 1)}).\n`
    + `Cette semaine : ${week(weekStart)}.\nSemaine prochaine : ${week(shiftDate(weekStart, 7))}.\n`
    + 'For read_meal_plan and add_recipe_to_meal_plan pass `date` (YYYY-MM-DD). A date or week the user states explicitly (« la semaine du lundi 5 octobre 2026 », « le 12 décembre ») always wins over today: use that date. Only a relative date (aujourd’hui, ce soir, demain, cette semaine, la semaine prochaine) is copied from these lines; never compute one.';
}

// Tool results reach the model as text. Stock and shopping rows keep only what it
// needs, so 40 rows fit instead of the first four or five (audit 2026-11-07).
const MODEL_RESULT_CHARS = 6000;
/** The server reads of a week plan (PRP V11-07 E1). */
const WEEK_PLAN_TOOLS = ['read_inventory', 'read_shopping_list', 'propose_week_plan'];
/** The proposed slots of a week plan (lunch and dinner only): date and meal, nothing the model wrote. */
function weekPlanSlotsOf(executed: ExecutedActionDescriptor[]): Array<{ date: string; meal_type: 'lunch' | 'dinner' }> {
  const result = executed.find(action => action.tool === 'propose_week_plan')?.result as { weeks?: Array<{ slots?: Array<{ date?: unknown; meal_type?: unknown }> }> } | undefined;
  return (result?.weeks ?? []).flatMap(week => week.slots ?? []).flatMap(slot =>
    typeof slot.date === 'string' && (slot.meal_type === 'lunch' || slot.meal_type === 'dinner') ? [{ date: slot.date, meal_type: slot.meal_type }] : []);
}
/** A week plan is long to read: its menu action can be confirmed for 30 minutes, the life of its proposal. */
const WEEK_PLAN_CONFIRMATION_MS = 30 * 60_000;
/** Less than this left on a proposal: too short to read the plan and confirm. */
const WEEK_PLAN_MIN_CONFIRMATION_MS = 60_000;
function serializeToolReceipt(tool:string,value:unknown):string {
  // What a confirmation of a week plan would write stays with the server.
  const result=tool==='propose_week_plan' ? weekPlanModelResult(value) : value;
  const limit=tool==='read_food_guidance' ? 36000 : tool==='read_inventory' || tool==='read_recipe' ? 24000 : tool==='search_web_recipes' || tool==='propose_week_plan' ? 16000 : MODEL_RESULT_CHARS;
  const compact=compactForModel(result) as Record<string,unknown>;
  let text=JSON.stringify(compact);
  if (tool==='read_inventory' && text.length>limit) {
    const data=(compact.result && typeof compact.result==='object' ? compact.result : compact) as Record<string,unknown>;
    // Keep a valid receipt and every pantry name before optional lot details. A raw
    // JSON preview made a large pantry look unreadable (hungry-user report, 2026-11-12).
    if (Array.isArray(data.items)) {
      data.details_complete=false;
      while (text.length>limit && data.items.length) {
        data.items.pop();text=JSON.stringify(compact);
      }
    }
    if (Array.isArray(data.stock_names)) {
      while (text.length>limit && data.stock_names.length) {
        data.stock_names.pop();data.complete=false;text=JSON.stringify(compact);
      }
    }
  }
  return text.length<=limit ? text : JSON.stringify({truncated:true,note:'Résultat partiel : ne complète pas les informations absentes.',preview:text.slice(0,limit-150)});
}
const ROW_FIELDS = ['id', 'product_name', 'name', 'quantity', 'unit', 'unit_type', 'quantity_quality', 'date_kind', 'conservation_review_required', 'notes', 'expiry_date', 'days_to_expiry', 'expired', 'is_purchased', 'location'];
function compactForModel(value: unknown): unknown {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
  const object = value as Record<string, unknown>;
  if (Array.isArray(object.items) && object.items.every(item => item && typeof item === 'object' && 'product_name' in (item as object))) {
    const rows=object.items as Array<Record<string,unknown>>;
    // Put every stocked name before verbose rows: a large pantry must not look
    // empty merely because its quantity details exceed the model receipt budget.
    const inventory=rows.every(item=>typeof item.expired==='boolean');
    const names=[...new Set(rows.filter(item=>Number(item.quantity)>0 && !item.expired).map(item=>item.product_name))];
    return { total:rows.length,complete:object.complete===true,
      ...(inventory ? { stock_names:names,details_complete:true,
        expired_stock_names:[...new Set(rows.filter(item=>Number(item.quantity)>0 && item.expired).map(item=>item.product_name))],
        conservation_review_stock_names:[...new Set(rows.filter(item=>Number(item.quantity)>0 && item.conservation_review_required).map(item=>item.product_name))] } : {}),
      items:rows.slice(0, inventory ? rows.length : 80)
      .map(item => Object.fromEntries(ROW_FIELDS.filter(key => item[key] !== undefined && item[key] !== null).map(key => [key, item[key]]))) };
  }
  return 'result' in object ? { ...object, result: compactForModel(object.result) } : object;
}

/** « 200 g » alone cannot be confirmed: name the rows a write targets, from the reads of the same turn. */
function withLabels<T extends { args: Record<string, unknown> }>(actions: T[], executed: ExecutedActionDescriptor[], extra: Map<string, string> = new Map()): T[] {
  const names = new Map([...recipeNames(executed), ...extra]);
  for (const action of executed) {
    if (action.tool !== 'read_inventory' && action.tool !== 'read_shopping_list') continue;
    const items = (action.result as { items?: Array<{ id?: unknown; product_name?: unknown }> } | null)?.items;
    for (const item of Array.isArray(items) ? items : [])
      if (typeof item.id === 'string' && typeof item.product_name === 'string' && item.product_name) names.set(item.id, item.product_name);
  }
  if (!names.size) return actions;
  return actions.map(action => {
    const { args } = action;
    const ids = [
      ...(Array.isArray(args.items) ? (args.items as Array<{ inventory_id?: unknown }>).map(item => item?.inventory_id) : []),
      ...(Array.isArray(args.shopping_item_ids) ? args.shopping_item_ids : []),
      args.shopping_item_id,
      args.inventory_id,
      args.recipe_id,
    ].filter((id): id is string => typeof id === 'string' && names.has(id));
    return ids.length ? { ...action, labels: Object.fromEntries(ids.map(id => [id, names.get(id)!])) } : action;
  });
}

/** Recipe names read this turn (searches and suggestion buckets), by id. */
function recipeNames(executed: ExecutedActionDescriptor[]): Map<string, string> {
  const names = new Map<string, string>();
  for (const action of executed) {
    if (!isRecipeTool(action.tool) || !action.result || typeof action.result !== 'object') continue;
    const result = action.result as Record<string, unknown>;
    for (const key of ['recipes', 'cookable_now', 'almost_cookable', 'verify_suggestions', 'recent_suggestions'])
      for (const row of Array.isArray(result[key]) ? result[key] as Array<{ id?: unknown; name?: unknown }> : [])
        if (typeof row.id === 'string' && typeof row.name === 'string' && row.name) names.set(row.id, row.name);
  }
  return names;
}

const RECIPE_WRITES: Record<string, string> = {
  cook_recipe: 'Laquelle as-tu cuisinée ?',
  add_recipe_to_meal_plan: 'Laquelle veux-tu mettre au menu ?',
  delete_recipe: 'Laquelle veux-tu supprimer ?',
};
interface AmbiguousRecipes { tool: string; recipeIds: string[]; args?: Record<string, unknown> }
/** A call's arguments without its recipe, shared by every candidate of a « Laquelle ? ». */
function argsWithoutRecipe(raw: string): Record<string, unknown> | undefined {
  try { const { recipe_id: _id, ...rest } = JSON.parse(raw) as Record<string, unknown>; return rest; } catch { return undefined; }
}
/**
 * Drops a recipe write the user's words do not pin down: one prepared on several
 * recipes, or one recipe picked among search results that match the words as well
 * (live repro 2026-11-07: « byriani » → Buhari, then Lamb, among three biryani).
 */
function keepUnambiguousRecipeWrites<T extends { name: string; arguments: string }>(calls: T[], candidates: Map<string, string>, transcript: string): { kept: T[]; ambiguous: AmbiguousRecipes | null } {
  let ambiguous: AmbiguousRecipes | null = null;
  const recipeId = (call: T) => { try { const id = (JSON.parse(call.arguments) as { recipe_id?: unknown }).recipe_id; return typeof id === 'string' ? id : null; } catch { return null; } };
  const dropped = new Set<string>();
  for (const tool of Object.keys(RECIPE_WRITES)) {
    const ids = [...new Set(calls.filter(call => call.name === tool).map(recipeId).filter((id): id is string => !!id))];
    const args = argsWithoutRecipe(calls.find(call => call.name === tool)?.arguments ?? '{}');
    if (ids.length > 1) { dropped.add(tool); ambiguous ??= { tool, recipeIds: ids, args }; continue; }
    const chosen = ids[0] && candidates.get(ids[0]);
    if (!chosen) continue;
    const score = recipeWordsMatched(chosen, transcript);
    // Words naming no candidate (« la première ») leave the choice to the model.
    const rivals = score > 0 ? [...candidates].filter(([id, name]) => id !== ids[0] && recipeWordsMatched(name, transcript) >= score).map(([id]) => id) : [];
    if (rivals.length) { dropped.add(tool); ambiguous ??= { tool, recipeIds: [ids[0], ...rivals], args }; }
  }
  return { kept: calls.filter(call => !dropped.has(call.name)), ambiguous };
}
interface RecipeName { id: string; name: string }
/** null when the library cannot be read: the id is then left as is, not refused. */
async function loadRecipeLibrary(ctx: ToolExecutionContext): Promise<RecipeName[] | null> {
  try {
    const { data, error } = await ctx.userClient.from('recipes').select('id, name').eq('user_id', ctx.userId).limit(1000);
    return error ? null : ((data ?? []) as RecipeName[]);
  } catch { return null; }
}
/**
 * A recipe write whose id was not read this turn: keep a real id the words name at
 * least as well as any other recipe, else use the one recipe the words name best,
 * ask when several tie, and refuse when none is named.
 */
async function resolveRecipeWrite(tool: string, rawArguments: string, transcript: string, known: Map<string, string>,
  loadLibrary: () => Promise<RecipeName[] | null>): Promise<{ arguments: string; names: Map<string, string>; ambiguous?: AmbiguousRecipes; notFound?: boolean }> {
  let args: Record<string, unknown>;
  try { args = JSON.parse(rawArguments) as Record<string, unknown>; } catch { return { arguments: rawArguments, names: new Map() }; }
  const id = typeof args.recipe_id === 'string' ? args.recipe_id : null;
  if (id && known.has(id)) return { arguments: rawArguments, names: new Map() };
  const recipes = await loadLibrary();
  if (!recipes) return { arguments: rawArguments, names: new Map() };
  const scored = recipes.map(recipe => ({ ...recipe, score: recipeWordsMatched(recipe.name, transcript) }));
  const best = Math.max(0, ...scored.map(recipe => recipe.score));
  const own = scored.find(recipe => recipe.id === id);
  // A real id kept when the words name no recipe (« la première ») or name it alone.
  const rivals = own ? scored.filter(recipe => recipe.id !== own.id && recipe.score >= own.score).length : 0;
  if (own && (best === 0 || (own.score === best && rivals === 0))) return { arguments: rawArguments, names: new Map([[own.id, own.name]]) };
  const top = best > 0 ? scored.filter(recipe => recipe.score === best) : [];
  const names = new Map(top.map(recipe => [recipe.id, recipe.name] as const));
  if (top.length === 1) return { arguments: JSON.stringify({ ...args, recipe_id: top[0].id }), names };
  if (top.length > 1) return { arguments: rawArguments, names, ambiguous: { tool, recipeIds: top.map(recipe => recipe.id), args: argsWithoutRecipe(rawArguments) } };
  return { arguments: rawArguments, names, notFound: true };
}
/** One tappable answer per candidate, phrased so the next turn names it unambiguously. */
function recipeChoices(ambiguous: AmbiguousRecipes, names: Map<string, string>, transcript: string): Array<{ label: string; reply: string; action: RecipeChoiceAction }> {
  return ambiguous.recipeIds.filter(id => names.has(id)).slice(0, 6).map(id => {
    const name = names.get(id)!;
    return {
      label: name,
      reply: ambiguous.tool === 'cook_recipe' ? `J’ai cuisiné ${name}`
        : ambiguous.tool === 'delete_recipe' ? `Supprime la recette ${name}` : `${transcript.trim().replace(/[.!?]+$/, '')} : ${name}`,
      // Sent back when tapped: the server prepares it without asking the model again.
      action: { tool: ambiguous.tool, args: { ...(ambiguous.args ?? {}), recipe_id: id } },
    };
  });
}
function clarificationChoices(executed: ExecutedActionDescriptor[]): Array<{ label: string; reply: string }> {
  const asked = executed.find(action => action.tool === 'ask_clarification');
  const options = (asked?.result as { options?: unknown } | undefined)?.options;
  return Array.isArray(options) ? options.filter((option): option is string => typeof option === 'string' && !!option.trim()).slice(0, 6)
    .map(option => ({ label: option, reply: option })) : [];
}
/** The last assistant reply (session turns, else saved history) asked which recipe. */
function answersRecipeQuestion(sessionTurns: AICompletionRequest['messages'], recentMessagesText: string): boolean {
  const lastSession = [...sessionTurns].reverse().find(turn => turn.role === 'assistant')?.content;
  const lastSaved = recentMessagesText.split('\n').reverse().find(line => line.startsWith('assistant: '));
  const last = typeof lastSession === 'string' ? lastSession : lastSaved ?? '';
  return Object.values(RECIPE_WRITES).some(question => last.includes(question));
}
function ambiguityQuestion(ambiguous: AmbiguousRecipes, names: Map<string, string>): string {
  const listed = ambiguous.recipeIds.map(id => names.get(id)).filter((name): name is string => !!name).slice(0, 6);
  return listed.length ? `Plusieurs recettes correspondent : ${listed.join(', ')}. ${RECIPE_WRITES[ambiguous.tool]} Touche son nom ci-dessous, ou redis-le-moi.`
    : `Plusieurs recettes correspondent. ${RECIPE_WRITES[ambiguous.tool]} Redis-le-moi avec son nom.`;
}

/** A menu add with no model reply (a tapped button) says where and for how many, not « 1 action exécutée » (iPhone 2026-12-09). */
function menuAddedMessage(executed: ExecutedActionDescriptor[], pending: PendingActionDescriptor[], today: string,
  names: Map<string, string>): string | null {
  const changes = executed.filter(action => action.risk_tier !== 'read');
  if (pending.length || changes.length !== 1 || changes[0].tool !== 'add_recipe_to_meal_plan') return null;
  const result = (changes[0].result ?? {}) as MenuAddResult & { recipe_id?: unknown };
  return menuAddedLine(result, today, names.get(String(result.recipe_id)) ?? '');
}

function synthesizeMessage(
  executed: ExecutedActionDescriptor[],
  pending: PendingActionDescriptor[]
): string {
  // A read that only found the row to change is not news next to a pending write.
  const changes = executed.filter(action => action.risk_tier !== 'read');
  const done = changes.length || pending.length ? changes : executed;
  if (done.length === 0 && pending.length === 0) return 'Rien à faire.';
  const parts: string[] = [];
  if (done.length > 0) parts.push(`${done.length} action${done.length > 1 ? 's' : ''} exécutée${done.length > 1 ? 's' : ''}.`);
  const named = pending.length === 1 ? pendingLine(pending[0]) : null;
  if (pending.length > 0) parts.push(named ?? (pending.length > 1
    ? `${pending.length} actions à confirmer : vérifie-les ci-dessous, puis touche « Confirmer ».`
    : '1 action à confirmer : vérifie-la ci-dessous, puis touche « Confirmer ».'));
  return parts.join(' ');
}

const NAMED_IN_MESSAGE = 3;

/** « Nouilles ramen, Panko, Bouillon et 2 autres »: the names read this turn, the rest counted. */
function namesList(names: string[], total: number): string {
  const shown = names.slice(0, NAMED_IN_MESSAGE);
  const rest = total - shown.length;
  if (rest > 0) return `${shown.join(', ')} et ${rest} autre${rest > 1 ? 's' : ''}`;
  return shown.length > 1 ? `${shown.slice(0, -1).join(', ')} et ${shown[shown.length - 1]}` : shown[0];
}

/**
 * A removal waiting for confirmation says what it takes off the list, from the rows read this
 * turn: never a name the server did not read (blind spots 2026-12-08, annule.01).
 */
function pendingLine(action: PendingActionDescriptor): string | null {
  if (action.tool !== 'remove_shopping_items') return null;
  const ids = Array.isArray(action.args.shopping_item_ids) ? action.args.shopping_item_ids.filter((id): id is string => typeof id === 'string') : [];
  const names = ids.map(id => action.labels?.[id]).filter((name): name is string => !!name);
  if (!names.length) return null;
  return `Je retire de ta liste : ${namesList(names, ids.length)}. Touche « Confirmer » pour valider.`;
}

/**
 * Stable hash of a JSON-serializable args object — used by the writer
 * for the audio_sha256 fallback and exposed for tests.
 */
export function hashArgs(args: unknown): string {
  return createHash('sha256').update(JSON.stringify(args ?? {})).digest('hex');
}

interface RecipeProposalsBuckets {
  cookable_now: unknown[];
  almost_cookable: unknown[];
  recent_suggestions: unknown[];
  verify_suggestions?:unknown[];excluded_suggestions?:unknown[];pipeline_version?:number;profile_version?:number;calculated_at?:string;
  /**
   * PRP-226 PR4 — id of the `recommendation_events` row this proposal
   * was emitted from. The frontend echoes it on every interaction
   * (« cuisinée », « planifier », « ajouter les manquants ») so the
   * audit log links each action back to its originating recommendation.
   * Absent when the LLM only called legacy single-bucket tools.
   */
  event_id?: string;
}

const LEGACY_RECIPE_TOOLS = new Set<string>([
  'find_cookable_recipes',
  'search_recipes',
  'find_recipes_using_ingredient',
  'read_recent_recipes',
]);

/**
 * Pull the 3-bucket recipe proposals from the executed tool calls so we
 * can stash them in `assistant_messages.metadata.recipe_proposals`. The
 * frontend then re-hydrates the clickable cards on history reload
 * instead of losing them when the live response goes out of scope.
 *
 * Returns null when no recipe tool ran on this turn.
 */
export function extractRecipeProposalsFromExecuted(
  executed: ExecutedActionDescriptor[]
): RecipeProposalsBuckets | null {
  const buckets: RecipeProposalsBuckets = {
    cookable_now: [],
    almost_cookable: [],
    recent_suggestions: [],verify_suggestions:[],excluded_suggestions:[],
  };
  const seen = new Set<string>();
  let hadAnyRecipeTool = false;

  const pushUnique = (target: unknown[], list: unknown[]) => {
    for (const r of list) {
      if (!r || typeof r !== 'object') continue;
      const id = (r as { id?: unknown }).id;
      const name = (r as { name?: unknown }).name;
      if (typeof id !== 'string' || typeof name !== 'string') continue;
      if (seen.has(id)) continue;
      seen.add(id);
      target.push(r);
    }
  };

  // Primary: suggest_recipes_for_context returns the 3 buckets directly.
  for (const a of executed) {
    if (a.tool !== 'suggest_recipes_for_context') continue;
    hadAnyRecipeTool = true;
    const result = a.result as
      | (Partial<RecipeProposalsBuckets> & { event_id?: unknown })
      | undefined;
    if (!result || typeof result !== 'object') continue;
    if (Array.isArray(result.cookable_now)) pushUnique(buckets.cookable_now, result.cookable_now);
    if (Array.isArray(result.almost_cookable)) pushUnique(buckets.almost_cookable, result.almost_cookable);
    if (Array.isArray(result.recent_suggestions)) pushUnique(buckets.recent_suggestions, result.recent_suggestions);
    if (Array.isArray(result.verify_suggestions)) pushUnique(buckets.verify_suggestions!,result.verify_suggestions);
    if (Array.isArray(result.excluded_suggestions)) pushUnique(buckets.excluded_suggestions!,result.excluded_suggestions);
    if (typeof result.pipeline_version==='number') buckets.pipeline_version=result.pipeline_version;
    if (typeof result.profile_version==='number') buckets.profile_version=result.profile_version;
    if (typeof result.calculated_at==='string') buckets.calculated_at=result.calculated_at;
    // PRP-226 PR4 — capture the originating event id (first non-empty
    // wins, since a single turn rarely calls the tool twice).
    if (!buckets.event_id && typeof result.event_id === 'string' && result.event_id.length > 0) {
      buckets.event_id = result.event_id;
    }
  }

  // Fallback: legacy single-bucket tools (find_cookable_recipes etc.).
  for (const a of executed) {
    if (!LEGACY_RECIPE_TOOLS.has(a.tool)) continue;
    hadAnyRecipeTool = true;
    const result = a.result as { recipes?: unknown } | undefined;
    if (!result || typeof result !== 'object') continue;
    const list = result.recipes;
    if (!Array.isArray(list)) continue;
    if (a.tool === 'find_cookable_recipes') {
      // Bucket by cookability score when the field is present.
      const cookable: unknown[] = [];
      const almost: unknown[] = [];
      for (const r of list) {
        if (!r || typeof r !== 'object') continue;
        const score =
          ((r as { missing_count?: number }).missing_count ?? 0) +
          ((r as { unlinked_count?: number }).unlinked_count ?? 0);
        if (score === 0) cookable.push(r);
        else almost.push(r);
      }
      pushUnique(buckets.cookable_now, cookable);
      pushUnique(buckets.almost_cookable, almost);
    } else {
      pushUnique(buckets.recent_suggestions, list);
    }
  }

  if (!hadAnyRecipeTool) return null;
  if (
    buckets.cookable_now.length === 0 &&
    buckets.almost_cookable.length === 0 &&
    buckets.recent_suggestions.length === 0
  ) {
    return null;
  }
  return buckets;
}

function replyFromRecipeCards(executed: ExecutedActionDescriptor[], text: string): string | null {
  const cards = extractRecipeProposalsFromExecuted(executed);
  const recipe = (cards?.cookable_now[0] ?? cards?.almost_cookable[0]) as { name: string } | undefined;
  if (!recipe) return null;
  const homeIdeas = /(?:^|\n)[ \t]*[*#-]*[ \t]*Idées chef hors bibliothèque[ \t*:.]*\n[\s\S]+/iu.exec(text)?.[0].trim();
  if (homeIdeas && !cards?.cookable_now.length) return homeIdeas;
  const lead = cards?.cookable_now.length
    ? `Dans ta bibliothèque, je te propose **${recipe.name}**. Ouvre la fiche pour les quantités adaptées.`
    : `**${recipe.name}** est la piste la plus proche dans ta bibliothèque. Sa carte indique les portions et les ingrédients à prévoir.`;
  return homeIdeas ? `${lead}\n\n${homeIdeas}` : lead;
}

function memoryCommandId(value: string): string {
  const hex = createHash('sha256').update(value).digest('hex').slice(0, 32);
  return hex.slice(0,8) + '-' + hex.slice(8,12) + '-4' + hex.slice(13,16) + '-8' + hex.slice(17,20) + '-' + hex.slice(20);
}
const MEMORY_TOOLS: ReadonlySet<string> = new Set(['remember_preference', 'forget_memory', 'update_response_style']);
/** « Retiens que… », « oublie… »: the person asks the memory itself, its notice is the reply. */
const EXPLICIT_MEMORY = /\b(?:souviens toi|rappelle toi|retiens|memorise|oublie|n oublie pas)\b/u;
const memoryText = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[’'-]/g, ' ').replace(/\s+/g, ' ');

function memoryResultNotice(result: MemoryWriteResult): string {
  if (result.status === 'verification_required') return 'Enregistrement à vérifier dans Ma mémoire. Réessaie avec la même commande après vérification.';
  if (result.status === 'disabled') return 'La mémoire est désactivée. Tu peux l’activer dans Réglages → Ma mémoire.';
  if (result.status === 'awaiting_confirmation') return result.destination === 'profile'
    ? 'Proposition enregistrée. Confirme le changement dans Ma mémoire ou dans ton profil alimentaire.'
    : 'Préférence proposée dans Ma mémoire, à confirmer.';
  if (result.status === 'not_saved') return 'La préférence n’a pas été enregistrée. Ta demande reste utilisable pour cet échange.';
  if (result.operation === 'forget') return result.destination === 'profile'
    ? 'Référence oubliée. Le réglage confirmé reste dans ton profil alimentaire.' : 'Souvenir oublié.';
  if (result.operation === 'reject') return 'Proposition rejetée.';
  return result.destination === 'profile' ? 'Profil alimentaire mis à jour.' : result.operation === 'correct' ? 'Souvenir corrigé.' : 'Préférence retenue.';
}
