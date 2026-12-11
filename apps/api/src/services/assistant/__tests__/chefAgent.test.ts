/**
 * PRP-239 PR4 — Chef agent helper tests.
 *
 * Covers §10.6 acceptance criteria that are reachable without a live
 * LLM call:
 *   - Recipe-tool detection (drives the gpt-4o escalation in
 *     VoiceAgentService).
 *   - System prompt contains the policy clauses + the structured
 *     response shape.
 *   - detectOnly post-check redacts a chef synthesis that leaks porc
 *     or alcool tokens.
 *
 * §11.4 also asks for streaming-specific tests; those land alongside
 * the SSE route in a follow-up.
 */
import {
  RECIPE_TOOL_NAMES,
  buildRedactedChefMessage,
  CHEF_ROUND2_INSTRUCTION,
  chefSystemPrompt,
  emptyRecipeDiscovery,
  isRecipeTool,
  isStockMealRequest,
  isPantryRecipeRequest,
  isMealFollowUp,
  asksAllInStock,
  onlyCookable,
  stockMealTimeLimit,
  withTimeLimit,
  isGuestMeal,
  askedServings,
  postcheckChefOutput,
  type AssistantStreamEvent,
} from '../chefAgent';
import { ASSISTANT_VOICE, VOICE_REMINDER } from '../assistantVoice';
import { WEEK_PLAN_PROMPT } from '../weekPlan/weekPlanPrompt';

describe('chefAgent — isRecipeTool', () => {
  it('matches every recipe-centric tool name', () => {
    expect(isRecipeTool('find_recipes_using_ingredient')).toBe(true);
    expect(isRecipeTool('suggest_recipes_for_context')).toBe(true);
    expect(isRecipeTool('search_recipes')).toBe(true);
    expect(isRecipeTool('find_cookable_recipes')).toBe(true);
    // QA-discovered: read_recent_recipes returns descriptions the LLM
    // tends to echo, so it must drive chefMode + post-check.
    expect(isRecipeTool('read_recent_recipes')).toBe(true);
    expect(isRecipeTool('read_recipe')).toBe(true);
    expect(isRecipeTool('search_web_recipes')).toBe(true);
  });

  it('rejects non-recipe tools (inventory / shopping / etc.)', () => {
    expect(isRecipeTool('add_inventory_items')).toBe(false);
    expect(isRecipeTool('add_shopping_items')).toBe(false);
    expect(isRecipeTool('read_inventory')).toBe(false);
    expect(isRecipeTool('ask_clarification')).toBe(false);
    expect(isRecipeTool('')).toBe(false);
  });

  it('exposes the canonical name set for downstream consumers', () => {
    expect(RECIPE_TOOL_NAMES.size).toBe(7);
    expect(RECIPE_TOOL_NAMES.has('find_recipes_using_ingredient')).toBe(true);
    expect(RECIPE_TOOL_NAMES.has('read_recent_recipes')).toBe(true);
  });
});

describe('chefAgent — chefSystemPrompt', () => {
  const prompt = chefSystemPrompt();

  it('declares the zero-porc / zero-alcool policy explicitly', () => {
    expect(prompt).toMatch(/[Zz]éro porc/);
    expect(prompt).toMatch(/[Zz]éro alcool/);
  });

  it('names a library match that needs several purchases instead of denying it (iPhone 2026-12-07, ramen)', () => {
    expect(prompt).toMatch(/recent_suggestions, rempli seulement quand cookable_now et almost_cookable sont vides, liste des recettes de sa bibliothèque[\s\S]*Ne dis jamais qu'aucune recette n'existe quand recent_suggestions en contient une/);
  });

  it("prioritises BDD recipes over invented ones", () => {
    expect(prompt).toMatch(/BDD d'abord/);
    expect(prompt).toMatch(/`name` exact/);
  });

  it('caps off-DB ideas at 2 for a general ask and labels them with a plain title', () => {
    expect(prompt).toMatch(/Demande générale ou cuisine demandée .*jusqu'à 2 idées/);
    expect(prompt).toMatch(/sans gras ni deux-points : Idées chef hors bibliothèque/);
    expect(prompt).toMatch(/Ajouter à mes recettes/);
    expect(prompt).not.toMatch(/pas.*actionnables/i);
  });

  it('always gives 2 to 3 ideas for a precise product, photographed ones included, never judged on the stock', () => {
    expect(prompt).toMatch(/produit précis.*📷 Sur mes photos.*TOUJOURS 2 à 3 idées/);
    expect(prompt).toMatch(/Seuls les produits photographiés ne sont pas encore dans le stock/);
    expect(prompt).toMatch(/remplace mirin et saké/);
  });

  it('for photographed products, says nothing about the stock and never repeats a library recipe as an idea', () => {
    expect(prompt).toMatch(/pour un produit nommé, seul read_inventory établit sa présence/);
    expect(prompt).toMatch(/plats DIFFÉRENTS des recettes de la BDD que tu cites/);
  });

  it('emits the structured response shape (résumé → BDD → manquants → hors BDD)', () => {
    expect(prompt).toMatch(/STRUCTURE DE LA RÉPONSE/);
    expect(prompt).toMatch(/phrase résumé/);
  });

  it('only claims a « sans X » the tool applied, and says when nothing is certain from stock', () => {
    expect(prompt).toMatch(/request_constraints/);
    expect(prompt).toMatch(/pas pu (l')?appliquer/);
    expect(prompt).toMatch(/cookable_now et almost_cookable sont vides/);
  });

  it('CHEF_ROUND2_INSTRUCTION asks for no further tool calls', () => {
    expect(CHEF_ROUND2_INSTRUCTION).toMatch(/n'invoque aucun outil/);
  });

  it('CHEF_ROUND2_INSTRUCTION closes a culinary answer with at most one « Le plus du chef » line (PRP V11-07 E2)', () => {
    expect(CHEF_ROUND2_INSTRUCTION).toMatch(/une seule ligne « \*\*Le plus du chef :\*\* »/);
  });
});

describe('recipe suggestions using the pantry', () => {
  it('uses the meal in the conversation for an ingredient-only reply', () => {
    expect(isPantryRecipeRequest('Avec les nouilles et les pilons', 'J’ai envie de cuisiner coréen')).toBe(true);
    expect(isPantryRecipeRequest('Avec les nouilles et les pilons')).toBe(false);
  });

  it.each([
    'Ajoute des pilons dans mon stock pour faire une recette thaïe',
    'Quel lien pour une recette thaïe avec des pilons ?',
    'Je veux la recette de curry rouge avec mes pilons',
    'Planifie une recette thaïe avec les pilons au menu de demain',
    'Que cuisiner parmi mes recettes avec mon stock ?',
  ])('keeps specialised handling for %s', text => {
    expect(isPantryRecipeRequest(text)).toBe(false);
  });
});

describe('emptyRecipeDiscovery',()=>{
  it('only accepts explicitly empty successful discovery, never a failed or unrelated read',()=>{
    expect(emptyRecipeDiscovery('search_recipes',{recipes:[]})).toBe(true);
    expect(emptyRecipeDiscovery('search_recipes',{recipes:[{name:'Soupe'}]})).toBe(false);
    expect(emptyRecipeDiscovery('suggest_recipes_for_context',{cookable_now:[],almost_cookable:[],verify_suggestions:[],excluded_suggestions:[],recent_suggestions:[]})).toBe(true);
    expect(emptyRecipeDiscovery('suggest_recipes_for_context',{error:'unavailable'})).toBe(false);
    expect(emptyRecipeDiscovery('read_recent_recipes',{recipes:[]})).toBe(false);
    expect(emptyRecipeDiscovery('read_inventory',{items:[]})).toBe(false);
  });
});

describe('immediate meals from pantry stock',()=>{
  it.each([
    'J’ai faim de ouf - je peux me faire quoi à manger là avec ce que j’ai ?',
    'Non mais si j’ai pas ce qu’il faut par rapport aux recettes, dis moi ce que je peux faire sinon ? Ne te base pas forcément dessus.',
    'Non rien propose moi j’ai la dalle là - plusieurs idées',
    'Juste avec ce que j’ai en stock et sans penser recette',
    'Que puis-je cuisiner avec mon stock ?',
  ])('recognizes the reported request: %s',text=>expect(isStockMealRequest(text)).toBe(true));

  it.each([
    'Ajoute des œufs à mon stock, j’ai faim',
    'Je veux faire une soupe aux oignons, qu’est-ce qui nous manque ?',
    'Quelles recettes parmi mes recettes enregistrées avec mon stock ?',
    'Quoi cuisiner avec mon stock, avec des liens vers des sites ?',
    'Quels sont les bienfaits du radis noir de mon stock ?',
    'Qu’est-ce que j’ai dans mon stock ?',
    'J’ai cuisiné le poulet hier',
  ])('keeps other requests on their existing tool flow: %s',text=>expect(isStockMealRequest(text)).toBe(false));

  it('requires concrete complete meals without restoring the library-first structure',()=>{
    const prompt=chefSystemPrompt(true);
    expect(prompt).toContain('2 à 3 idées différentes de repas complets');
    expect(prompt).toContain('du poulet au congélateur ne devient pas un repas minute');
    expect(prompt).toContain('details_complete=false');
    expect(prompt).not.toContain("PRIORITÉ — BDD d'abord");
    expect(prompt).not.toContain('2. Recettes BDD (max 3)');
  });
  it('keeps the reported pantry dinner under its total time limit',()=>{
    const question='Qu’est-ce que je peux faire ce soir en 20 minutes avec mon stock ?';
    expect(isStockMealRequest(question)).toBe(true);
    const prompt=chefSystemPrompt(true,stockMealTimeLimit(question));
    expect(prompt).toContain('Maximum 20 min au total');
    expect(prompt).toContain('1 à 2 idées');
    expect(prompt).toContain('à cuisson rapide sans preuve');
  });
});

describe('chefAgent — postcheckChefOutput', () => {
  it('returns null for a clean message', () => {
    const result = postcheckChefOutput(
      'Pour ce soir : Bibimbap (boeuf haché, légumes), prête en 25 min.',
    );
    expect(result).toBeNull();
  });

  it('returns null for whitelisted negative mentions', () => {
    const result = postcheckChefOutput(
      'Recette sans porc, sans alcool — parfait pour ce soir.',
    );
    expect(result).toBeNull();
  });

  it('returns null for empty / whitespace-only input', () => {
    expect(postcheckChefOutput('')).toBeNull();
    expect(postcheckChefOutput('   ')).toBeNull();
    expect(postcheckChefOutput(undefined)).toBeNull();
    expect(postcheckChefOutput(null)).toBeNull();
  });

  it('redacts a chef output mentioning pork belly', () => {
    const text = 'Essaie ce Kimchi Jjigae avec du pork belly mijoté.';
    const result = postcheckChefOutput(text);
    expect(result).not.toBeNull();
    expect(result!.violations.length).toBeGreaterThan(0);
    expect(result!.violations[0].reason).toBe('pork_substitution');
    expect(result!.redacted).toMatch(/zéro porc/);
    expect(result!.redacted).not.toContain('pork belly');
  });

  it('redacts a chef output mentioning mirin', () => {
    const text = 'Ajoute une cuillère de mirin pour caraméliser la sauce.';
    const result = postcheckChefOutput(text);
    expect(result).not.toBeNull();
    expect(result!.violations.some((v) => v.reason === 'alcohol_substitution')).toBe(true);
    expect(result!.redacted).toMatch(/zéro alcool/);
  });

  it('redacts multi-violation outputs with rule_ids listed', () => {
    const text = 'Le pork belly mariné au mirin réduit lentement.';
    const result = postcheckChefOutput(text);
    expect(result).not.toBeNull();
    const ruleIds = result!.violations.map((v) => v.ruleId);
    expect(ruleIds.length).toBeGreaterThanOrEqual(2);
    // The redaction includes the rule ids so the dev can trace what fired.
    expect(result!.redacted).toMatch(/Détection automatique/);
  });

  it('lets a mention that only rules pork or alcohol out through (angles morts 2026-12-08: « sans lardons » erased the reply)', () => {
    expect(postcheckChefOutput('Une carbonara sans lardons : spaghetti, œufs, parmesan.')).toBeNull();
    expect(postcheckChefOutput('Remplace la pancetta par des champignons bien dorés.')).toBeNull();
    expect(postcheckChefOutput('Pas de vin blanc : déglace au bouillon et au citron.')).toBeNull();
  });

  it('still blocks a use in the same sentence, even after « sans » in another clause', () => {
    expect(postcheckChefOutput('Fais revenir les lardons à feu vif.')).not.toBeNull();
    expect(postcheckChefOutput('Sans attendre, ajoute les lardons dans la poêle.')).not.toBeNull();
  });
});

describe('chefAgent — AssistantStreamEvent union (PR-C)', () => {
  it('accepts a delta event', () => {
    const evt: AssistantStreamEvent = { type: 'delta', text: 'Pour ce ' };
    expect(evt.type).toBe('delta');
    expect(evt.text).toContain('Pour');
  });

  it('a stream of deltas accumulates to a coherent message', () => {
    // Simulates what /api/assistant/text/stream emits during chef
    // round-2: a sequence of delta events whose `text` fields,
    // concatenated, reproduce the final assistant message.
    const events: AssistantStreamEvent[] = [
      { type: 'delta', text: 'Pour ' },
      { type: 'delta', text: 'ce soir : ' },
      { type: 'delta', text: 'Bibimbap ' },
      { type: 'delta', text: '(boeuf, 25 min).' },
      { type: 'done', response: { message: 'final', recipes: [] } },
    ];
    const accumulated = events
      .filter((e): e is Extract<AssistantStreamEvent, { type: 'delta' }> => e.type === 'delta')
      .map((e) => e.text)
      .join('');
    expect(accumulated).toBe('Pour ce soir : Bibimbap (boeuf, 25 min).');
    expect(events[events.length - 1]?.type).toBe('done');
  });
});

describe('chefAgent — buildRedactedChefMessage (direct)', () => {
  it('limits the rule list to 5 entries even with more violations', () => {
    const fake = Array.from({ length: 8 }).map((_, i) => ({
      ruleId: `rule.${i}`,
      field: 'instructions' as const,
      location: 'text',
      value: '…',
      reason: 'pork_substitution' as const,
    }));
    const out = buildRedactedChefMessage('original', fake);
    const listLine = out.split('\n').find((l) => l.startsWith('Détection automatique')) ?? '';
    const matches = listLine.match(/rule\.\d/g) ?? [];
    expect(matches.length).toBe(5);
  });

  it('deduplicates rule ids', () => {
    const out = buildRedactedChefMessage('x', [
      { ruleId: 'pork.porc.to_boeuf', field: 'instructions', location: 'text', value: '…', reason: 'pork_substitution' },
      { ruleId: 'pork.porc.to_boeuf', field: 'instructions', location: 'text', value: '…', reason: 'pork_substitution' },
    ]);
    expect((out.match(/pork\.porc\.to_boeuf/g) ?? []).length).toBe(1);
  });
});

describe('rules validated by the owner on 2026-12-08 (angles morts: sugar assumed, calories refused, ideas added)', () => {
  it.each([[false, false], [false, true], [true, false]])('every chef mode (stockMeal=%s, pantry=%s) names what the stock lacks beyond water, salt and pepper', (stockMeal, pantry) => {
    const prompt = chefSystemPrompt(stockMeal, null, pantry);
    expect(prompt).toContain('Seuls l’eau, le sel et le poivre se supposent dans toute cuisine');
    expect(prompt).toContain('Un produit de base absent n’écarte pas une bonne idée faite avec son stock');
    expect(prompt).toMatch(/N’écris « sans achat », « tu as tout », « tu as le reste » ou « rien à acheter » que si chaque ingrédient de ta recette, hors eau, sel et poivre, est dans son stock/);
  });

  it('the advice rules validated on 2026-12-09 (iPhone, kéfir): decide, give established food facts, never repeat', () => {
    expect(ASSISTANT_VOICE).toContain('Quand la personne hésite entre deux produits ou deux façons de faire (« kéfir ou lait ribot ? », « en général je mettais du yaourt »), tranche dès la première réponse');
    expect(ASSISTANT_VOICE).toContain('Jamais « choisis celui que tu préfères », « celui que tu aimes » ni « les deux marchent » sans choix.');
    expect(ASSISTANT_VOICE).toMatch(/Pour un aliment courant, donne les repères établis \(protéines, calcium, matières grasses, sucres ajoutés, fibres\)/);
    expect(ASSISTANT_VOICE).toContain('Jamais de promesse de guérison, de dose ni de régime.');
    expect(ASSISTANT_VOICE).toContain('Ne répète pas un conseil, une quantité ou une durée déjà donnés dans les échanges précédents : avance avec ce qui est nouveau.');
    expect(VOICE_REMINDER).toContain('rien de ce que tu as déjà dit dans les échanges précédents');
  });

  it('a doubt does not make the chef take back what is established (owner decision, 2026-12-09, pilons au Ninja)', () => {
    expect(ASSISTANT_VOICE).toContain('Quand la personne doute (« tu es sûr ? », « tu inventes ? »), ne retire rien par réflexe.');
    expect(ASSISTANT_VOICE).toContain('Dis sur quoi repose chaque point : un repère de cuisine courant, une règle de sécurité ou une estimation.');
    expect(ASSISTANT_VOICE).toContain('Ne t\'excuse que d\'une vraie erreur, et corrige-la.');
  });

  it('no memory claimed that is not in view, and a dish gone wrong gets a diagnosis (owner decision, 2026-12-10)', () => {
    expect(ASSISTANT_VOICE).toContain('Ne dis jamais que tu te souviens d\'un échange que tu ne vois pas.');
    expect(ASSISTANT_VOICE).toContain('si elle n\'a rien trouvé, dis-le en une phrase et demande ce qui a été fait (durée, température, taille).');
    expect(ASSISTANT_VOICE).toContain('Quand la personne raconte un plat raté (sec, trop cuit, fade, brûlé), fais un diagnostic de chef');
    expect(ASSISTANT_VOICE).toContain('Si ton conseil a pu y contribuer, reconnais-le en une phrase, puis avance.');
  });

  it('the safety point and the ideal doneness are told apart: dark meat is tender from 80 to 90 °C (owner decision, 2026-12-10)', () => {
    expect(ASSISTANT_VOICE).toContain('Distingue le seuil de sécurité du point de cuisson idéal quand ils diffèrent');
    expect(ASSISTANT_VOICE).toContain('est sûre à 74 °C à cœur, mais devient tendre et juteuse entre 80 et 90 °C, quand son collagène a fondu.');
  });

  it('a calorie question gets a round estimate from the quantities; « léger » still needs measured data', () => {
    expect(ASSISTANT_VOICE).toMatch(/Calories d'un plat[\s\S]*fourchette ronde[\s\S]*jamais un chiffre présenté comme exact/);
    expect(ASSISTANT_VOICE).toContain("Pour une recette enregistrée, lis d'abord ses quantités avec read_recipe");
    const prompt = chefSystemPrompt();
    expect(prompt).toContain('des calories demandées s’estiment alors à partir des quantités de la recette');
    expect(prompt).not.toContain('Appuie tout chiffre sur les données nutritionnelles du résultat');
    expect(prompt).toContain('Pour dire qu\'un plat est léger ou protéiné, appuie-toi seulement sur les données nutritionnelles du résultat');
  });

  it('off-library ideas only when no library recipe answers', () => {
    const prompt = chefSystemPrompt();
    expect(prompt).toContain("jusqu'à 2 idées, seulement si aucune recette du résultat ne répond à la demande");
    expect(prompt).toContain('un ingrédient à utiliser et non un plat dont on a envie');
    expect(prompt).toContain('4. Idées hors BDD, seulement si les règles ci-dessus en prévoient');
  });
});

describe('a time given in words bounds the meal (angles morts 2026-12-08, contrainte.02)', () => {
  it.each([
    ['J’ai dix minutes et pas envie de faire de vaisselle', 10],
    ['J’ai un quart d’heure pour manger', 15],
    ['On a une demi-heure', 30],
    ['J’ai vingt-cinq minutes', 25],
    ['Trois quarts d’heure', 45],
    ['Une idée rapide en 20 minutes avec ce que j’ai ?', 20],
    ['10min', 10],
    ['0 minute', null],
    ['Une idée pour ce soir ?', null],
  ])('« %s » gives %s', (text, minutes) => {
    expect(stockMealTimeLimit(text)).toBe(minutes);
  });

  it.each([
    'J’ai dix minutes et pas envie de faire de vaisselle',
    'J’ai un quart d’heure pour manger',
    'Il me reste seulement 15 minutes',
  ])('« %s » asks for a meal with the stock and the library', text => {
    expect(isPantryRecipeRequest(text)).toBe(true);
  });

  it.each([
    'Il y a 10 minutes j’ai mis le riz',
    'J’ai 10 minutes, ajoute du lait à ma liste',
    'Les pâtes cuisent en dix minutes ?',
  ])('« %s » is not such a request', text => {
    expect(isPantryRecipeRequest(text)).toBe(false);
  });

  it('the stock prompt carries the limit, and the library lookup never searches beyond it', () => {
    expect(chefSystemPrompt(false, stockMealTimeLimit('J’ai dix minutes'), true)).toContain('Maximum 10 min au total');
    expect(withTimeLimit({ goal: 'quick' }, 10)).toEqual({ goal: 'quick', max_prep_time: 10 });
    expect(withTimeLimit({ max_prep_time: 25 }, 10)).toEqual({ max_prep_time: 10 });
    expect(withTimeLimit({ max_prep_time: 5 }, 10)).toEqual({ max_prep_time: 5 });
  });
});

describe('a meal for guests (angles morts 2026-12-08, inspiration.01)', () => {
  it.each([
    'Je reçois quatre amis samedi, on sera six. Tu me proposes quoi ?',
    'On sera 8 vendredi soir',
    'Un dîner pour six personnes',
    'Des amis viennent dimanche midi',
    'J’ai des invités ce soir',
  ])('« %s » is a guest meal', text => {
    expect(isGuestMeal(text)).toBe(true);
  });

  it.each([
    'Qu’est-ce que je pourrais faire samedi midi ?',
    'Une recette pour deux personnes',
    'On sera deux ce soir',
    'Ajoute du lait',
  ])('« %s » is not', text => {
    expect(isGuestMeal(text)).toBe(false);
  });
});

describe('the number of people a menu add is for (blind spots 2026-12-08, portions.01)', () => {
  it.each([
    ['Mets le dahl au menu samedi soir, on sera six', 6],
    ['On sera 8 vendredi soir', 8],
    ['Nous serons trois demain', 3],
    ['Le gratin jeudi pour 4 personnes', 4],
    ['Mets le curry au menu jeudi pour six.', 6],
    ['Pour deux couverts dimanche midi', 2],
    ['On sera à douze', 12],
  ])('« %s » is for %d', (text, count) => {
    expect(askedServings(text)).toBe(count);
  });

  it.each([
    'Mets le dahl au menu samedi soir',
    'Une recette prête en 20 minutes',
    'Un plat pour 20 minutes de cuisson',
    'Ajoute 6 œufs à ma liste',
    'Je reçois quatre amis samedi',
  ])('« %s » says no number of people', text => {
    expect(askedServings(text)).toBeNull();
  });
});

describe('honest mentions the policy guard lets through (blind spots and owner rule, 2026-12-08)', () => {
  it.each([
    'Une poêlée de lardons de volaille fumés et de crème.',
    'Une vinaigrette au vinaigre de vin rouge.',
    'Une pâte à pizza à la levure de bière.',
    'La carbonara classique se fait avec du guanciale ; ici, des courgettes bien dorées le remplacent.',
    'Le bourguignon classique mijote dans du vin rouge ; ici, un bouillon corsé avec un trait de vinaigre le remplace.',
    'La carbonara classique se fait avec de la pancetta ; ici, on s’en passe : le parmesan et le poivre portent le plat.',
    'Le bourguignon se fait traditionnellement au vin rouge ; ici, un bouillon corsé le remplace.',
    'Traditionnellement, il mijote dans du vin rouge ; ici, on s’en passe.',
    'La version classique se fait au vin rouge ; ici, un bouillon corsé et un peu de vinaigre apportent profondeur et acidité.',
  ])('« %s » passes', text => {
    expect(postcheckChefOutput(text)).toBeNull();
  });

  it.each([
    'Fais revenir les lardons.',
    'Ajoute un verre de vin rouge.',
    'Des lardons, puis des lardons de dinde.',
    'Un verre de vin rouge et du vinaigre de vin rouge.',
    'Pour la version classique, fais revenir 100 g de lardons.',
    'La carbonara classique se fait avec de la pancetta, ajoutes-en 100 g.',
    'Le bourguignon se fait au vin rouge ; ici, du bouillon.',
    'Le bourguignon se fait traditionnellement au vin rouge, verses-en 50 cl.',
    'La carbonara classique se fait avec du guanciale ; ici, ajoute 100 g de guanciale.',
  ])('« %s » stays blocked', text => {
    expect(postcheckChefOutput(text)).not.toBeNull();
  });

  it('« les lardons » in the reply are the poultry ones of the request, when it names no other (photo.01)', () => {
    const photo = 'Je fais quoi avec ça ? Sur mes photos : Lardons de volaille fumés (200 g) ; Crème fraîche.';
    expect(postcheckChefOutput('Fais revenir les 200 g de lardons fumés avec l’oignon.', photo)).toBeNull();
    expect(postcheckChefOutput('Fais revenir les lardons.', 'Lardons de volaille et des lardons fumés')).not.toBeNull();
    expect(postcheckChefOutput('Fais revenir les lardons et ajoute un verre de vin blanc.', photo)).not.toBeNull();
    expect(postcheckChefOutput('Fais revenir les lardons.', 'Une idée avec de la crème ?')).not.toBeNull();
  });
});

describe('rules validated by the owner on 2026-12-08 (guest menu, classic dish)', () => {
  it('a guest meal is one menu, with quantities for the number announced and the shopping', () => {
    const prompt = chefSystemPrompt();
    expect(prompt).toContain('une entrée, un plat, un dessert, un choix par plat, jamais une liste d’options');
    expect(prompt).toContain('« on sera six » : six parts');
    expect(prompt).toContain('Termine par les courses pour tout le menu');
  });

  it('a classic dish with pork or alcohol is named with what replaces it, never said to go without', () => {
    expect(ASSISTANT_VOICE).toContain('la carbonara classique se fait avec du guanciale ; ici,');
    expect(ASSISTANT_VOICE).toContain('N\'écris jamais que la version classique s\'en passe');
  });
});

describe('rules validated by the owner on 2026-12-08 (language, long week plans)', () => {
  it('the chef writes in the person\'s language', () => {
    expect(CHEF_ROUND2_INSTRUCTION).toContain('en anglais si elle écrit en anglais');
  });

  it('from six meals, a library recipe takes three lines and steps are for ideas only', () => {
    expect(WEEK_PLAN_PROMPT).toContain('À partir de six repas, une recette de sa bibliothèque tient en trois lignes');
    expect(WEEK_PLAN_PROMPT).toContain('Les étapes ne s\'écrivent que pour les idées hors bibliothèque.');
  });
});

describe('a meal from the stock alone, and what follows it (iPhone 2026-12-10, rasam and red mullet)', () => {
  const ASKED = 'Qu’est ce que je peux manger ce soir ? Ou j’ai l’intégralité des ingrédients';
  const NOT_OUF = 'L’alternative est pas ouf - sachant que l’ingrédient principal est le Rouget et que j’ai pas donc pas ouf - tes recommandations pas ouf - tu ne lis pas le stock';
  const ALONE = 'Tu manques d’intelligence - tu vois le rasam - ça se mange pas solo - c’est avec du riz';
  const HOUSEHOLD = 'Chez nous, on l’accompagne de poulet tandoori frit - c classique';

  test.each([ASKED, 'Qu’est-ce que je peux manger ce soir sans rien acheter ?', 'Une idée de repas sans faire de courses ?', 'Un dîner avec tous les ingrédients que j’ai ?'])(
    '« %s » asks for a meal from the stock alone', text => {
      expect(asksAllInStock(text)).toBe(true);
      expect(isPantryRecipeRequest(text)).toBe(true);
    });

  test('a purchase asked is still an order', () => {
    expect(asksAllInStock('Ajoute du riz à ma liste, je n’ai pas tous les ingrédients')).toBe(false);
    expect(isPantryRecipeRequest('Achète du riz et rajoute du lait')).toBe(false);
  });

  test('a critique or a household usage after a meal question goes on with the meal', () => {
    expect(isMealFollowUp(NOT_OUF, [ASKED])).toBe(true);
    expect(isMealFollowUp(ALONE, [ASKED, NOT_OUF])).toBe(true);
    expect(isMealFollowUp(HOUSEHOLD, [ASKED, NOT_OUF, ALONE])).toBe(true);
    expect(isMealFollowUp('T’es chef non ?', ['Un plat végétarien pour ce soir ?'])).toBe(true);
  });

  test('without a meal question in the thread, or for an order, it does not', () => {
    const DRY = 'Hier j’ai suivi tes recommandations pour les pilons, ils étaient un peu secs, tu t’en souviens ?';
    expect(isMealFollowUp('T’es chef non ?', [DRY])).toBe(false);
    expect(isMealFollowUp('Parce qu’en général je mettais du yaourt nature', ['Prendre du kéfir ou du lait ribot au petit déj ?'])).toBe(false);
    expect(isMealFollowUp('Pas ouf, ajoute du rouget à ma liste', [ASKED])).toBe(false);
    expect(isMealFollowUp(NOT_OUF, [])).toBe(false);
  });

  test('a meal from the stock serves a side dish with its starch and optional accompaniments (owner, 2026-12-11)', () => {
    const prompt = chefSystemPrompt(false, null, true);
    expect(prompt).toContain('sers-le avec son féculent et propose en option un ou deux accompagnements, comme le dit la règle du repas complet. Compte leur préparation dans le temps annoncé.');
    expect(prompt).not.toContain('Associe-le à un féculent');
  });

  test('a ready recipe of the library comes before a house idea, even a rasam (owner, 2026-12-11)', () => {
    const prompt = chefSystemPrompt(false, null, true);
    expect(prompt).toContain('Une fiche de sa bibliothèque prête avec son stock passe avant une idée maison, même si elle ne fait pas un repas à elle seule (un rasam, un dal, une soupe)');
    expect(prompt).not.toContain('sont des accompagnements ou correspondent mal');
  });

  test('a meal from the stock alone drops the recipes the engine could not verify', () => {
    const kept = onlyCookable({ cookable_now: [{ id: 'rasam' }], almost_cookable: [{ id: 'rouget' }], verify_suggestions: [{ id: 'poire-de-boeuf' }], recent_suggestions: [{ id: 'poulet' }], excluded_suggestions: [{ id: 'carbonara' }] }) as Record<string, unknown[]>;
    expect(kept.cookable_now).toEqual([{ id: 'rasam' }]);
    expect(kept.almost_cookable).toEqual([]);
    expect(kept.verify_suggestions).toEqual([]);
    expect(kept.recent_suggestions).toEqual([]);
    expect(kept.excluded_suggestions).toEqual([{ id: 'carbonara' }]);
  });

  test('the two rules validated by the owner on 2026-12-10 open every prompt', () => {
    expect(ASSISTANT_VOICE).toContain('Quand la personne critique ta réponse ou ta compétence (« pas ouf », « décevant », « t\'es chef non ? », « tu manques d\'intelligence »), ne réponds jamais par des excuses seules.');
    expect(ASSISTANT_VOICE).toContain('Si elle t\'apprend un usage de son foyer (« chez nous, on l\'accompagne de… »), applique-le tout de suite');
    expect(ASSISTANT_VOICE).toContain('Un plat qui ne fait pas un repas à lui seul (rasam, dal, soupe, sauce, salade) se sert avec son féculent (le riz pour un rasam ou un dal).');
    expect(ASSISTANT_VOICE).toContain('propose ensuite en option un ou deux accompagnements qui vont avec : la cuisine indienne en a toujours (un curry, une viande tandoori, un légume sauté, un raïta). Cite d\'abord une recette de sa bibliothèque qui s\'y prête, sinon ce que son stock permet, et laisse-la choisir.');
  });

  test('a saved recipe is given with its quantities, not sent to its card (owner, 2026-12-11)', () => {
    for (const prompt of [chefSystemPrompt(false), chefSystemPrompt(false, null, true)]) {
      expect(prompt).toContain('Pour une fiche enregistrée, reprends les quantités et les étapes de read_recipe, ramenées au nombre de personnes du repas et arrondies à une mesure de cuisine ; ne renvoie pas à la fiche pour les quantités.');
      expect(prompt).toContain('L\'UI affiche déjà les cartes recettes en parallèle : ne recopie pas les ingrédients des autres cartes, mais donne ceux du plat que tu choisis, avec leurs quantités.');
      expect(prompt).not.toContain('invite à ouvrir la fiche');
    }
  });

  test('the announced time covers the whole meal, and dry chickpeas are not for tonight (owner, 2026-12-11)', () => {
    expect(ASSISTANT_VOICE).toContain('La durée annoncée couvre tout le repas, étapes longues comprises : jamais moins qu\'une étape que tu cites.');
    expect(ASSISTANT_VOICE).toContain('Quand une fiche annonce une durée plus courte que la somme de ses étapes (une marinade, un repos), annonce la somme.');
    expect(ASSISTANT_VOICE).toContain('Pour un repas du jour, ne propose pas de pois chiches ni de haricots secs, qui demandent un trempage de plusieurs heures puis une longue cuisson, sauf s\'ils sont en conserve ou déjà cuits.');
  });
});
