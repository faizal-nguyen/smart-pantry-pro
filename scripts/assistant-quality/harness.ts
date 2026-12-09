/**
 * Runs one question through the real agent (prompts, routing, guards, ContextBuilder)
 * against the fictitious household. Only the tools and the memory store are replaced.
 */
import { randomUUID } from 'node:crypto';
import type { AICompletionClient } from '../../apps/api/src/services/imports/RecipeExtractionService.js';
import { VoiceAgentService } from '../../apps/api/src/services/assistant/VoiceAgentService.js';
import { ToolRegistry } from '../../apps/api/src/services/assistant/ToolRegistry.js';
import { ToolHandlerRegistry, type ToolExecutionContext } from '../../apps/api/src/services/assistant/handlers/types.js';
import { ApplyWeekPlanInternalHandler } from '../../apps/api/src/services/assistant/handlers/weekPlan.js';
import { ConfirmationTokenSigner } from '../../apps/api/src/services/assistant/ConfirmationTokenSigner.js';
import { ContextBuilder } from '../../apps/api/src/services/assistant/ContextBuilder.js';
import { MemoryExtractor } from '../../apps/api/src/services/assistant/MemoryExtractor.js';
import type { ActionLogWriter } from '../../apps/api/src/services/assistant/ActionLogWriter.js';
import type { MemoryService } from '../../apps/api/src/services/assistant/MemoryService.js';
import type { AssistantModelConfig } from '../../apps/api/src/services/ai/ModelConfig.js';
import { expectsTeaching, type QualityCase } from './corpus.js';
import { CONVERSATION, MEMORIES, PROFILE, USER, memoryWrite, toolResult, selectHousehold } from './fixtures.js';

export interface ToolTrace { tool: string; args: Record<string, unknown>; result: unknown }
export interface CaseRun {
  id: string; category: string; prompt: string; history: QualityCase['history']; good: string;
  /** A « Le plus du chef » line is expected (corpus `expectsTeaching`). */
  teaches: boolean;
  /** What the person expects of writes (corpus `autonomy`); null when the case says nothing. */
  autonomy: 'propose' | 'act' | null;
  message: string; tools: ToolTrace[]; pending: string[];
  /** Writes the agent ran without a confirmation (low-risk tools), in call order. */
  executed: string[];
  /** Buttons shown under the reply (a proposed menu change, a « laquelle ? » answer). Older reports lack it. */
  choices?: string[];
  /** Memory writes of the turn, as « status:destination » (the production extractor is wired since 2026-12-08). */
  memory?: string[];
  latency_ms: number;
  /** Each provider call as « role:purpose », to see a rewrite or the advice role at work. */
  model_calls: number; model_purposes?: string[]; llm_usd: number | null; error: string | null;
}

export async function runCase(test: QualityCase, config: AssistantModelConfig, provider: AICompletionClient): Promise<CaseRun> {
  selectHousehold(test.household ?? 'quotidien', { menu: test.menu, shopping: test.shopping, prompt: test.prompt });
  const tools: ToolTrace[] = [];
  const registry = new ToolRegistry();
  const handlers = new ToolHandlerRegistry();
  for (const spec of registry.toOpenAITools()) {
    const tool = spec.function.name;
    handlers.register(tool, { execute: async (ctx, args) => {
      if (ctx.userId !== USER) throw new Error('WRONG_OWNER');
      const result = toolResult(tool, args as Record<string, unknown>);
      tools.push({ tool, args: args as Record<string, unknown>, result });
      return { result };
    } });
  }
  // Its preview reads no database: the bench shows what a week-plan confirmation would put on the menu.
  handlers.register('_apply_week_plan', new ApplyWeekPlanInternalHandler());
  const writer = { insertPlanned: async (input: Record<string, unknown>) => ({ id: randomUUID(), ...input }),
    markExecuted: async () => undefined, markFailed: async () => undefined, findByAudioSha: async () => null } as unknown as ActionLogWriter;
  const policy = { userId: USER, revision: 1, memoryEnabled: true, saveHistory: true, shareProfile: true, profileVersion: 1 };
  const messages = (test.history ?? []).map((turn, index) => ({ id: 'turn-' + index, role: turn.role, content: turn.content }));
  const memory = {
    readPolicySafe: async () => policy,
    getConversation: async () => ({ id: CONVERSATION, status: 'active' }),
    createConversation: async () => ({ id: CONVERSATION }),
    recordMessage: async () => undefined,
    modelMemories: async () => MEMORIES,
    modelArtifacts: async () => ({ summary: null, session: [], privateTerms: [], messages }),
    persistArtifact: async () => ({ claimed: false }), recordSummary: async () => undefined,
    // The production extractor runs on every turn (blind spots memoire.*, 2026-12-08): its writes are kept for the report.
    setSessionContext: async () => undefined,
    saveExtractedFact: async (_user: string, commandId: string, content: string) => memoryWrite(content, commandId),
  } as unknown as MemoryService;
  const contextBuilder = new ContextBuilder(memory, (async () => PROFILE) as unknown as ConstructorParameters<typeof ContextBuilder>[1]);
  const service = new VoiceAgentService(provider, { transcribe: async () => { throw new Error('VOICE_NOT_IN_BENCH'); } } as never, registry, handlers, writer,
    new ConfirmationTokenSigner('fictitious-quality-bench-secret-'.repeat(3)), { modelConfig: config, memoryService: memory, contextBuilder, memoryExtractor: new MemoryExtractor() });
  const ctx = { userId: USER, userClient: {}, adminClient: {}, productResolver: {} } as unknown as ToolExecutionContext;
  const base = { id: test.id, category: test.category, prompt: test.prompt, history: test.history, good: test.good, teaches: expectsTeaching(test), autonomy: test.autonomy ?? null };
  const started = Date.now();
  const executed = () => tools.map(trace => trace.tool).filter(tool => tool !== 'ask_clarification' && registry.get(tool).defaultRiskTier !== 'read');
  try {
    const response = await service.handleRequest({ source: 'text', text: test.prompt, userId: USER, clientRequestId: randomUUID(),
      ...(test.history?.length ? { conversationId: CONVERSATION } : {}) }, ctx);
    return { ...base, message: response.message, tools, executed: executed(), choices: (response.choices ?? []).map(choice => choice.label),
      memory: (response.memory_results ?? []).map(result => `${result.status}:${result.destination ?? 'memory'}`), pending: response.actions_pending.map(action => action.details?.length ? `${action.tool} (${action.details.join(' ; ')})` : action.tool),
      latency_ms: Date.now() - started, model_calls: response.model_receipt?.calls.length ?? 0,
      model_purposes: (response.model_receipt?.calls ?? []).map(call => `${call.role}:${call.purpose}`),
      llm_usd: response.model_receipt?.llm_usd ?? null, error: null };
  } catch (error) {
    return { ...base, message: '', tools, executed: executed(), pending: [], latency_ms: Date.now() - started, model_calls: 0, llm_usd: null,
      error: error instanceof Error ? error.message.slice(0, 120) : 'unknown' };
  }
}
