import { readFileSync } from 'node:fs';
import type { AssistantModelCatalog, AssistantRole } from '@smart/shared';

export interface RoleConfig {
  model: string; transport: 'chat_completions' | 'responses';
  effort?: 'none' | 'low'; maxOutputTokens: number; timeoutMs: number;
}
export interface ExtendedLimits { deadlineMs: number; maxUsd: number }
export interface AssistantModelConfig {
  version: string; preset: 'baseline' | 'luna' | 'luna-sol';
  roles: Record<AssistantRole, Readonly<RoleConfig>>;
  /**
   * `planning`: what a week plan may spend instead (PRP V11-07, D5); `advice`: what an advice question
   * written by the strongest model may reserve (owner decision, 2026-12-09). Every other request keeps the ordinary bounds.
   */
  limits: { maxCalls: number; maxTools: number; deadlineMs: number; maxUsd: number; planning: ExtendedLimits; advice: ExtendedLimits };
  activation: 'baseline' | 'benchmark_approved' | 'owner_adopted';
}
/**
 * What a live benchmark must show for a candidate to replace the baseline.
 * p95_ratio was 1.15 until 2026-11-08: the owner then accepted a slower
 * candidate (luna: p95 +49 %, about +1.4 s) for 100 % correct answers
 * against 92.5 % and an 11 times lower cost (docs/implementations/V10-03D.md).
 */
export const APPROVAL_CRITERIA = Object.freeze({ correct_rate: 0.95, critical_failures: 0, p95_ratio: 1.6, cost_per_success_ratio: 1 });

/** A week plan is one long answer (about 2 500 tokens measured on 2026-12-07): its role alone may exceed the ordinary bounds. */
const ROLE_BOUNDS = { maxOutputTokens: 2000, timeoutMs: 30000 };
const PLANNING_ROLE_BOUNDS = { maxOutputTokens: 4000, timeoutMs: 60000 };
const EXTENDED_LIMIT_BOUNDS = { deadlineMs: 120000, maxUsd: 1 };

export function benchmarkConfig(preset: AssistantModelConfig['preset']): AssistantModelConfig {
  const mini: RoleConfig = { model: 'gpt-4o-mini', transport: 'chat_completions', maxOutputTokens: 1500, timeoutMs: 20000 };
  const quality: RoleConfig = { ...mini, model: 'gpt-4o' };
  const luna: RoleConfig = { ...mini, model: 'gpt-6-luna', transport: 'responses', effort: 'none' };
  const sol: RoleConfig = { ...luna, model: 'gpt-6.1-sol', effort: 'low' };
  const current = preset === 'baseline' ? mini : luna;
  const config: AssistantModelConfig = {
    version: 'v10-03d-2026-10-11-r2:' + preset, preset,
    roles: { dialogue: { ...current }, culinary: { ...(preset === 'baseline' ? quality : preset === 'luna-sol' ? sol : luna) },
      summary: { ...current, maxOutputTokens: 320, timeoutMs: 5000 },
      // Photos: a recent model in every preset (cheaper and sharper on images than gpt-4o).
      vision: visionRole('gpt-6-luna'),
      // The same in every preset: measured on 2026-12-07, only this model writes a full week.
      planning: { ...sol, maxOutputTokens: 4000, timeoutMs: 60000 },
      // The same in every preset (owner decision, 2026-12-09): advice and know-how are written by the strongest
      // model. Its reasoning shares the output budget: 1 500 tokens once cut an answer mid-sentence on the bench.
      advice: { ...sol, maxOutputTokens: 2000, timeoutMs: 30000 } },
    // An advice turn reserves a byte as a token on the strongest model: a 50 kB prompt is about 0.13 USD before any answer.
    limits: { maxCalls: 4, maxTools: 6, deadlineMs: 45000, maxUsd: 0.15, planning: { deadlineMs: 90000, maxUsd: 0.4 }, advice: { deadlineMs: 60000, maxUsd: 0.6 } },
    activation: 'baseline',
  };
  return freezeConfig(config);
}
const VISION_MODELS = ['gpt-6-luna', 'gpt-6.1-sol'];
/** The image reservation (ModelInvocation) follows the patch-based image cost of these models. */
function visionRole(model: string): RoleConfig {
  if (!VISION_MODELS.includes(model)) throw new Error('ASSISTANT_VISION_MODEL_UNSUPPORTED');
  return { model, transport: 'responses', effort: model === 'gpt-6.1-sol' ? 'low' : 'none', maxOutputTokens: 1500, timeoutMs: 30000 };
}
export function freezeConfig(config: AssistantModelConfig): AssistantModelConfig {
  if (!VISION_MODELS.includes(config.roles.vision?.model)) throw new Error('ASSISTANT_VISION_MODEL_UNSUPPORTED');
  for (const [name, role] of Object.entries(config.roles)) {
    const bounds = name === 'planning' ? PLANNING_ROLE_BOUNDS : ROLE_BOUNDS;
    if (!['gpt-4o-mini','gpt-4o','gpt-6-luna','gpt-6.1-sol'].includes(role.model)) throw new Error('ASSISTANT_MODEL_UNSUPPORTED');
    if (role.model.startsWith('gpt-6') && (role.transport !== 'responses' || !role.effort)) throw new Error('ASSISTANT_MODEL_TRANSPORT_INCOMPATIBLE');
    if (role.model === 'gpt-6.1-sol' && role.effort !== 'low') throw new Error('ASSISTANT_MODEL_EFFORT_INCOMPATIBLE');
    if (role.model.startsWith('gpt-4o') && role.effort) throw new Error('ASSISTANT_MODEL_EFFORT_INCOMPATIBLE');
    if (!(Number.isInteger(role.maxOutputTokens) && role.maxOutputTokens > 0 && role.maxOutputTokens <= bounds.maxOutputTokens && Number.isInteger(role.timeoutMs) && role.timeoutMs > 0 && role.timeoutMs <= bounds.timeoutMs)) throw new Error('ASSISTANT_MODEL_INVALID_LIMITS');
    Object.freeze(role);
  }
  const { maxCalls, maxTools, deadlineMs, maxUsd, planning, advice } = config.limits;
  for (const extended of [planning, advice]) {
    if (!extended || !Number.isInteger(extended.deadlineMs) || extended.deadlineMs < deadlineMs || extended.deadlineMs > EXTENDED_LIMIT_BOUNDS.deadlineMs ||
      !(extended.maxUsd >= maxUsd && extended.maxUsd <= EXTENDED_LIMIT_BOUNDS.maxUsd)) throw new Error('ASSISTANT_MODEL_INVALID_LIMITS');
  }
  if (!Number.isInteger(maxCalls) || maxCalls < 1 || maxCalls > 6 || maxTools !== 6 || !Number.isInteger(deadlineMs) || deadlineMs < 1000 || deadlineMs > 60000 || !(maxUsd > 0 && maxUsd <= 1)) throw new Error('ASSISTANT_MODEL_INVALID_LIMITS');
  Object.freeze(planning); Object.freeze(advice); Object.freeze(config.roles); Object.freeze(config.limits); return Object.freeze(config);
}
/**
 * The assistant's models since 2026-11-08: gpt-6-luna for every role, adopted
 * for good by the owner after two live benchmarks (V10-03D). No approval file
 * and no expiry. `baseline` (gpt-4o-mini, gpt-4o for cooking) is only ever an
 * explicit choice. `luna-sol` stays a candidate: it needs a reviewed live
 * report of less than 30 days; refused or expired, the default is served and
 * the log says so, the API never stops for it.
 */
export const DEFAULT_PRESET = 'luna' satisfies AssistantModelConfig['preset'];

export function loadAssistantModelConfig(env: NodeJS.ProcessEnv = process.env): AssistantModelConfig {
  const config = loadPresetConfig(env);
  if (!env.ASSISTANT_VISION_MODEL) return config;
  return freezeConfig({ ...config, roles: { ...config.roles, vision: visionRole(env.ASSISTANT_VISION_MODEL) }, limits: { ...config.limits } });
}
function loadPresetConfig(env: NodeJS.ProcessEnv): AssistantModelConfig {
  const preset = env.ASSISTANT_MODEL_PRESET ?? DEFAULT_PRESET;
  if (!['baseline','luna','luna-sol'].includes(preset)) throw new Error('ASSISTANT_MODEL_PRESET_INVALID');
  const config = benchmarkConfig(preset as AssistantModelConfig['preset']);
  if (preset === 'baseline') return config;
  if (preset === DEFAULT_PRESET) return adoptedDefault();
  try {
    const report = JSON.parse(readFileSync(env.ASSISTANT_MODEL_APPROVAL_FILE ?? '', 'utf8'));
    const decision = report.decisions?.[preset];
    const age = Date.now() - Date.parse(report.finished_at);
    if (report.mode !== 'live' || report.environment !== 'local-fictitious' || report.corpus_version !== 'v10-03d-40-v1' ||
      report.configuration_versions?.[preset] !== config.version || report.scenario_count !== 40 || report.critical_count !== 12 || report.is_fictitious !== true ||
      decision?.decision !== 'adopt' || decision.completed_trials !== 120 || decision.critical_failures !== 0 ||
      !Number.isFinite(decision.correct_rate) || decision.correct_rate < 0.95 || decision.correct_rate > 1 || decision.latency_pass !== true || decision.cost_pass !== true ||
      decision.human_review?.status !== 'approved' || !decision.human_review.reviewer ||
      report.observed_cost_complete !== true || report.stop_reason !== null ||
      Object.values(config.roles).some(role => report.availability?.[role.model]?.accessible !== true) ||
      report.criteria?.correct_rate !== APPROVAL_CRITERIA.correct_rate || report.criteria?.critical_failures !== APPROVAL_CRITERIA.critical_failures ||
      report.criteria?.p95_ratio !== APPROVAL_CRITERIA.p95_ratio || report.criteria?.cost_per_success_ratio !== APPROVAL_CRITERIA.cost_per_success_ratio ||
      !Number.isFinite(age) || age < 0 || age > 30 * 86400000) throw new Error('unapproved');
    return freezeConfig({ ...config, roles: { ...config.roles }, limits: { ...config.limits }, activation: 'benchmark_approved' });
  } catch {
    console.error(`[assistant.models] ASSISTANT_MODEL_PRESET=${preset} needs a reviewed live benchmark of less than 30 days: serving ${DEFAULT_PRESET}.`);
    return adoptedDefault();
  }
}
function adoptedDefault(): AssistantModelConfig {
  const config = benchmarkConfig(DEFAULT_PRESET);
  return freezeConfig({ ...config, roles: { ...config.roles }, limits: { ...config.limits }, activation: 'owner_adopted' });
}
const observations = new Map<string, { model: string; at: string }>();
export function observeModel(config: AssistantModelConfig, role: AssistantRole, model: string) {
  if (model) observations.set(config.version + ':' + role + ':' + config.roles[role].model, { model, at: new Date().toISOString() });
}
export function modelCatalog(config: AssistantModelConfig, pricingVersion: string): AssistantModelCatalog {
  return { configuration_version: config.version, preset: config.preset, activation: config.activation,
    pricing_version: pricingVersion,
    limits: { max_calls: config.limits.maxCalls, max_tools: config.limits.maxTools, deadline_ms: config.limits.deadlineMs, max_usd: config.limits.maxUsd },
    roles: (Object.keys(config.roles) as AssistantRole[]).map(role => {
      const observation = observations.get(config.version + ':' + role + ':' + config.roles[role].model);
      return { role, model: config.roles[role].model,
      transport: config.roles[role].transport, effort: config.roles[role].effort ?? null,
      max_output_tokens: config.roles[role].maxOutputTokens, timeout_ms: config.roles[role].timeoutMs,
      last_served_model: observation?.model ?? null, last_verified_at: observation?.at ?? null,
      verification: observation ? 'observed_in_process' : 'not_observed' };
    }),
  };
}
