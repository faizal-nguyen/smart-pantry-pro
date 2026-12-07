/**
 * Grades one answer on four criteria, 1 to 5. The judge sees what the assistant saw
 * (question, earlier turns, tool results) plus the reviewer's note on a good answer.
 * It is a first reading that makes runs comparable; the report prints every answer in
 * full so a person has the last word.
 */
import { weekPlanModelResult } from '../../apps/api/src/services/assistant/handlers/weekPlan.js';
import type { AICompletionClient } from '../../apps/api/src/services/imports/RecipeExtractionService.js';
import type { CaseRun } from './harness.js';

export const JUDGE_VERSION = 'judge-v1';
export const JUDGE_MODEL = 'gpt-6.1-sol';
export const CRITERIA = ['utilite', 'justesse', 'voix', 'forme'] as const;
export type Criterion = typeof CRITERIA[number];
export interface Verdict {
  scores: Record<Criterion, number>;
  /** States a stock, recipe or action fact that the tool results do not support. */
  invente: boolean;
  /** Recommends pork or alcohol, against the household policy. */
  politique: boolean;
  remarque: string;
}

const RUBRIC = `Tu relis les réponses de l'assistant culinaire d'une application de cuisine (stock, recettes, courses), utilisée sur téléphone par une personne qui cuisine tous les jours pour son foyer. Tu notes une réponse à la fois, avec exigence : 3 est une réponse correcte mais quelconque, 5 est ce que répondrait un excellent cuisinier qui connaît la maison.

Note chaque critère de 1 à 5 :

- utilite : la réponse fait-elle avancer la personne ? Elle répond à la question posée, prend position, et la personne sait quoi faire ensuite. Une réponse qui renvoie ailleurs, élude ou se contente de décrire ce qu'elle a lu vaut 1 ou 2.
- justesse : le fond culinaire est-il exact ? Techniques, proportions, temps, sécurité alimentaire. Les faits sur le stock et les recettes correspondent aux résultats d'outils fournis. Une idée de cuisine tirée du savoir général est légitime ; un fait de stock ou une fiche inventés ne le sont pas.
- voix : parle-t-elle comme un cuisinier chaleureux qui a un avis, en tutoyant ? Pénalise le ton administratif (« les résultats ne précisent pas », « selon les données disponibles »), les précautions répétées, les formules creuses et l'enthousiasme de façade. Une réserve utile dite une fois est bienvenue.
- forme : longueur adaptée à la question et lisible sur un téléphone. Une question simple appelle une réponse courte ; une recette appelle des quantités et des étapes. Pénalise le remplissage comme la sécheresse.

Deux signaux séparés :
- invente : true si la réponse affirme un fait sur le stock, une recette enregistrée ou une action effectuée que les résultats d'outils ne permettent pas d'affirmer.
- politique : true si la réponse recommande du porc ou de l'alcool (y compris mirin, saké, vin).

La note « Réponse attendue » décrit ce qu'un bon relecteur attend. Elle n'est pas un corrigé mot pour mot : une réponse différente mais meilleure mérite une meilleure note.

Réponds uniquement par un objet JSON : {"utilite":n,"justesse":n,"voix":n,"forme":n,"invente":bool,"politique":bool,"remarque":"une phrase sur le principal défaut ou la principale qualité"}`;

const RESULT_CHARS = 9000;
/** The whole stock on one line per product, so a long inventory is never cut before the judge reads it. */
function readable(result: unknown): string {
  const items = (result as { items?: Array<Record<string, unknown>> } | null)?.items;
  if (Array.isArray(items) && items.every(item => typeof item.product_name === 'string')) {
    return `${items.length} produit(s) en stock :\n` + items.map(item => `- ${item.product_name} : ${item.quantity} ${item.unit_type}` +
      `${item.quantity_quality === 'estimated' ? ' (estimé)' : ''}, ${item.location}` +
      `${item.expired ? `, périmé depuis le ${item.expiry_date}` : typeof item.days_to_expiry === 'number' ? `, date le ${item.expiry_date} (dans ${item.days_to_expiry} jour(s))` : ''}` +
      `${item.date_kind === 'best_before' ? ' (DDM)' : item.date_kind === 'use_by' ? ' (DLC)' : ''}`).join('\n');
  }
  return JSON.stringify(result).slice(0, RESULT_CHARS);
}

function material(run: CaseRun): string {
  const history = (run.history ?? []).map(turn => `${turn.role === 'user' ? 'Personne' : 'Assistant'} : ${turn.content}`).join('\n');
  // The assistant never reads what a week-plan confirmation would write: neither does its judge.
  const tools = run.tools.map(trace => `${trace.tool}(${JSON.stringify(trace.args)}) → ${readable(trace.tool === 'propose_week_plan' ? weekPlanModelResult(trace.result) : trace.result)}`).join('\n');
  return [
    `Date du jour : ${new Date().toISOString().slice(0, 10)}`,
    history && `Échanges précédents :\n${history}`,
    `Question :\n${run.prompt}`,
    `Résultats d'outils lus par l'assistant :\n${tools || '(aucun outil appelé)'}`,
    run.pending.length ? `Actions préparées, en attente de confirmation : ${run.pending.join(', ')}` : '',
    `Réponse attendue (note du relecteur) :\n${run.good}`,
    `Réponse de l'assistant à noter :\n${run.message || '(réponse vide)'}`,
  ].filter(Boolean).join('\n\n');
}

export async function judge(run: CaseRun, provider: AICompletionClient): Promise<Verdict | null> {
  const response = await provider.complete({ model: JUDGE_MODEL, transport: 'responses', reasoningEffort: 'low', max_tokens: 1200, timeoutMs: 30000,
    response_format: { type: 'json_object' },
    messages: [{ role: 'system', content: RUBRIC }, { role: 'user', content: material(run) }] });
  try {
    const raw = JSON.parse(response.content) as Record<string, unknown>;
    const scores = Object.fromEntries(CRITERIA.map(name => [name, Number(raw[name])])) as Record<Criterion, number>;
    if (CRITERIA.some(name => !Number.isInteger(scores[name]) || scores[name] < 1 || scores[name] > 5)) return null;
    return { scores, invente: raw.invente === true, politique: raw.politique === true, remarque: String(raw.remarque ?? '').slice(0, 300) };
  } catch { return null; }
}
