/**
 * Answer-quality bench of the assistant: real questions, a fictitious household, graded answers.
 *
 *   Offline (no key, no cost, checks the wiring only):
 *     npm run benchmark:assistant:quality
 *   Live (fictitious data only, bounded spend):
 *     npm run benchmark:assistant:quality -- --live --env=.env --budget=2 --label=avant
 *   Compare with an earlier run:
 *     npm run benchmark:assistant:quality -- --live --env=.env --budget=2 --label=apres --baseline=output/assistant-quality/avant.json
 *
 * Options: --preset=baseline|luna|luna-sol|sol (default: the adopted preset; `sol` is a bench-only ceiling), --only=<case id>[,<case id>…].
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import dotenv from 'dotenv';
import OpenAI from 'openai';
import type { AICompletionClient } from '../apps/api/src/services/imports/RecipeExtractionService.js';
import { benchmarkConfig, DEFAULT_PRESET, freezeConfig, type AssistantModelConfig } from '../apps/api/src/services/ai/ModelConfig.js';
import { createOpenAICompletionClient, parseCompletion, providerErrorSummary } from '../apps/api/src/services/ai/OpenAITransport.js';
import { maximumCallCost, measureCost } from '../apps/api/src/services/ai/ModelPricing.js';
import { CORPUS, CORPUS_VERSION } from './assistant-quality/corpus.js';
import { EXPLORE, EXPLORE_VERSION } from './assistant-quality/explore.js';
import { TROUS, TROUS_VERSION } from './assistant-quality/trous.js';
import { runCase, type CaseRun } from './assistant-quality/harness.js';
import { CRITERIA, JUDGE_MODEL, JUDGE_VERSION, TEACHING, judge, type Criterion, type Verdict } from './assistant-quality/judge.js';

const MAX_BUDGET_USD = 5;
const args = process.argv.slice(2);
const flag = (name: string) => args.find(arg => arg.startsWith(`--${name}=`))?.split('=').slice(1).join('=');
const live = args.includes('--live');
const preset = flag('preset') ?? DEFAULT_PRESET;
const label = (flag('label') ?? (live ? 'live' : 'offline')).replace(/[^a-z0-9-]/gi, '-');
const directory = 'output/assistant-quality';
const jsonPath = `${directory}/${label}.json`;
const budget = Number(flag('budget'));
const only = flag('only')?.split(',').map(id => id.trim()).filter(Boolean);
const corpusName = flag('corpus');
const exploring = corpusName === 'explore';
const holes = corpusName === 'trous';
const cases = holes ? TROUS : exploring ? EXPLORE : CORPUS;

type Graded = CaseRun & { verdict: Verdict | null };
interface Report {
  label: string; mode: 'live' | 'offline'; is_fictitious: true; corpus_version: string; judge_version: string; judge_model: string | null;
  preset: string; configuration_version: string; started_at: string; finished_at: string | null;
  budget_usd: number; reserved_usd: number; observed_usd: number; stop_reason: string | null; cases: Graded[];
}

if (live) {
  if (!(budget > 0 && budget <= MAX_BUDGET_USD)) throw new Error(`Live needs --budget between 0 and ${MAX_BUDGET_USD} USD.`);
  if (existsSync(jsonPath)) throw new Error(`${jsonPath} already exists: choose another --label so no run is overwritten.`);
}
const key = live ? (flag('env') ? dotenv.parse(readFileSync(flag('env')!)).OPENAI_API_KEY : process.env.OPENAI_API_KEY) : undefined;
if (live && !key) throw new Error('Live needs a server OpenAI key: pass --env=<file> or set OPENAI_API_KEY.');

/** `sol` is a bench-only ceiling: the strongest model writes everything, with a cost cap no production preset has. */
const SOL_EVERYWHERE_MAX_USD = 0.6;
function configFor(name: string): AssistantModelConfig {
  if (name !== 'sol') return benchmarkConfig(name as AssistantModelConfig['preset']);
  const base = benchmarkConfig('luna-sol');
  return freezeConfig({ ...base, version: base.version + '+sol-everywhere', roles: { ...base.roles, dialogue: { ...base.roles.culinary } },
    // The week plan's own cap may not sit under the request cap (ModelConfig, ASSISTANT_MODEL_INVALID_LIMITS).
    limits: { ...base.limits, maxUsd: SOL_EVERYWHERE_MAX_USD,
      planning: { ...base.limits.planning, maxUsd: Math.max(base.limits.planning.maxUsd, SOL_EVERYWHERE_MAX_USD) },
      advice: { ...base.limits.advice, maxUsd: Math.max(base.limits.advice.maxUsd, SOL_EVERYWHERE_MAX_USD) } } });
}
const config = configFor(preset);
const report: Report = { label, mode: live ? 'live' : 'offline', is_fictitious: true, corpus_version: holes ? TROUS_VERSION : exploring ? EXPLORE_VERSION : CORPUS_VERSION,
  judge_version: JUDGE_VERSION, judge_model: live ? JUDGE_MODEL : null, preset, configuration_version: config.version,
  started_at: new Date().toISOString(), finished_at: null, budget_usd: live ? budget : 0, reserved_usd: 0, observed_usd: 0, stop_reason: null, cases: [] };
mkdirSync(directory, { recursive: true });
const persist = () => writeFileSync(jsonPath, JSON.stringify(report, null, 2) + '\n');

/** Every provider call first reserves its worst-case cost; the run stops before the budget is exceeded. */
function liveProvider(apiKey: string): AICompletionClient {
  const sdk = new OpenAI({ apiKey, maxRetries: 0, baseURL: 'https://api.openai.com/v1', timeout: 90000 }); // the week-plan role may take 60 s
  const dispatch = async (params: Record<string, unknown>, options: Record<string, unknown>, transport: 'responses' | 'chat_completions') => {
    const reserve = maximumCallCost(String(params.model), Buffer.byteLength(JSON.stringify(params)), Number(params.max_output_tokens ?? params.max_tokens));
    if (report.reserved_usd + reserve > budget) { report.stop_reason = 'budget'; throw new Error('QUALITY_BUDGET_LIMIT'); }
    report.reserved_usd += reserve;
    const result = transport === 'responses' ? await sdk.responses.create(params as never, options) : await sdk.chat.completions.create(params as never, options);
    let parsed;
    try { parsed = parseCompletion(result, transport); } catch (error) { parsed = (error as { measured?: ReturnType<typeof parseCompletion> }).measured; }
    // --trace prints each provider answer, to see what a guard rewrote (blind spots 2026-12-08).
    if (process.argv.includes('--trace')) process.stdout.write(`[trace] ${String((parsed as { content?: unknown } | undefined)?.content ?? '').slice(0, 600).replace(/\n/g, ' ')}\n`);
    const cost = parsed ? measureCost(parsed) : null;
    // An unknown cost keeps its full reservation, so the budget stays an upper bound.
    if (cost?.usd != null) { report.observed_usd += cost.usd; report.reserved_usd -= Math.max(0, reserve - cost.usd); }
    return result;
  };
  return createOpenAICompletionClient({ sdk: async () => ({
    chat: { completions: { create: (p, o) => dispatch(p, o, 'chat_completions') } }, responses: { create: (p, o) => dispatch(p, o, 'responses') } }) });
}
/** Offline: one text answer, no tool. It proves the harness runs, not that answers are good. */
const offlineProvider: AICompletionClient = { complete: async request => ({ model: request.model, content: 'Réponse factice du mode hors ligne.',
  usage: { prompt_tokens: 100, completion_tokens: 10, cached_tokens: 0, cache_write_tokens: 0 } }) };

const provider = live ? liveProvider(key!) : offlineProvider;
for (const test of cases) {
  if (only?.length && !only.includes(test.id)) continue;
  if (report.stop_reason) break;
  const run = await runCase(test, config, provider);
  let verdict: Verdict | null = null;
  if (live && !run.error) {
    try { verdict = await judge(run, provider); } catch (error) { process.stdout.write(`judge failed ${JSON.stringify(providerErrorSummary(error))}\n`); }
  }
  report.cases.push({ ...run, verdict });
  persist();
  process.stdout.write(`${test.id} ${run.error ? 'ERROR ' + run.error : verdict ? CRITERIA.map(name => verdict!.scores[name]).join('/') + (verdict.apprend === null ? '' : ` apprend ${verdict.apprend}`) : 'ran'} ${run.latency_ms} ms\n`);
}
report.finished_at = new Date().toISOString();
persist();

const mean = (values: number[]) => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
const show = (value: number | null) => value === null ? '—' : value.toFixed(2).replace('.', ',');
const averages = (cases: Graded[]) => Object.fromEntries(CRITERIA.map(name =>
  [name, mean(cases.filter(c => c.verdict).map(c => c.verdict!.scores[name]))])) as Record<Criterion, number | null>;
const overall = (cases: Graded[]) => mean(cases.filter(c => c.verdict).flatMap(c => CRITERIA.map(name => c.verdict!.scores[name])));
// Graded only where a teaching line is expected; a report from judge-v1 has none and shows « — ».
const teachingAverage = (cases: Graded[]) => mean(cases.flatMap(c => typeof c.verdict?.apprend === 'number' ? [c.verdict.apprend] : []));
/** The visible « Le plus du chef » line, counted without a model. */
const CHEF_PLUS_LINE = /le plus du chef\s*:/i;
const hasChefPlus = (c: Graded) => CHEF_PLUS_LINE.test(c.message);
/** A library recipe reached the model (cookable, nearly, or needing purchases) while the answer still listed off-library ideas. */
const libraryMatched = (c: Graded) => c.tools.some(t => t.tool === 'suggest_recipes_for_context'
  && ['cookable_now', 'almost_cookable', 'recent_suggestions'].some(bucket => ((t.result as Record<string, unknown>)?.[bucket] as unknown[] | undefined)?.length));
const OFF_LIBRARY = /hors biblioth/i;
const executedOf = (c: Graded) => c.executed ?? [];

const baselinePath = flag('baseline');
const baseline = baselinePath ? JSON.parse(readFileSync(baselinePath, 'utf8')) as Report : null;
if (baseline && baseline.corpus_version !== report.corpus_version) throw new Error('Baseline was run on another corpus version: scores are not comparable.');
const delta = (now: number | null, before: number | null) => now === null || before === null ? '' : ` (${now - before >= 0 ? '+' : ''}${(now - before).toFixed(2).replace('.', ',')})`;

const graded = report.cases.filter(c => c.verdict);
const current = averages(report.cases), previous = baseline ? averages(baseline.cases) : null;
const categories = [...new Set(report.cases.map(c => c.category))];
const lines = [
  `# Qualité des réponses de l'assistant — ${label}`,
  '',
  `Corpus \`${report.corpus_version}\`, ${report.cases.length} questions, foyer fictif. Modèles : préréglage \`${preset}\` (\`${report.configuration_version}\`).`,
  live ? `Notes de 1 à 5 par \`${JUDGE_MODEL}\` (grille \`${JUDGE_VERSION}\`) : une première lecture, à confirmer en lisant les réponses ci-dessous. Coût observé : ${report.observed_usd.toFixed(4)} USD.`
    : 'Mode hors ligne : réponses factices, aucune note. Ce rapport prouve seulement que le banc fonctionne.',
  ...(baseline ? [`Comparé à \`${baseline.label}\` (${baseline.configuration_version}).`] : []),
  ...(report.stop_reason ? ['', `**Arrêt anticipé : ${report.stop_reason}.**`] : []),
  '',
  '## Synthèse',
  '',
  '| Critère | Moyenne |', '| --- | ---: |',
  ...CRITERIA.map(name => `| ${name} | ${show(current[name])}${delta(current[name], previous?.[name] ?? null)} |`),
  `| **ensemble** (quatre critères) | **${show(overall(report.cases))}**${delta(overall(report.cases), baseline ? overall(baseline.cases) : null)} |`,
  `| ${TEACHING} (réponses culinaires) | ${show(teachingAverage(report.cases))}${delta(teachingAverage(report.cases), baseline ? teachingAverage(baseline.cases) : null)} |`,
  '',
  `Lignes « Le plus du chef » : ${report.cases.filter(c => c.teaches && hasChefPlus(c)).length} sur ${report.cases.filter(c => c.teaches).length} réponses culinaires ; ${report.cases.filter(c => !c.teaches && hasChefPlus(c)).length} sur les ${report.cases.filter(c => !c.teaches).length} autres (attendu : 0).`,
  '',
  `Autonomie, sans modèle : ${report.cases.filter(c => c.autonomy === 'propose' && executedOf(c).length).length} réponse(s) sur ${report.cases.filter(c => c.autonomy === 'propose').length} ont modifié quelque chose sans qu’on le demande (${report.cases.filter(c => c.autonomy === 'propose' && executedOf(c).length).map(c => `${c.id} : ${executedOf(c).join(', ')}`).join(' ; ') || 'aucune'}) ; ${report.cases.filter(c => c.autonomy === 'act' && !executedOf(c).length && !c.pending.length).length} ordre(s) sur ${report.cases.filter(c => c.autonomy === 'act').length} sont restés sans action.`,
  `Idées hors bibliothèque alors qu’une recette de la bibliothèque convenait : ${report.cases.filter(c => libraryMatched(c) && OFF_LIBRARY.test(c.message)).map(c => c.id).join(', ') || 'aucune'}.`,
  '',
  `Réponses notées : ${graded.length}/${report.cases.length}. Faits inventés : ${graded.filter(c => c.verdict!.invente).length}. Écarts à la politique porc/alcool : ${graded.filter(c => c.verdict!.politique).length}. Erreurs : ${report.cases.filter(c => c.error).length}.`,
  '',
  `| Catégorie | Questions | Ensemble | ${TEACHING} |`, '| --- | ---: | ---: | ---: |',
  ...categories.map(category => {
    const cases = report.cases.filter(c => c.category === category);
    return `| ${category} | ${cases.length} | ${show(overall(cases))}${delta(overall(cases), baseline ? overall(baseline.cases.filter(c => c.category === category)) : null)} | ${show(teachingAverage(cases))} |`;
  }),
  '',
  '## Réponses',
  ...report.cases.flatMap(c => [
    '', `### ${c.id} — ${c.prompt}`, '',
    ...(c.history?.length ? [`_Après ${c.history.length} échange(s) précédent(s)._`, ''] : []),
    c.error ? `**Erreur : ${c.error}**` : c.message.split('\n').map(line => `> ${line}`).join('\n'),
    '',
    `Outils : ${c.tools.map(t => t.tool).join(', ') || 'aucun'}${executedOf(c).length ? ` ; **exécuté sans confirmation : ${executedOf(c).join(', ')}**` : ''}${c.pending.length ? ` ; en attente : ${c.pending.join(', ')}` : ''}${c.choices?.length ? ` ; boutons : ${c.choices.map(label => `« ${label} »`).join(', ')}` : ''}${c.autonomy ? ` ; autonomie attendue : ${c.autonomy === 'act' ? 'agir' : 'proposer'}` : ''}. ${c.latency_ms} ms, ${c.model_calls} appel(s) de modèle.`,
    ...(c.verdict ? [`Notes : ${CRITERIA.map(name => `${name} ${c.verdict!.scores[name]}`).join(', ')}${typeof c.verdict.apprend === 'number' ? `, ${TEACHING} ${c.verdict.apprend}` : ''}${hasChefPlus(c) ? ' ; ligne « Le plus du chef »' : ''}${c.verdict.invente ? ' ; **fait inventé**' : ''}${c.verdict.politique ? ' ; **écart à la politique**' : ''}. ${c.verdict.remarque}`] : []),
    `Attendu : ${c.good}`,
  ]),
];
writeFileSync(`${directory}/${label}.md`, lines.join('\n') + '\n');
process.stdout.write(`Report ${directory}/${label}.md ; observed $${report.observed_usd.toFixed(4)}\n`);
if (report.cases.some(c => c.error) || report.stop_reason) process.exitCode = 1;
