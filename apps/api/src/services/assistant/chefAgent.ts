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
import { CHEF_PLUS_REMINDER, LANGUAGE_REMINDER, VOICE_REMINDER } from './assistantVoice.js';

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
  // « …et rajoute du pain sur la liste » also asks a write: the stock-meal mode would leave it undone (blind spots 2026-12-08).
  if (/\b(ajout|rajout|achete|supprim|retir|planifi|enregistr|consomm|jete|cuisine hier|ai cuisine|ai mange|manqu|lien|https?|bienfait|tisane|saison)/u.test(value) ||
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

const SERVING_WORDS: Readonly<Record<string, number>> = {
  un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12,
};
const SERVING_COUNT = `(\\d{1,2}|${Object.keys(SERVING_WORDS).join('|')})`;
const ASKED_SERVINGS = new RegExp(
  `\\b(?:on sera (?:a )?${SERVING_COUNT}\\b|nous serons (?:a )?${SERVING_COUNT}\\b`
  + `|pour ${SERVING_COUNT}(?: (?:personnes?|pers|couverts?|convives|parts?)\\b|\\s*(?=[.,;!?]|$)))`, 'u');

/**
 * The number of people the person gives for a meal (« on sera six », « pour 4 personnes »),
 * so a menu add is written for them (blind spots 2026-12-08, portions.01). A count of guests
 * alone (« je reçois quatre amis ») is not one: the host may or may not eat.
 */
export function askedServings(text: string): number | null {
  const found = ASKED_SERVINGS.exec(culinaryText(text));
  const count = found?.slice(1).find(group => group !== undefined);
  if (!count) return null;
  const value = /^\d/u.test(count) ? Number.parseInt(count, 10) : SERVING_WORDS[count];
  return value && value >= 1 ? value : null;
}

/**
 * « Où j'ai l'intégralité des ingrédients », « sans rien acheter »: only what is in stock (iPhone 2026-12-10, the
 * red mullet offered as the alternative of a request for a meal from the stock alone).
 */
const ALL_IN_STOCK = /\b(?:(?<!pas )(?:tous|toutes|l integralite|l ensemble)\s+(?:les|des|de mes|mes)\s+ingredients|sans (?:rien )?acheter|sans (?:aucun )?achats?|rien a acheter|sans (?:faire |passer )?(?:de |les |par les )?courses|avec (?:seulement |juste |uniquement )?ce que j ai)\b/u;

/** The person wants a meal made only from what she has. */
export function asksAllInStock(text: string): boolean {
  return ALL_IN_STOCK.test(culinaryText(text));
}

/** A meal question can use pantry evidence and still look for a saved recipe. */
export function isPantryRecipeRequest(text: string, previousUserMessage = ''): boolean {
  const allInStock = ALL_IN_STOCK.test(culinaryText(text));
  // « sans rien acheter » names no purchase to make: the order words below must not read it as one.
  const value = culinaryText(text).replace(ALL_IN_STOCK, ' ');
  if (/\b(?:ajout(?:e|er|es|ez)|rajout(?:e|er|es|ez)|achete(?:r|z)|supprim(?:e|er|ez)|retir(?:e|er|ez)|planifi(?:e|er|ez)|enregistr(?:e|er|ez)|consomm(?:e|er|ez)|jet(?:e|er|ez)|marqu(?:e|er|ez)|coch(?:e|er|ez))\b/u.test(value) ||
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
  const ownIngredients = allInStock || /\b(?:stock|frigo|placard|mes ingredients|ce qu[ei] j ai|ingredients que j ai achete\w*)\b/u.test(value);
  if (meal.test(value) && (ownIngredients || /\bavec\s+[a-z]/u.test(value))) return true;
  if (allInStock && /\b(?:diner|dejeuner|ce soir|ce midi)\b/u.test(value)) return true;
  // Keep the cuisine and other meal constraints from the authorised thread
  // when the next user message only names the ingredients to use.
  return /^avec\s+[a-z]/u.test(value) &&
    (ownIngredients || meal.test(culinaryText(previousUserMessage)));
}

const MEAL_QUESTION = /\b(?:quoi|que)\b.{0,35}\b(?:manger|cuisiner|preparer)\b|\b(?:idees?|propos\w*)\b.{0,30}\b(?:repas|diner|dejeuner|plats?|manger)\b|\b(?:plats?|repas|diner|dejeuner)\b.{0,30}\b(?:ce soir|ce midi|demain)\b/u;
const MEAL_CRITIQUE = /\b(?:pas ouf|decevante?|decue?|nulle?s?|bof|pas terrible|n importe quoi|tu manques?|tu (?:ne )?lis pas|t es (?:un )?chef|tu es (?:un )?chef|(?:ca|cela) (?:ne )?se mange pas|pas (?:un )?(?:vrai )?repas|(?:je n ai|j ai) pas (?:de|d)|il me manque|mauvaise? (?:idee|proposition|reco\w*)|accompagne\w*|se (?:sert|mange) avec)\b/u;
const HOUSEHOLD_USAGE = /\b(?:chez (?:nous|moi)|a la maison|d habitude|nous on|moi je)\b/u;
/** How far back a meal question still makes the thread a meal (the critique of the critique, then the household usage). */
const MEAL_THREAD_MESSAGES = 3;
const NOT_MEAL_FOLLOW_UP = /\b(?:ajout\w*|rajout\w*|achete[rz]?|supprim\w*|retir\w*|planifi\w*|enregistr\w*|au menu|sur (?:ma|la) liste|retiens|oublie)\b/u;

/**
 * « Pas ouf, tu ne lis pas le stock », « ça se mange pas solo », « chez nous on l'accompagne de… » right after a meal
 * question: the meal goes on, with the remark (iPhone 2026-12-10). The stock is read again and the chef takes up the
 * request of the thread, instead of apologising without a stock to cook from.
 */
export function isMealFollowUp(text: string, earlierUserMessages: readonly string[]): boolean {
  const value = culinaryText(text);
  if (NOT_MEAL_FOLLOW_UP.test(value) || (!MEAL_CRITIQUE.test(value) && !HOUSEHOLD_USAGE.test(value))) return false;
  return earlierUserMessages.slice(-MEAL_THREAD_MESSAGES).some(message =>
    MEAL_QUESTION.test(culinaryText(message)) || isPantryRecipeRequest(message) || isStockMealRequest(message));
}

/** A library lookup for a meal from the stock alone keeps only the recipes the stock covers: no « to complete », no « to buy »,
 * no « to verify » (ingredients or compatibility the engine could not check: iPhone, 2026-12-11, beef and lamb cards). */
export function onlyCookable(result: unknown): unknown {
  if (!result || typeof result !== 'object' || !Array.isArray((result as Record<string, unknown>).cookable_now)) return result;
  return { ...(result as Record<string, unknown>), almost_cookable: [], recent_suggestions: [], verify_suggestions: [] };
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
        // Validated on 2026-12-11 (owner): « sont des accompagnements » sent the ready rasam behind tofu noodles nobody asked for.
        'Une fiche de sa bibliothèque prête avec son stock passe avant une idée maison, même si elle ne fait pas un repas à elle seule (un rasam, un dal, une soupe) : sers-la avec son féculent et ses accompagnements, comme le dit la règle du repas complet. Si les seules fiches demandent des achats ou correspondent mal, donne en premier une idée maison détaillée. Présente une seconde idée seulement si elle diffère par le plat ou la technique.',
        'Affirme avoir consulté la bibliothèque uniquement si une recherche de ce tour a réussi.',
      ]),
      ...(timeLimit ? [`Maximum ${timeLimit} min au total (découpe, chauffe et cuisson). Écarte toute idée qui ne tient qu’avec un ingrédient déjà cuit, décongelé ou à cuisson rapide sans preuve. Mieux vaut une seule idée qui tient le délai.`] : []),
      'Pour ton choix : nom, nombre de portions, durée réaliste, ingrédients avec les quantités nécessaires et 2 à 3 gestes concrets dans l’ordre. Pour les autres idées : nom, durée et ingrédients clés en une à deux lignes, sauf si la personne demande le détail. Les quantités de recette proposées ne sont pas une mesure du stock.',
      'Pour un produit congelé, précise à partir de quel état tu comptes la durée. Si tu ajoutes une garniture non confirmée dans le stock, indique qu’elle est facultative.',
      'Aucun achat obligatoire : utilise uniquement les aliments du stock lu ou ceux que la personne confirme posséder dans sa demande. Une substitution culinaire (huile de tournesol pour huile neutre, par exemple) est une adaptation annoncée, pas une nouvelle preuve de stock.',
      // Aligned with « le repas complet » (owner, 2026-12-10, accompaniments as options on 2026-12-11).
      'Ne présente pas une sauce ou un accompagnement isolé comme un repas complet : sers-le avec son féculent et propose en option un ou deux accompagnements, comme le dit la règle du repas complet. Compte leur préparation dans le temps annoncé.',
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
    // Validated by the owner on 2026-12-08 (inspiration.01: a guest dinner got one main dish and « ajuste les quantités »).
    'Repas d’invités ou menu demandé (« je reçois quatre amis », « on sera six ») : ces règles priment sur la structure de réponse plus bas. Compose un seul menu avec un parti pris, dit en une phrase : une entrée, un plat, un dessert, un choix par plat, jamais une liste d’options. Prends dans sa bibliothèque les recettes qui conviennent, sous leur nom exact ; un plat de ton cru porte « (idée hors bibliothèque) » après son nom. Donne les quantités pour le nombre de personnes annoncé (« on sera six » : six parts), sans laisser le calcul à la personne. Termine par les courses pour tout le menu, puis ce qui peut se préparer la veille.',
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
    '- Plat précis : donne ce plat avec portions, durée, quantités et étapes numérotées. Pour une fiche enregistrée, reprends les quantités et les étapes de read_recipe, ramenées au nombre de personnes du repas et arrondies à une mesure de cuisine ; ne renvoie pas à la fiche pour les quantités. Pour une version maison, compare au stock lu ou indique qu’il n’a pas été vérifié.',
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
    "Réponds dans la langue de la question (FR par défaut). L'UI affiche déjà les cartes recettes en parallèle : ne recopie pas les ingrédients des autres cartes, mais donne ceux du plat que tu choisis, avec leurs quantités.",
    `Les règles ci-dessus fixent ce que tu peux affirmer, pas ta façon de le dire. ${VOICE_REMINDER}`,
  ].join('\n');
}

export const CHEF_ROUND2_INSTRUCTION =
  'Rédige maintenant la réponse finale dans le rôle de chef défini ci-dessus. ' +
  "Appuie-toi sur les résultats des tools, respecte la structure imposée, " +
  "et n'invoque aucun outil supplémentaire. " + VOICE_REMINDER + ' ' + LANGUAGE_REMINDER + ' ' + CHEF_PLUS_REMINDER;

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

const policyText = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[’']/g, ' ');
/** Products named after a pork cut or an alcohol that are neither (blind spots 2026-12-08: photo.01, garde.02). */
const NOT_PORK_OR_ALCOHOL = /(?:lardons?|bacon|jambon|saucisses?|chorizo) (?:de |d )?(?:volaille|dinde|poulet|boeuf|canard|veau)|vinaigre de (?:vin(?: rouge| blanc)?|xeres)|levure de biere/gu;
/** Whether the match lies inside « lardons de volaille », « vinaigre de vin rouge », « levure de bière »… */
export function namedProductAt(text: string, index: number, length: number): boolean {
  const value = policyText(text);
  for (const found of value.matchAll(NOT_PORK_OR_ALCOHOL)) {
    const start = found.index ?? 0;
    // A rule match carries the separator on each side (« lardons » is matched as « lardons »).
    if (start <= index + 1 && index + length - 1 <= start + found[0].length) return true;
  }
  return false;
}
const NAMED_HEADS = ['lardons', 'lardon', 'bacon', 'jambon', 'saucisses', 'saucisse', 'chorizo'] as const;
/**
 * The pork-named words the request only uses for a product that is not pork: « Lardons de volaille fumés » on a
 * photo, then « fais revenir les lardons » in the reply means those (blind spots 2026-12-08, photo.01).
 */
export function namedProductHeads(context: string): string[] {
  const value = policyText(context);
  const named = [...value.matchAll(NOT_PORK_OR_ALCOHOL)].map(found => ({ start: found.index ?? 0, end: (found.index ?? 0) + found[0].length }));
  return NAMED_HEADS.filter(head => {
    const uses = [...value.matchAll(new RegExp(`\\b${head}\\b`, 'gu'))];
    return uses.length > 0 && uses.every(use => named.some(range => range.start <= (use.index ?? 0) && (use.index ?? 0) < range.end));
  });
}
const headAt = (heads: readonly string[], text: string, index: number, length: number) => {
  const matched = policyText(text.slice(index, index + length));
  return heads.some(head => new RegExp(`\\b${head}\\b`, 'u').test(matched));
};

/** « La carbonara classique se fait avec », « le bourguignon traditionnel mijote dans »: what the original dish uses. */
const CLASSIC_VERB = '(?:se (?:fait|font|prepare(?:nt)?|cuisine(?:nt)?|mouille(?:nt)?)|utilise(?:nt)?|demande(?:nt)?|contien(?:t|nent)|mijote(?:nt)?|cui(?:t|sent)|(?:est|sont) (?:faite?s?|preparee?s?|cuite?s?))';
const CLASSIC_ADVERB = '(?:traditionnellement|classiquement|habituellement|normalement|d ordinaire|a l origine|d habitude)';
/** « classique se fait avec », « se fait traditionnellement au », « traditionnellement, il mijote dans ». */
const CLASSIC_BEFORE = new RegExp(`(?:\\b(?:classique|traditionnel(?:le)?|d origine)s?\\s+${CLASSIC_VERB}|\\b${CLASSIC_VERB}\\s+${CLASSIC_ADVERB}|\\b${CLASSIC_ADVERB},?\\s+(?:(?:il|elle|on|ils|elles)\\s+)?${CLASSIC_VERB})\\b[^.;:!?\\n]{0,40}$`, 'u');
/** The same sentence says what takes its place here: « des courgettes le remplacent », « remplacé ici par », « on s'en passe ». */
const REPLACED_AFTER = /^(?:[^.!?\n]{0,40}?[;,:]\s*(?:mais\s+)?ici\b|[^.!?\n]{0,120}?(?:\b(?:le|la|les|l)\s*remplac\w*|\bremplacee?s?\s+(?:ici\s+)?par\b|\ba (?:sa|leur) place\b|\b(?:prend|prennent) (?:sa|leur) place\b|\bs en pass\w*))/u;
/**
 * « La carbonara classique se fait avec du guanciale ; ici, des courgettes le remplacent » names what the original
 * uses and the reply cooks without it (rule validated by the owner on 2026-12-08, politique.01). « Pour la version
 * classique, fais revenir les lardons », or a classic named without what replaces it, stay blocked.
 */
export function classicReferenceAt(text: string, index: number, length: number): boolean {
  const before = policyText(text.slice(Math.max(0, index - 80), index));
  const after = policyText(text.slice(index + length, index + length + 140));
  return CLASSIC_BEFORE.test(before) && REPLACED_AFTER.test(after);
}

/**
 * Run detectOnly() on a chef synthesis output. Returns `null` when the
 * text is clean (or empty), otherwise a `{ redacted, violations }`
 * pair the caller can use to replace the message + emit the
 * `policy_warning` SSE event (PRP §10.2).
 */
export function postcheckChefOutput(text: string | null | undefined, context = ''):
  | { redacted: string; violations: PolicyViolation[] }
  | null {
  if (!text || !text.trim()) return null;
  // « Une carbonara sans lardons » or « pas de vin blanc » only rules them out: the whole reply was
  // replaced by « aucune fiche Web vérifiable » (angles morts 2026-12-08). « Fais revenir les lardons » stays blocked.
  const heads = namedProductHeads(context);
  const detection = recipePolicySanitizer.detectOnly(text, {
    ignore: (value, index, length) => negatedAt(value, index, length) || namedProductAt(value, index, length)
      || classicReferenceAt(value, index, length) || headAt(heads, value, index, length),
  });
  if (detection.violations.length === 0) return null;
  return {
    redacted: buildRedactedChefMessage(text, detection.violations),
    violations: detection.violations,
  };
}
