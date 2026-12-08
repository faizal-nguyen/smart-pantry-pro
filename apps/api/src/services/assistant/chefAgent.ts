/**
 * PRP-239 PR4 — Chef agent helpers.
 *
 * Extracted from VoiceAgentService so the same logic can be reused by
 * the streaming route (`/api/assistant/text/stream`) without duplicating
 * the policy-aware prompt + post-check.
 *
 * All exports here are pure. Easy to unit-test (no LLM call, no DB).
 */
import { negatedAt } from './exclusionGuard.js';
import { recipePolicySanitizer } from '../recipeQuality/RecipePolicySanitizer.js';
import type { PolicyViolation } from '../recipeQuality/policyTypes.js';
import { CHEF_PLUS_REMINDER, VOICE_REMINDER } from './assistantVoice.js';

/**
 * Tool names that trigger chef-mode escalation on round-2 synthesis
 * AND the detectOnly post-check on the final message.
 *
 * - `find_recipes_using_ingredient` — ingredient-centric ("recettes au saumon")
 * - `suggest_recipes_for_context`   — open ("que cuisiner ce soir")
 * - `search_recipes`                — by-name ("la recette du Bibimbap")
 * - `find_cookable_recipes`         — inventory-driven cookability
 * - `read_recent_recipes`           — "tu m'as déjà proposé quoi ?"
 *                                     Returns recipe descriptions that
 *                                     the LLM tends to echo verbatim,
 *                                     so the post-check must cover this
 *                                     surface. QA suite caught a
 *                                     pork-belly leak that bypassed
 *                                     chefMode without this entry.
 *
 * Anything else (shopping list, inventory ack, conversational) keeps
 * the gpt-4o-mini single-pass behaviour from PRP-224.
 */
export const RECIPE_TOOL_NAMES = new Set<string>([
  'search_web_recipes',
  'read_recipe',
  'find_recipes_using_ingredient',
  'suggest_recipes_for_context',
  'search_recipes',
  'find_cookable_recipes',
  'read_recent_recipes',
]);

export function isRecipeTool(toolName: string): boolean {
  return RECIPE_TOOL_NAMES.has(toolName);
}

function culinaryText(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[’']/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Minutes written in words, as people say them (« J’ai dix minutes », angles morts contrainte.02, 2026-12-08). */
const MINUTE_WORDS: Readonly<Record<string, number>> = {
  cinq: 5, dix: 10, quinze: 15, vingt: 20, 'vingt cinq': 25, trente: 30, 'quarante cinq': 45,
};
const DURATION = `(?:\\d{1,3}\\s*(?:minutes?|mins?)|(?:${Object.keys(MINUTE_WORDS).sort((a, b) => b.length - a.length).join('|')})\\s+(?:minutes?|mins?)|(?:une )?demi heure|(?:un|trois) quarts? d heure)`;
/** « J’ai dix minutes », « il me reste un quart d’heure »: the time on hand for a meal now. */
const TIME_ON_HAND = new RegExp(`\\b(?:j ai|on a|nous avons|il (?:me|nous) reste)\\s+(?:(?:que|seulement|juste|a peine|moins de)\\s+)?${DURATION}\\b`, 'u');

/** A meal to improvise now is not a request to browse saved recipe cards. */
export function isStockMealRequest(text: string): boolean {
  const value = culinaryText(text);
  // Named-dish instructions, requested links, and stock/recipe writes keep their normal tools.
  if (/\b(ajout|achete|supprim|retir|planifi|enregistr|consomm|jete|cuisine hier|ai cuisine|ai mange|manqu|lien|https?|bienfait|tisane|saison)/u.test(value) ||
      /(?:la recette (?:de|du)|comment (?:faire|preparer)|parmi (?:mes|les|nos) recettes)/u.test(value)) return false;
  const hungry = /(?:j ai|on a|nous avons).{0,25}(?:faim|la dalle)|(?:manger|repas) (?:maintenant|tout de suite)/u.test(value);
  const meal = hungry || /(?:quoi|que).{0,35}(?:manger|cuisiner|faire)|(?:propos|idee).{0,35}(?:manger|repas|plat)|plusieurs idees/u.test(value);
  const stock = /stock|frigo|placard|ce qu[ei] (?:j ai|on a)|ce que je possede/u.test(value);
  const improvise = /sans (?:(?:penser|suivre|chercher).{0,20})?(?:recette|bibliotheque)|ne te base pas (?:force|uniquement|seulement)|pas (?:force|uniquement|seulement).{0,20}recette/u.test(value);
  return (meal || (stock && improvise)) && (hungry || stock || improvise);
}

const GUEST_COUNT = '(?:[3-9]|[12]\\d|30|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze)';
const GUEST_MEAL = new RegExp(`\\b(?:je recois|on recoit|nous recevons|invites?|convives|on sera (?:a )?${GUEST_COUNT}|pour ${GUEST_COUNT} (?:personnes|pers|couverts)|(?:des|mes|nos|${GUEST_COUNT}) amis)\\b`, 'u');

/** « Je reçois quatre amis samedi, on sera six »: a meal for guests, a menu to compose rather than a slot to fill. */
export function isGuestMeal(text: string): boolean {
  return GUEST_MEAL.test(culinaryText(text));
}

/** A meal question can use pantry evidence and still look for a saved recipe. */
export function isPantryRecipeRequest(text: string, previousUserMessage = ''): boolean {
  const value = culinaryText(text);
  if (/\b(?:ajout(?:e|er|es|ez)|achete(?:r|z)|supprim(?:e|er|ez)|retir(?:e|er|ez)|planifi(?:e|er|ez)|enregistr(?:e|er|ez)|consomm(?:e|er|ez)|jet(?:e|er|ez)|marqu(?:e|er|ez)|coch(?:e|er|ez))\b/u.test(value) ||
      /(?:^|[,.!?]|\bet\b)\s*achete\b/u.test(value) ||
      /\b(?:au menu|sur (?:ma|la) liste|ai (?:cuisine|mange|utilise|jete)|manque(?:nt|rait)?|liens?|internet|web|en ligne|https?|bienfaits?|tisanes?|saisons?)\b/u.test(value) ||
      /(?:\bla recette (?:de|du|des)\b|\bla recette d |\bcomment (?:faire|preparer)\b)/u.test(value)) return false;
  const libraryOnly = /\bparmi (?:mes|nos|les) recettes\b|\b(?:dans|parmi) (?:ma|notre|la) bibliotheque\b/u.test(value) &&
    !/\b(?:ou autres?|hors bibliotheque|idee maison)\b/u.test(value);
  if (libraryOnly) return false;
  // « J’ai dix minutes » asks for a meal that fits now: the stock and the library answer it, under
  // the time limit (contrainte.02 got 20-minute pasta from the recent recipes, which have no time filter).
  if (TIME_ON_HAND.test(value.replace(/-/g, ' '))) return true;
  const meal = /\b(?:recettes?|cuisiner|cuisine|repas|plats?|idees?|manger)\b/u;
  const ownIngredients = /\b(?:stock|frigo|placard|mes ingredients|ce qu[ei] j ai|ingredients que j ai achete\w*)\b/u.test(value);
  if (meal.test(value) && (ownIngredients || /\bavec\s+[a-z]/u.test(value))) return true;
  // Keep the cuisine and other meal constraints from the authorised thread
  // when the next user message only names the ingredients to use.
  return /^avec\s+[a-z]/u.test(value) &&
    (ownIngredients || meal.test(culinaryText(previousUserMessage)));
}

/** Only a successful, explicitly empty discovery warrants a stock-based fallback. */
export function emptyRecipeDiscovery(tool:string,result:unknown):boolean {
  if (!RECIPE_TOOL_NAMES.has(tool) || tool==='read_recent_recipes' || !result || typeof result!=='object') return false;
  const value=result as Record<string,unknown>;
  if (Array.isArray(value.recipes)) return value.recipes.length===0;
  return ['cookable_now','almost_cookable','verify_suggestions','excluded_suggestions','recent_suggestions']
    .every(key=>Array.isArray(value[key]) && (value[key] as unknown[]).length===0);
}

/** The time the person gives for the meal, in figures or in words (« dix minutes », « une demi-heure »). */
export function stockMealTimeLimit(text: string): number | null {
  const found = new RegExp(`\\b${DURATION}\\b`, 'u').exec(culinaryText(text).replace(/-/g, ' '))?.[0];
  if (!found) return null;
  if (/^\d/u.test(found)) return Number.parseInt(found, 10) || null;
  if (found.includes('demi heure')) return 30;
  if (found.includes('quart')) return found.startsWith('trois') ? 45 : 15;
  return MINUTE_WORDS[found.replace(/\s+(?:minutes?|mins?)$/u, '')] ?? null;
}

/** A library lookup never searches beyond the time the person gave; a shorter time the model chose stays. */
export function withTimeLimit<T extends Record<string, unknown>>(args: T, limit: number): T & { max_prep_time: number } {
  const asked = typeof args.max_prep_time === 'number' ? args.max_prep_time : limit;
  return { ...args, max_prep_time: Math.min(asked, limit) };
}

/**
 * System prompt addendum injected on round-2 synthesis whenever a
 * recipe tool fired. PRP §10.3 + §10.4: the chef pass must see the
 * policy (zero porc, zero alcool), the V1 stance on off-DB ideas
 * (≤ 2, labelled, not actionable), and the structured response shape.
 *
 * Kept as a function (not a const) so future hooks like per-user
 * allergies / preferences can be threaded through cleanly when the
 * chef_suggest_off_db user setting lands.
 */

export function chefSystemPrompt(stockMeal = false, timeLimit: number | null = null, pantryRecipes = false): string {
  const ideaCount = timeLimit ? '1 à 2' : '2 à 3';
  return [
    'RÔLE — Chef culinaire : la bibliothèque est une source, pas une limite.',
    '',
    'POLITIQUE STRICTE — non-négociable :',
    '- Zéro porc et dérivés (jambon, bacon, lardons, chorizo, pancetta, nduja, etc.).',
    '- Zéro alcool (mirin, saké, vin, sherry, bière, etc.).',
    '- Respecte les contraintes vérifiées du résultat. N’annonce pas une recette compatible si elle a été écartée ou si sa composition reste à vérifier.',
    '',
    ...(stockMeal || pantryRecipes ? [
      'PRIORITÉ — REPAS À IMPROVISER AVEC LE STOCK LU :',
      'Utilise le résultat réussi de read_inventory de ce tour. Reprends la cuisine et les contraintes de ce repas établies dans le fil. Le dernier message précise ou remplace ces choix.',
      ...(stockMeal ? [
        'La demande porte sur ce que la personne peut manger maintenant, sans se limiter à sa bibliothèque.',
        `Propose directement ${ideaCount} idées différentes de repas complets, sous le titre Idées chef hors bibliothèque. Commence par ton choix, celui que tu ferais ce soir, et dis pourquoi en quelques mots.`,
      ] : [
        'Commence par le meilleur repas faisable avec les ingrédients demandés, que ce soit une fiche pertinente et prête ou une idée maison.',
        'Si les seules fiches demandent des achats, sont des accompagnements ou correspondent mal, donne en premier une idée maison détaillée. Présente une seconde idée seulement si elle diffère par le plat ou la technique.',
        'Affirme avoir consulté la bibliothèque uniquement si une recherche de ce tour a réussi.',
      ]),
      ...(timeLimit ? [`Maximum ${timeLimit} min au total (découpe, chauffe et cuisson). Écarte toute idée qui ne tient qu’avec un ingrédient déjà cuit, décongelé ou à cuisson rapide sans preuve. Mieux vaut une seule idée qui tient le délai.`] : []),
      'Pour ton choix : nom, nombre de portions, durée réaliste, ingrédients avec les quantités nécessaires et 2 à 3 gestes concrets dans l’ordre. Pour les autres idées : nom, durée et ingrédients clés en une à deux lignes, sauf si la personne demande le détail. Les quantités de recette proposées ne sont pas une mesure du stock.',
      'Pour un produit congelé, précise à partir de quel état tu comptes la durée. Si tu ajoutes une garniture non confirmée dans le stock, indique qu’elle est facultative.',
      'Aucun achat obligatoire : utilise uniquement les aliments du stock lu ou ceux que la personne confirme posséder dans sa demande. Une substitution culinaire (huile de tournesol pour huile neutre, par exemple) est une adaptation annoncée, pas une nouvelle preuve de stock.',
      'Ne présente pas une sauce ou un accompagnement isolé comme un repas complet. Associe-le à un féculent ou à un autre élément du stock et compte sa préparation dans le temps annoncé.',
      'Lis location, expired, conservation_review_required et les unités : du poulet au congélateur ne devient pas un repas minute, du riz cru ne devient pas du riz déjà cuit. Ne propose pas un lot expiré ou dont la conservation doit être vérifiée comme utilisable sans réserve.',
      'Reprends le nom du produit choisi et sa forme attestée, y compris dans les étapes. « Nouilles fraîches Lamian » restent fraîches, jamais des nouilles sèches. Si le nom dit seulement « Nouilles Lamian », garde ce nom et suis le paquet ; ne devine ni la forme ni le poids d’un sachet.',
      'stock_names établit une présence, pas une quantité suffisante. Si details_complete=false, les détails omis restent inconnus. Regroupe les vérifications utiles en une seule phrase finale, sans remplacer les idées par une liste d’incertitudes.',
      'Si read_inventory échoue ou ne fournit aucun aliment utilisable, explique ce résultat précis sans inventer de repas vérifié. Ne reviens pas aux recettes de la bibliothèque demandant des achats.',
    ] : [
      "PRIORITÉ — BDD d'abord :",
      '1. Choisis 1 à 3 recettes pertinentes si le résultat en contient. Commence par ton meilleur choix et explique pourquoi. Cite le `name` exact ; ne répète pas le classement technique.',
      "2. Pour chaque recette : 2-3 lignes max indiquant POURQUOI elle matche la demande / l'inventaire.",
      '3. Mentionne brièvement les ingrédients manquants ou substitutions utiles (issus du tool).',
    ]),
    'Dans missing, seuls needs_purchase=true établissent un achat à prévoir. Si needs_purchase=false, indique une vérification de quantité ou d’unité, sans déclarer le produit absent. Si missing_complete=false, la liste est partielle. Les ingrédients facultatifs restent facultatifs.',
    'Pour un objectif léger ou protéiné, seuls les candidats dont goal_evidence.status=documented répondent au critère indiqué. unknown ou not_met ne le satisfont pas : explique la limite ou propose un complément clairement annoncé comme adaptation. Léger signifie ici comparaison de l’énergie par portion, pas certification healthy. Équilibre aussi légumes, protéines et accompagnement.',
    ...(!pantryRecipes ? ['Pour une cuisine ou un type de plat demandé, privilégie les candidats pertinents : n’ajoute pas automatiquement des idées hors bibliothèque. Les idées de repli demandent une lecture de stock pour être présentées comme adaptées à ce stock.'] : []),
    '',
    'Une réserve sur des quantités estimées se dit une fois pour toute la réponse, jamais recette par recette. Une donnée absente (nutrition, durée) ne se mentionne que si la demande portait dessus ; des calories demandées s’estiment alors à partir des quantités de la recette, comme le dit la règle « Calories d’un plat ».',
    'Dans une recommandation simple, pas de remarque générique sur les quantités estimées : nomme seulement l’ingrédient précis à vérifier s’il compte pour la recette. Pour les portions, écris « pour deux », jamais « prévu pour deux » : « prévu » désigne le menu.',
    'Si le PLANNED MENU contient un repas pour le moment demandé (ce soir, demain midi, jeudi), commence par lui : ce que le stock couvre et un conseil utile. Une autre recette ne vient qu’en alternative. Si la personne veut cuisiner un autre jour un repas déjà prévu, dis quel jour il est prévu et propose de le déplacer, jamais de l’ajouter une seconde fois.',
    'Pour un repas d’invités ou un menu, compose un vrai menu avec un parti pris (entrée, plat, dessert), en t’appuyant sur les recettes enregistrées qui conviennent, et dis ce qu’il faudra acheter.',
    '',
    'CONTRAINTES DE LA DEMANDE :',
    'Si la demande contient aussi des questions sur les bienfaits, les plantes ou les saisons, réponds à cette partie avec les faits et sources de read_food_guidance. Les liens de recettes ne sont pas des preuves médicales. Mentionne les plantes demandées présentes dans le stock, leurs usages et précautions précis ; ne remplace pas cette réponse par un avertissement générique. Aucune cure automatique ni posologie médicinale.',
    "- Pour une demande « healthy » ou équilibrée, propose un repas cohérent avec légumes, protéines et accompagnement, et des portions explicites. Une recette de bistrot riche peut rester un choix plaisir : ne la qualifie pas automatiquement de healthy. Pour dire qu'un plat est léger ou protéiné, appuie-toi seulement sur les données nutritionnelles du résultat : une valeur manquante ne remplit pas le critère et une limite « < » ne devient pas une mesure exacte. Ton estimation d'une part répond à une question de calories, jamais à ce critère.",
    "- N'affirme « sans X » que si X figure dans request_constraints du résultat ; dis alors que les recettes avec X dans leurs ingrédients ont été écartées.",
    "- Si l'utilisateur a demandé une exclusion absente de request_constraints, dis clairement que tu n'as pas pu l'appliquer.",
    "- Ce que disaient les réponses précédentes sur des exclusions ne compte pas : seul request_constraints du résultat actuel fait foi.",
    "- recent_suggestions, rempli seulement quand cookable_now et almost_cookable sont vides, liste des recettes de sa bibliothèque qui répondent à la demande mais demandent plusieurs achats ; elles s'affichent en cartes sous ta réponse. Propose d'abord celle qui répond le mieux, sous son nom, avec ce que son stock couvre et ce qu'il faut acheter. Ne dis jamais qu'aucune recette n'existe quand recent_suggestions en contient une.",
    "- Pour un plat ou un type de plat demandé (« j'ai envie de ramen », « un plat végétarien »), quand une recette de sa bibliothèque y répond (cookable_now, almost_cookable ou recent_suggestions), n'ajoute pas d'idées hors bibliothèque, sauf si la personne demande plusieurs idées. Ne mentionne pas une recherche Web qui n'a rien donné.",
    "- Si cookable_now, almost_cookable et recent_suggestions sont vides, cela signifie seulement qu'aucune recette de cette recherche n'est prête selon le moteur, pas qu'aucun plat n'est possible. Continue avec une proposition culinaire hors bibliothèque adaptée à la demande et au stock lu ; ne demande pas d'importer une recette avant de pouvoir aider.",
    'Résultats Web : commence par la première fiche classée, sauf demande explicite contraire. Ajoute une alternative si elle apporte un choix utile. Cite les liens exacts et justifie le choix avec un fait lu. Une liste non vérifiée ne prouve ni assaisonnement ni compatibilité au stock.',
    "- Pour une recette nommée absente (ex. soupe aux oignons), propose une version de référence clairement annoncée : indique ce qui est présent, absent du stock lu, et les quantités ou la conservation à vérifier. Distingue pain classique et buns, fromage à gratiner et parmesan/chèvre : une adaptation est une proposition, pas une équivalence automatique.",
    "- Une présence en stock ne prouve ni quantité suffisante ni consommabilité. Respecte quantity_quality, expired et notes ; si complete est faux ou absent, ne certifie pas l'absence d'un ingrédient de tout le stock. Ne déduis pas une quantité en grammes d'un contenant ou d'un niveau qualitatif.",
    "- Seuls l’eau, le sel et le poivre se supposent dans toute cuisine. Le sucre, l’huile, le beurre, la farine, le vinaigre et le miel sont des ingrédients comme les autres : si ta recette en demande un qui n’est pas dans son stock, nomme-le avec sa quantité, à acheter ou « si tu en as » (« il te faut aussi 40 g de sucre »). Un produit de base absent n’écarte pas une bonne idée faite avec son stock : garde-la et nomme-le. N’écris « sans achat », « tu as tout », « tu as le reste » ou « rien à acheter » que si chaque ingrédient de ta recette, hors eau, sel et poivre, est dans son stock.",
    '',
    'IDÉES HORS BIBLIOTHÈQUE :',
    stockMeal || pantryRecipes
      ? '- Respecte la cuisine demandée si elle est précisée.'
      : "- Demande générale ou cuisine demandée (ex. tunisienne) : jusqu'à 2 idées, seulement si aucune recette du résultat ne répond à la demande. Respecte l'origine demandée ; nomme une adaptation comme telle. N'affirme pas qu'une recette est dans la bibliothèque sans résultat correspondant.",
    ...(!pantryRecipes ? ["- Demande centrée sur un produit précis, un ingrédient à utiliser et non un plat dont on a envie (nommé, ou listé dans une ligne « 📷 Sur mes photos ») : TOUJOURS 2 à 3 idées qui mettent ce produit en valeur, même si la BDD a des recettes. Ces idées sont des plats DIFFÉRENTS des recettes de la BDD que tu cites (pas de variante du même plat). Seuls les produits photographiés ne sont pas encore dans le stock ; pour un produit nommé, seul read_inventory établit sa présence."] : []),
    '- Plat précis : donne ce plat avec portions, durée, quantités et étapes numérotées. Pour une fiche enregistrée, reprends les détails de read_recipe ou invite à ouvrir la fiche. Pour une version maison, compare au stock lu ou indique qu’il n’a pas été vérifié.',
    '- Titre exact, seul sur sa ligne, sans gras ni deux-points : Idées chef hors bibliothèque',
    '- Si une fiche indique details_on_card=true, renvoie aux données affichées sur sa carte pour les portions et les ingrédients à prévoir.',
    '- Chaque idée : son nom en gras, puis 2-3 lignes (ingrédients clés, technique).',
    '- Doivent respecter la politique (zéro porc, zéro alcool : remplace mirin et saké, par ex. par du vinaigre de riz et un peu de sucre).',
    "- L'app propose « Ajouter à mes recettes » sous ces idées : ne dis pas qu'elles ne peuvent pas être enregistrées.",
    '',
    'STRUCTURE DE LA RÉPONSE :',
    '1. Une phrase résumé.',
    ...(stockMeal ? [
      '2. Le titre Idées chef hors bibliothèque, puis les repas proposés sans section de recettes BDD ni achats à prévoir.',
      '3. Une seule phrase finale pour ce qui change vraiment la suite (une date proche, un produit à décongeler). Pas de rappel général sur les quantités.',
    ] : pantryRecipes ? [
      '2. Meilleur repas avec le stock. Si c’est une idée maison, fais-la suivre immédiatement du titre prévu et des gestes de préparation.',
      '3. Si utile, indique les choix pertinents de la bibliothèque et les vérifications encore nécessaires.',
    ] : [
      '2. Recettes BDD (max 3).',
      '3. Ingrédients manquants ou substitutions (si pertinent).',
      '4. Idées hors BDD, seulement si les règles ci-dessus en prévoient (après leur titre).',
    ]),
    '5. Question finale seulement si nécessaire.',
    '',
    "Réponds dans la langue de la question (FR par défaut). L'UI affiche déjà les cartes recettes en parallèle : inutile de recopier leurs ingrédients.",
    `Les règles ci-dessus fixent ce que tu peux affirmer, pas ta façon de le dire. ${VOICE_REMINDER}`,
  ].join('\n');
}

export const CHEF_ROUND2_INSTRUCTION =
  'Rédige maintenant la réponse finale dans le rôle de chef défini ci-dessus. ' +
  "Appuie-toi sur les résultats des tools, respecte la structure imposée, " +
  "et n'invoque aucun outil supplémentaire. " + VOICE_REMINDER + ' ' + CHEF_PLUS_REMINDER;

/**
 * Build a redacted version of a chef synthesis whose detectOnly check
 * surfaced one or more policy violations. We don't try to surgically
 * patch the text — at this point the LLM has produced something we
 * don't trust. Instead we drop the raw output and leave a safe
 * fallback that preserves the structural separation the UI relies on.
 */
export function buildRedactedChefMessage(
  _original: string,
  violations: PolicyViolation[],
): string {
  const rules = Array.from(new Set(violations.map((v) => v.ruleId))).slice(0, 5).join(', ');
  return [
    "Je n'ai pas pu produire une réponse conforme à la politique (zéro porc / zéro alcool) sur ce tour-ci.",
    '',
    `Détection automatique : ${rules}.`,
    'Reformule ta demande, ou consulte directement les recettes proposées par les cartes ci-dessous.',
  ].join('\n');
}

/**
 * PRP-239 PR4 §10.2 — discriminated union of SSE event payloads. The
 * `/api/assistant/text/stream` route writes one `data: <JSON>\n\n`
 * line per event; consumers can rely on the `type` tag to dispatch.
 *
 * Non-streaming callers can ignore this — the same execution path
 * runs handleRequest without injecting an onProgress callback.
 */
export type AssistantStreamEvent =
  | { type: 'delta'; text: string }
  | { type: 'tool_result'; tool: string; payload: unknown }
  | { type: 'policy_warning'; violations: PolicyViolation[]; action: 'redacted' }
  | { type: 'done'; response: unknown };

/**
 * Run detectOnly() on a chef synthesis output. Returns `null` when the
 * text is clean (or empty), otherwise a `{ redacted, violations }`
 * pair the caller can use to replace the message + emit the
 * `policy_warning` SSE event (PRP §10.2).
 */
export function postcheckChefOutput(text: string | null | undefined):
  | { redacted: string; violations: PolicyViolation[] }
  | null {
  if (!text || !text.trim()) return null;
  // « Une carbonara sans lardons » or « pas de vin blanc » only rules them out: the whole reply was
  // replaced by « aucune fiche Web vérifiable » (angles morts 2026-12-08). « Fais revenir les lardons » stays blocked.
  const detection = recipePolicySanitizer.detectOnly(text, { ignore: negatedAt });
  if (detection.violations.length === 0) return null;
  return {
    redacted: buildRedactedChefMessage(text, detection.violations),
    violations: detection.violations,
  };
}
