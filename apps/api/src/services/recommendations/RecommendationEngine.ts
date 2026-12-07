import {recipeMatchesCuisine,recipeNameMatchScore} from '@smart/shared';
import { createHash } from 'node:crypto';
import { classifyMemoryFact,ingredientNameTokens,mapLibraryRecipe,resolveRecipeImageUrl,normalizeIngredientName,calendarDaysUntil,calendarDate,type LibraryRecipeRow,type RecipeCatalogRow,type RecipeEvaluationInput,type RecipeEvaluation,type RecommendationReason } from '@smart/shared';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { MemoryService } from '../assistant/MemoryService.js';
import type { RecommendationEventWriter } from './RecommendationEventWriter.js';
import { extractRecipeFacets } from '../recipes/RecipeFacetExtractor.js';
import { NutritionProfileService,ProfileError } from './NutritionProfileService.js';
import { readPackagings } from '../stock/packagings.js';
import { evaluateConstraints,namesIngredient,qualifyLots,evaluateAvailability,scoreExplicitTaste,scoreNutritionGoal,vegetableCriterion,normalizeEquipment,UNCLEAR_REASONS,type IngredientProduct,type QualifiedLot } from './PersonalizationScoring.js';
import { evaluateRecipe } from './RecipeEvaluation.js';
import { requestConstraints,resolveExclusions } from './RequestConstraints.js';
import { scoreMemoryTaste } from './MemoryTasteScoring.js';
import { dailyPickKey,selectDailyPick } from './DailyPick.js';
import { sameMemoryPolicy } from '../assistant/MemoryPolicy.js';
import type { RecommendationContext,RecommendationResult,RecipeWithIngredients,RecommendedRecipeView,RecommendationScoreParts } from './types.js';

export interface RecommendationExecutionContext {
  userId:string;userClient:SupabaseClient;serviceClient?:SupabaseClient;now?:Date;
  conversationId?:string;assistantMessageId?:string;eventWriter?:RecommendationEventWriter;memoryService?:MemoryService;
}
type Interaction={ recipe_id:string|null;recipe_reference?:{ id:string;source:string }|null;feedback?:string|null;interaction_type:string;created_at:string;metadata?:{library_lifecycle?:boolean;action?:string} };
type History={ recipe_id:string|null;cooked_at:string;adjustments?:{ recipe_reference?:{ id:string;source:string } };voided_at?:string|null };
const fingerprint=(value:unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const recipeColumns='id,user_id,is_public,name,description,prep_time,cook_time,rest_time,servings,image_url,cuisine_category,meal_type,tags,difficulty,required_equipment,meal_style,created_at,updated_at,nutrition_info,recipe_ingredients(id,ingredient_name,quantity,unit,inventory_product_id,is_essential)';
const stockFingerprint=(lots:QualifiedLot[]) => fingerprint([...lots].sort((a,b)=>a.id.localeCompare(b.id)));
const clamp=(value:number) => Math.max(0,Math.min(1,value));
/** Every recipe of a library: 200 left 123 of 323 never suggested (audit 2026-11-07). */
const LIBRARY_POOL=1000;
// Recipe meal types as typed or imported: lunch and dinner dishes are the same main meals.
const MEAL_GROUPS:Record<string,'main'|'breakfast'|'snack'>={ dinner:'main',lunch:'main',main:'main',diner:'main',dejeuner:'main',plat:'main',
  breakfast:'breakfast','petit-dejeuner':'breakfast',petit_dejeuner:'breakfast',brunch:'breakfast',
  snack:'snack',appetizer:'snack',starter:'snack',entree:'snack',dessert:'snack',drink:'snack',boisson:'snack',gouter:'snack',apero:'snack',
  side:'snack',side_dish:'snack','side dish':'snack','side-dish':'snack',accompagnement:'snack',sauce:'snack' };
const mealKey=(value:string|null|undefined) => (value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
const mealGroup=(value:string|null|undefined) => MEAL_GROUPS[mealKey(value)];

/** The only scoring pipeline: explicit profile first, constraints before ranking,
 * qualified original lots, structured evidence, and no LLM or inferred-health input. */
export class RecommendationEngine {
  /** Detail uses the same ownership and personal customizations as evaluation. */
  async readRecipeForUser(ctx:RecommendationExecutionContext,reference:RecipeEvaluationInput['recipe']) {
    return this.loadRecipe(ctx,reference,true);
  }
  async libraryConstraintsForUser(ctx:RecommendationExecutionContext){
    const [recipes,{profile,legacyServerPresent}]=await Promise.all([this.loadRecipes(ctx,{}),new NutritionProfileService(ctx.userClient).read(ctx.userId)]);
    const ids=[...new Set(recipes.flatMap(r=>(r.recipe_ingredients??[]).map(i=>i.inventory_product_id).filter((id):id is string=>!!id)))];
    const products=await this.loadProducts(ctx,ids);
    return recipes.map(recipe=>{
      const result=evaluateConstraints(recipe,profile.settings,products);
      const pending=legacyServerPresent&&(profile.settings.allergies.length+profile.settings.diets.length+profile.settings.excludedIngredients.length>0);
      return {recipe:{id:recipe.id,source:recipe.source??'recipes' as const},status:pending&&result.status==='compatible'?'verify' as const:result.status};
    });
  }
  async evaluateForUser(ctx:RecommendationExecutionContext,input:RecipeEvaluationInput):Promise<RecipeEvaluation> {
    const [recipe,{ profile,legacyServerPresent },lots]=await Promise.all([
      this.loadRecipe(ctx,input.recipe),new NutritionProfileService(ctx.userClient).read(ctx.userId),this.loadInventory(ctx),
    ]);
    const ids=[...new Set((recipe.recipe_ingredients ?? []).map(item=>item.inventory_product_id).filter((id):id is string=>!!id))];
    const products=await this.loadProducts(ctx,ids);
    return evaluateRecipe(recipe,{ profile,settings:profile.settings,legacyServerPresent,lots,products,servings:input.servings,stockVersion:stockFingerprint(lots),now:ctx.now ?? new Date() });
  }

  async suggestForUser(ctx:RecommendationExecutionContext,input:RecommendationContext):Promise<RecommendationResult> {
    const { profile,legacyServerPresent }=await new NutritionProfileService(ctx.userClient).read(ctx.userId);
    const memoryPolicy = ctx.memoryService ? await ctx.memoryService.readPolicySafe(ctx.userId) : null;
    let memoryTaste: 'spicy' | 'mild' | null = null;
    let memoryBasis: unknown[] = [];
    if (memoryPolicy?.memoryEnabled && ctx.memoryService) try {
      const rows = await ctx.memoryService.modelMemories(ctx.userId, memoryPolicy, 200, 'deterministic');
      const taste = rows.find(m => (m.payload as { type?: string })?.type === 'taste');
      if (taste?.payload && 'value' in taste.payload && (taste.payload.value === 'spicy' || taste.payload.value === 'mild')) memoryTaste = taste.payload.value;
      memoryBasis = rows.map(m => ({ id: m.id, version: m.version, payload: m.payload }));
    } catch { /* Unknown authorization/data stays neutral. */ }
    const temporary = input.requestText ?? input.query ?? '';
    const temporaryTaste = /ce soir|ce midi|pour ce repas|aujourd/iu.test(temporary) && /pas [eé]pic|doux|pas piquant/iu.test(temporary);
    if (temporaryTaste) {
      memoryTaste = 'mild'; memoryBasis = [{ temporary: 'mild' }];
    }
    const now=ctx.now ?? new Date(),settings={ ...profile.settings,diets:[...profile.settings.diets] };
    const currentFact = classifyMemoryFact(temporary);
    const requestConstraint = currentFact?.payload.type === 'profile' &&
      ['allergies','excludedIngredients','diets'].includes(currentFact.payload.field ?? '') && Array.isArray(currentFact.payload.value)
      ? currentFact.payload : null;
    if (requestConstraint) {
      const field = requestConstraint.field as 'allergies' | 'excludedIngredients' | 'diets';
      const values = [...new Set([...settings[field], ...(requestConstraint.value as string[])])];
      if (field === 'diets') settings.diets = values as typeof settings.diets;
      else settings[field] = values;
    }
    if (input.dietaryFlag==='vegetarien' && !settings.diets.includes('vegetarian')) settings.diets.push('vegetarian');
    if (input.dietaryFlag==='vegan' && !settings.diets.includes('vegan')) settings.diets.push('vegan');
    // « Et sans crème ? »: exclusions said now or passed by the tool hold for this call only.
    const said=requestConstraints(temporary);
    settings.diets=[...new Set([...settings.diets,...said.diets])];
    const [recipes,lots,interactions,history]=await Promise.all([this.loadRecipes(ctx,input),this.loadInventory(ctx),this.loadInteractions(ctx),this.loadHistory(ctx)]);
    const productIds=[...new Set(recipes.flatMap(recipe=>(recipe.recipe_ingredients ?? []).map(item=>item.inventory_product_id).filter(Boolean)))];
    const products=await this.loadProducts(ctx,productIds);
    // A said phrase counts only when it names a food these recipes or the registry know, so
    // « sans os » neither filters nor is reported as applied. Tool terms are the model's reading.
    const same=(a:string,b:string)=>ingredientNameTokens(a).join(' ')===ingredientNameTokens(b).join(' ');
    const requestedExclusions=[...(input.excludedIngredients ?? []).map(term=>term.trim().toLowerCase().slice(0,80)),
      ...resolveExclusions(said.phrases,term=>namesIngredient(term,recipes))]
      .filter((term,index,all)=>term && all.findIndex(other=>same(other,term))===index).slice(0,10);
    settings.excludedIngredients=[...settings.excludedIngredients,...requestedExclusions.filter(term=>!settings.excludedIngredients.some(known=>same(known,term)))];
    const requestDiets=[...new Set([...said.diets,...(requestConstraint?.field==='diets' ? requestConstraint.value as string[] : []),
      ...(input.dietaryFlag==='vegetarien' ? ['vegetarian'] : input.dietaryFlag==='vegan' ? ['vegan'] : [])])];
    const requestExcluded=[...requestedExclusions,...(requestConstraint?.field==='excludedIngredients' ? requestConstraint.value as string[] : [])]
      .filter((term,index,all)=>all.findIndex(other=>same(other,term))===index);
    const requested=requestExcluded.length || requestDiets.length ? { exclude_ingredients:requestExcluded,diets:requestDiets } : null;
    const requestView=requested ? { request_constraints:requested } : {};
    const stockVersion=stockFingerprint(lots);
    // Read authoritative inputs before cache: profile, date, edited recipes, product
    // provenance, feedback and cooked history all participate, even on direct writes.
    const key='chef-evidence-v2:'+fingerprint({ owner:ctx.userId,profile,effectiveSettings:settings,memoryBasis,memoryRevision:memoryPolicy?.revision ?? null,stockVersion,day:calendarDate(now),input:{ ...input,requestText:undefined },recipes,products:[...products],interactions,history });
    if (ctx.eventWriter) {
      try { const cached=await ctx.eventWriter.readCache(ctx.userId,key);if (cached.hit && !cached.expired && cached.hit.result.pipeline_version===3) {
        if (!ctx.memoryService || sameMemoryPolicy(memoryPolicy, await ctx.memoryService.readPolicySafe(ctx.userId))) return { ...cached.hit.result,...requestView };
        return this.suggestForUser({ ...ctx, memoryService: undefined }, input);
      } } catch { /* Fresh computation remains authoritative. */ }
    }
    const limit=Math.min(20,input.limitPerBucket ?? 3),threshold=input.almostThreshold ?? 3;
    // A time picked for this meal, or a quick goal, filters. The usual time of a profile only ranks:
    // the old preferences' defaults (30 + 45 min) hid every longer recipe (iPhone 2026-11-08).
    const quick=input.goal==='quick' || settings.goals.includes('quick');
    const hardTime=input.timeLimitMinutes ?? (quick ? settings.usualTimeMinutes ?? 20 : undefined);
    const effectiveTime=hardTime ?? settings.usualTimeMinutes ?? undefined;
    const cookable:RecommendedRecipeView[]=[],almost:RecommendedRecipeView[]=[],verify:RecommendedRecipeView[]=[],excluded:RecommendedRecipeView[]=[],recent:RecommendedRecipeView[]=[];
    for (const recipe of recipes) {
      const servings=input.servings ?? settings.usualServings ?? (recipe.servings && recipe.servings>0 ? recipe.servings : null);
      const evaluation=evaluateRecipe(recipe,{ profile,settings,legacyServerPresent,lots,products,servings,stockVersion,now });
      const { duration_minutes:minutes,constraints,availability,nutrition }=evaluation;
      const taste=scoreExplicitTaste(recipe,settings);
      const rememberedTaste = scoreMemoryTaste(recipe, memoryTaste, temporaryTaste);
      const reasons:RecommendationReason[]=[],unavailable:string[]=[];
      const essential=(recipe.recipe_ingredients ?? []).filter(item=>item.is_essential!==false);
      // To buy: absent or short. In stock with an amount that does not convert: present, to check.
      const essentialMissing=availability.missing.filter(item=>item.is_essential);
      const unknown=essentialMissing.filter(item=>UNCLEAR_REASONS.includes(item.reason)),gaps=essentialMissing.filter(item=>!UNCLEAR_REASONS.includes(item.reason));
      const stockScore=essential.length ? clamp(1-(gaps.length+unknown.length/2)/essential.length) : 0;
      reasons.push({ code:availability.status==='available' ? 'STOCK_AVAILABLE' : availability.status==='missing' ? 'STOCK_MISSING' : 'STOCK_UNCERTAIN',text:availability.status==='available' ? 'Ingrédients présents dans ton stock pour les portions demandées.' : availability.status==='missing' ? `${gaps.length} ingrédient(s) à acheter.` : 'Portions ou ingrédients de la recette à vérifier.' });
      const eligible=qualifyLots(lots,now).eligible,used=new Set(availability.allocations.map(item=>item.inventory_id));
      // A date counts for anti-waste even when its kind (DLC or DDM) is unknown, the default of most lots.
      const dated=eligible.filter(lot=>used.has(lot.id) && calendarDaysUntil(lot.expiry_date,now)!==null);
      const near=dated.filter(lot=>{ const days=calendarDaysUntil(lot.expiry_date,now)!;return days>=0 && days<=(input.nearExpiryDays ?? 7); });
      const expiry=near.length ? Math.max(...near.map(lot=>{ const days=calendarDaysUntil(lot.expiry_date,now)!;return days===0 ? 1 : days<=3 ? 0.8 : 0.4; })) : 0;
      if (near.length) reasons.push({ code:'NEAR_DATE',text:`Utilise ${near[0].product_name}, date renseignée dans ${calendarDaysUntil(near[0].expiry_date,now)} jour(s).` });
      else if (!dated.length) unavailable.push('expiry');
      if (minutes===null) { unavailable.push('time');reasons.push({ code:'TIME_UNKNOWN',text:'Durée totale à vérifier.' }); }
      else if (effectiveTime && minutes<=effectiveTime) reasons.push({ code:'TIME_FITS',text:`Durée enregistrée ${minutes} min, dans les ${effectiveTime} min disponibles.` });
      for (const text of taste.reasons) reasons.push({ code:'DECLARED_TASTE',text });
      if (rememberedTaste.reason) reasons.push({ code:'DECLARED_TASTE',text:rememberedTaste.reason });
      if (!taste.available && !rememberedTaste.available) unavailable.push('taste');
      const matching=(interactions ?? []).filter(item=>(item.recipe_reference ? item.recipe_reference.id===recipe.id && item.recipe_reference.source===(recipe.source ?? 'recipes') : recipe.source==='recipes' && item.recipe_id===recipe.id));
      const latest=matching.find(item=>!!item.feedback);
      const daysAgo=latest ? Math.max(0,(now.getTime()-new Date(latest.created_at).getTime())/86400000) : Infinity;
      let feedbackScore=0;
      if (latest?.feedback==='repeat') { feedbackScore=0.6;reasons.push({ code:'FEEDBACK',text:'Vous avez choisi « à refaire ».' }); }
      if (latest?.feedback==='dislike') { feedbackScore=-1;reasons.push({ code:'FEEDBACK',text:'Vous avez indiqué ne pas aimer cette recette.' }); }
      if (latest?.feedback==='too_long' && daysAgo<=30) { feedbackScore=effectiveTime ? -0.8 : -0.4;reasons.push({ code:'FEEDBACK',text:'Vous avez trouvé cette recette trop longue.' }); }
      const declaredCooks=matching.filter(i=>i.interaction_type==='cooked'&&i.metadata?.library_lifecycle===true&&i.metadata.action==='cooked').map(i=>({cooked_at:i.created_at}));
      const cooked=[...declaredCooks,...(history ?? []).filter(item=>item.adjustments?.recipe_reference ? item.adjustments.recipe_reference.id===recipe.id && item.adjustments.recipe_reference.source===recipe.source : recipe.source==='recipes' && item.recipe_id===recipe.id)].sort((a,b)=>b.cooked_at.localeCompare(a.cooked_at));
      const hasHistory=!!history?.length||!!interactions?.some(i=>i.metadata?.library_lifecycle===true&&i.metadata.action==='cooked');
      const novelty=hasHistory ? cooked.length ? clamp(Math.min(30,(now.getTime()-new Date(cooked[0].cooked_at).getTime())/86400000)/30) : 1 : null;
      if (novelty===null) unavailable.push('variety');else if (settings.goals.includes('variety') && !cooked.length) reasons.push({ code:'VARIETY',text:'Pas cuisinée dans l’historique disponible.' });
      const nutritionFit=scoreNutritionGoal(nutrition,settings,input.goal);
      if (nutritionFit===null) unavailable.push('nutrition');
      else reasons.push({ code:'NUTRITION_GOAL',text:`Estimation par portion : ${nutrition.per_serving.proteinG ?? '—'} g de protéines, ${nutrition.per_serving.fiberG ?? '—'} g de fibres ; objectif culinaire choisi.` });
      if (settings.equipment.length && !recipe.required_equipment) { unavailable.push('equipment');reasons.push({ code:'EQUIPMENT_UNKNOWN',text:'Matériel de la recette non renseigné.' }); }
      const missingEquipment=recipe.required_equipment?.filter(item=>!settings.equipment.some(value=>normalizeEquipment(value)===normalizeEquipment(item))) ?? [];
      const craving=input.craving && input.craving!=='any' && recipe.meal_style===input.craving;
      if (craving) reasons.push({ code:'CRAVING',text:'Style du repas renseigné correspondant à votre envie.' });
      const effort=settings.skill && recipe.difficulty ? clamp(1-Math.max(0,recipe.difficulty-(settings.skill==='beginner' ? 2 : settings.skill==='intermediate' ? 4 : 5))/3) : 0;
      if (!settings.skill || !recipe.difficulty) unavailable.push('skill');
      if (input.mealType && !recipe.meal_type) unavailable.push('meal_type');
      const mealFit=input.mealType && recipe.meal_type ? mealKey(recipe.meal_type)===mealKey(input.mealType) || (mealKey(recipe.meal_type)==='diner' && input.mealType==='dinner') || (mealKey(recipe.meal_type)==='dejeuner' && input.mealType==='lunch') ? 1 : 0 : 0;
      if (interactions===null) { unavailable.push('feedback');availability.uncertainties.push('Vos retours précédents ne peuvent pas être vérifiés.'); }
      const vegetables=vegetableCriterion(recipe);
      if (settings.goals.includes('vegetables')) reasons.push({ code:'KNOWN_VEGETABLES',text:vegetables.names.length ? `Contient ${vegetables.names.length} légume(s) identifié(s) dans les ingrédients : ${vegetables.names.join(', ')}.` : 'Aucun légume identifié dans la liste connue ; aucun apport végétal inventé.' });
      const parts:RecommendationScoreParts={ cookability:stockScore,expiryUrgency:expiry,preferenceMatch:Math.max(-1,Math.min(1,taste.score+rememberedTaste.score+feedbackScore)),timeFit:minutes===null ? 0 : effectiveTime ? clamp(1-minutes/(effectiveTime*2)) : clamp(1-minutes/180),novelty,nutritionFit,effortFit:effort,missingPenalty:threshold>0 ? Math.min(1,gaps.length/threshold) : gaps.length ? 1 : 0 };
      // Inactive goals remove an axis for every candidate. A missing value on an
      // active axis contributes zero, so incomplete data cannot gain a bonus.
      const nutritionActive=settings.goals.some(goal=>['protein','more_fiber'].includes(goal)) || input.goal==='high_protein' || input.goal==='light';
      const varietyActive=settings.goals.includes('variety') && hasHistory;
      const expiryWeight=settings.goals.includes('anti_waste') || input.goal==='anti_waste' ? 23 : 18;
      const maxWeight=40+expiryWeight+14+10+(input.mealType ? 6 : 0)+(settings.skill ? 6 : 0)+(nutritionActive ? 10 : 0)+(varietyActive ? 7 : 0)+(settings.goals.includes('vegetables') ? 6 : 0)+(input.craving && input.craving!=='any' ? 4 : 0);
      const raw=parts.cookability*40+mealFit*6+expiry*expiryWeight+parts.preferenceMatch*14+parts.timeFit*10+effort*6+(nutritionActive ? (nutritionFit ?? 0)*10 : 0)+(varietyActive ? (novelty ?? 0)*7 : 0)+(craving ? 4 : 0)+(settings.goals.includes('vegetables') ? vegetables.score*6 : 0)-parts.missingPenalty*20;
      const view:RecommendedRecipeView={ id:recipe.id,name:recipe.name,prep_time:recipe.prep_time,cook_time:recipe.cook_time,image_url:recipe.image_url,image_origin:recipe.image_origin,
        description:recipe.description,servings,cuisine_category:recipe.cuisine_category,meal_type:recipe.meal_type,tags:recipe.tags,
        total_essential:essential.length,linked_essential:essential.length-unknown.length,missing_count:gaps.length,missing_ingredients:gaps.map(item=>item.ingredient_name),
        unlinked:!!unknown.length,unlinked_count:unknown.length,unknown_ingredients:unknown.map(item=>item.ingredient_name),
        score_total:Math.round(Math.max(0,Math.min(100,raw/maxWeight*100))),score_parts:parts,reasons:reasons.map(item=>item.text),reason_codes:reasons,
        ...evaluation,unavailable_criteria:unavailable,
        recipe_facts:{servings:input.servings ?? recipe.servings ?? null,
          availability:evaluateAvailability(recipe,lots,input.servings ?? recipe.servings ?? 1,now),nutrition},
        expiring_ingredients_used:near.map(lot=>({ product_id:lot.product_id,product_name:lot.product_name,days_to_expiry:calendarDaysUntil(lot.expiry_date,now)! })),
        suggested_actions:['open_recipe',...(availability.missing.length ? ['add_missing_to_shopping' as const] : []),'plan_recipe'] };
      if (input.goal==='light' || input.goal==='high_protein') {
        const key=input.goal==='light' ? 'energyKcal' : 'proteinG';
        const value=nutrition.coverage===1 && ['known','estimated'].includes(nutrition.status) && !nutrition.upper_bounds?.includes(key)
          ? nutrition.per_serving[key] : null;
        view.goal_evidence={goal:input.goal,status:value===null ? 'unknown' : input.goal==='high_protein' && value<20 ? 'not_met' : 'documented',
          value,unit:input.goal==='light' ? 'kcal' : 'g',criterion:input.goal==='light'
            ? 'Classement comparatif par énergie estimée par portion, du moins au plus énergétique ; aucune cible de santé personnelle.'
            : 'Critère culinaire de sélection : au moins 20 g de protéines estimées par portion, sans certification nutritionnelle.'};
      }
      if (constraints.status==='incompatible') { excluded.push(view);continue; }
      if (hardTime && minutes!==null && minutes>hardTime) continue;
      if (latest?.feedback==='dislike') { excluded.push(view);continue; }
      if (view.goal_evidence && view.goal_evidence.status!=='documented') {
        view.unavailable_criteria.push(view.goal_evidence.status==='unknown' ? 'goal_nutrition_unknown' : 'goal_not_met');
        verify.push(view);continue;
      }
      if (interactions===null || constraints.status==='verify' || (hardTime && minutes===null) || missingEquipment.length || (latest?.feedback==='not_today' && daysAgo<1)) {
        if (missingEquipment.length) view.availability.uncertainties.push(`Matériel manquant : ${missingEquipment.join(', ')}.`);
        if (latest?.feedback==='not_today' && daysAgo<1) view.reason_codes.push({ code:'FEEDBACK',text:'Vous avez choisi « pas aujourd’hui » ; suggestion suspendue pendant 24 h.' });
        verify.push(view);continue;
      }
      if (!essential.length || availability.status==='verify') { verify.push(view);continue; }
      if (gaps.length===0) cookable.push(view);
      else if (gaps.length<=threshold) almost.push(view);else recent.push(view);
    }
    const goalRank=(view:RecommendedRecipeView)=>view.goal_evidence?.status==='documented' ? 2 : view.goal_evidence?.status==='not_met' ? 1 : 0;
    // Home fix 2026-12-06: only a day before today counts (Paris calendar), the latest of them. Shown
    // today, the meal of the day keeps its rank until midnight instead of changing after one glance.
    // Days since that exposure, by `source:id`, read once (2026-12-07): the recipe of the day uses them too.
    const lastShown=new Map<string,number>();
    for (const item of interactions ?? []) {
      if (item.metadata?.library_lifecycle!==true || item.metadata.action!=='shown' || !item.recipe_reference) continue;
      const ago=-(calendarDaysUntil(item.created_at,now) ?? 0),key=dailyPickKey({ reference:item.recipe_reference });
      if (ago>0 && ago<(lastShown.get(key) ?? Number.POSITIVE_INFINITY)) lastShown.set(key,ago);
    }
    const rotationPenalty=(view:RecommendedRecipeView)=>{
      const ago=lastShown.get(dailyPickKey(view));
      return ago===undefined ? 0 : ago<2 ? 15 : ago<7 ? 7 : 0;
    };
    for(const bucket of [cookable,almost,verify,excluded,recent])for(const view of bucket){
      const penalty=rotationPenalty(view);
      if(penalty){view.score_total=Math.max(0,view.score_total-penalty);view.reason_codes.push({code:'VARIETY',text:'Recette déjà montrée récemment ; priorité réduite pour varier les idées.'});}
    }
    const sort=(a:RecommendedRecipeView,b:RecommendedRecipeView)=>
      ((input.goal==='light' || input.goal==='high_protein') ? goalRank(b)-goalRank(a) : 0) ||
      (input.goal==='light' && a.goal_evidence?.status==='documented' && b.goal_evidence?.status==='documented'
        ? (a.goal_evidence.value! - b.goal_evidence.value!) : 0) || b.score_total-a.score_total || a.name.localeCompare(b.name) || a.id.localeCompare(b.id);
    for (const bucket of [cookable,almost,verify,excluded,recent]) bucket.sort(sort);
    const selected=new Set([...cookable,...almost].sort(sort).slice(0,limit).map(recipe=>`${recipe.reference.source}:${recipe.id}`));
    // Home fix 2026-12-07: the recipe of the day, among every dish cookable for this meal when there are two or
    // more (a dessert, a sauce or a breakfast labelled as such stays out of a main meal), else among the best ideas.
    const dailyPick=()=>{
      const wanted=mealGroup(input.mealType) ?? 'main';
      const meals=cookable.filter(view=>{ const group=mealGroup(view.meal_type) ?? (view.tags ?? []).map(mealGroup).find(Boolean);return !group || group===wanted; });
      const pool=meals.length>=2 ? meals : [...cookable,...almost].filter(view=>selected.has(dailyPickKey(view)));
      return selectDailyPick(pool,{ date:calendarDate(now) ?? '',owner:ctx.userId,lastShown,keep:input.dailyPick?.keep });
    };
    const result:RecommendationResult={ cookable_now:cookable.filter(recipe=>selected.has(`${recipe.reference.source}:${recipe.id}`)),almost_cookable:almost.filter(recipe=>selected.has(`${recipe.reference.source}:${recipe.id}`)),recent_suggestions:input.includeRecentFallback===false ? [] : recent.slice(0,limit).map(recipe=>({ ...recipe,description:recipe.description ?? null,servings:recipe.servings ?? null,cuisine_category:recipe.cuisine_category ?? null,meal_type:recipe.meal_type ?? null,tags:recipe.tags ?? null })),
      verify_suggestions:verify.slice(0,limit),excluded_suggestions:excluded.slice(0,limit),total_user_recipes:recipes.length,pipeline_version:3,profile_version:profile.version,memory_revision:memoryPolicy?.revision,calculated_at:now.toISOString(),has_constraints:settings.allergies.length+settings.diets.length+settings.excludedIngredients.length>0,...requestView,
      ...(input.dailyPick ? { daily_pick:dailyPick() } : {}) };
    if (ctx.memoryService && !sameMemoryPolicy(memoryPolicy, await ctx.memoryService.readPolicySafe(ctx.userId)))
      return this.suggestForUser({ ...ctx, memoryService: undefined }, input);
    // No sensitive input or raw conversation goes into ordinary recommendation events.
    if (ctx.eventWriter) {
      try { result.event_id=await ctx.eventWriter.recordEvent({ userId:ctx.userId,conversationId:ctx.conversationId ?? null,assistantMessageId:ctx.assistantMessageId ?? null,requestText:null,context:input,result }); } catch { /* Optional event receipt; no false domain success. */ }
      if (!requestConstraint && !temporaryTaste && !requested) try { await ctx.eventWriter.writeCache({ userId:ctx.userId,cacheKey:key,payload:result }); } catch { /* Computed result remains valid. */ }
    }
    return result;
  }
  private libraryRecipe(row:LibraryRecipeRow):RecipeWithIngredients {
    const mapped=mapLibraryRecipe(row);
    return { ...mapped,recipe_ingredients:mapped.inlineIngredients.map((ingredient,index)=>({
      ...ingredient,id:mapped.id+':'+index,quantity:ingredient.quantity ?? null,is_essential:ingredient.is_essential!==false,inventory_product_id:ingredient.inventory_product_id ?? null,
    })),required_equipment:row.catalog_recipe?.required_equipment ?? null,meal_style:row.catalog_recipe?.meal_style ?? null } as RecipeWithIngredients;
  }
  private catalogRecipe(row:RecipeCatalogRow & { ingredients_json?:unknown }):RecipeWithIngredients {
    return { ...this.libraryRecipe({ id:row.id,user_id:'',is_from_catalog:true,catalog_recipe:row,created_at:row.created_at,updated_at:row.updated_at }),source:'recipes_catalog' };
  }
  private async loadRecipe(ctx:RecommendationExecutionContext,reference:RecipeEvaluationInput['recipe'],detail=false):Promise<RecipeWithIngredients> {
    if (reference.source==='recipes') {
      const { data,error }=await ctx.userClient.from('recipes').select(detail ? recipeColumns+',instructions,source_url,source_name,source_metadata' : recipeColumns).eq('id',reference.id)
        .or('user_id.eq.'+ctx.userId+',is_public.eq.true').maybeSingle();
      if (error) throw new Error('RECIPE_DATA_UNAVAILABLE');
      if (!data) throw new ProfileError('RECIPE_NOT_FOUND',404);
      const row=data as unknown as RecipeWithIngredients;
      return { ...row,source:'recipes',image_url:resolveRecipeImageUrl(row.image_url) };
    }
    if (reference.source==='user_recipes') {
      const { data,error }=await ctx.userClient.from('user_recipes').select('*,catalog_recipe:recipes_catalog(*)')
        .eq('user_id',ctx.userId).eq('id',reference.id).maybeSingle();
      if (error) throw new Error('RECIPE_DATA_UNAVAILABLE');
      if (!data) throw new ProfileError('RECIPE_NOT_FOUND',404);
      return this.libraryRecipe(data as LibraryRecipeRow);
    }
    const { data,error }=await ctx.userClient.from('recipes_catalog').select('*').eq('id',reference.id).maybeSingle();
    if (error) throw new Error('RECIPE_DATA_UNAVAILABLE');
    if (!data) throw new ProfileError('RECIPE_NOT_FOUND',404);
    return this.catalogRecipe(data as RecipeCatalogRow & { ingredients_json?:unknown });
  }
  private async loadRecipes(ctx:RecommendationExecutionContext,input:RecommendationContext):Promise<RecipeWithIngredients[]> {
    const query=ctx.userClient.from('recipes').select(recipeColumns).eq('user_id',ctx.userId).order('created_at',{ ascending:false }).limit(LIBRARY_POOL);
    const [own,library,catalog]=await Promise.all([query,ctx.userClient.from('user_recipes').select('*,catalog_recipe:recipes_catalog(*)').eq('user_id',ctx.userId).limit(LIBRARY_POOL),ctx.userClient.from('recipes_catalog').select('*').order('created_at',{ ascending:false }).limit(200)]);
    for (const row of [own,library,catalog]) if (row.error) throw new Error('RECIPE_DATA_UNAVAILABLE');
    const libraryRows=(library.data ?? []) as LibraryRecipeRow[],catalogOwned=new Set(libraryRows.map(row=>row.recipe_id));
    const rows=[...(own.data ?? []).map(row=>({ ...row,source:'recipes',image_url:resolveRecipeImageUrl(row.image_url) })),...libraryRows.map(row=>this.libraryRecipe(row)),...(catalog.data ?? []).filter(row=>!catalogOwned.has(row.id)).map(row=>this.catalogRecipe(row as RecipeCatalogRow & { ingredients_json?:unknown }))] as RecipeWithIngredients[];
    const left=new Set(input.excludeRecipeIds ?? []);
    return rows.filter(recipe=>{
      // V11-01 E4a: out of the pool before any ranking or limit, under its id or its catalogue identity.
      if (left.has(recipe.id) || (recipe.canonicalId && left.has(recipe.canonicalId))) return false;
      if (input.query && !recipeNameMatchScore(recipe.name,input.query)) return false;
      if (input.cuisine && !recipeMatchesCuisine(recipe.cuisine_category,recipe.tags,input.cuisine)) return false;
      if (input.course) {
        const labels=[recipe.meal_type,...(recipe.tags ?? [])].map(value=>mealKey(value));
        const course=labels.some(value=>['dessert','desserts'].includes(value)) ? 'dessert'
          : labels.some(value=>['entree','starter','appetizer'].includes(value)) ? 'starter'
          : labels.some(value=>['main','plat','dinner','lunch','diner','dejeuner'].includes(value)) ? 'main' : null;
        if (course!==input.course) return false;
      }
      // Lunch, dinner and « main » dishes stand in for each other (the exact type ranks first);
      // a dessert or a drink is not a dinner. Types outside the known groups stay candidates.
      const wanted=mealGroup(input.mealType),offered=mealGroup(recipe.meal_type);
      if (!input.course && !input.query && wanted && offered && wanted!==offered) return false;
      const ingredients=recipe.recipe_ingredients ?? [];
      if (input.ingredient && !ingredients.some(item=>normalizeIngredientName(item.ingredient_name).includes(normalizeIngredientName(input.ingredient!)))) return false;
      if (input.proteinFamily || input.proteinCut) {
        const facets=extractRecipeFacets(ingredients.map(item=>({ name:item.ingredient_name })));
        if (input.proteinFamily && !facets.protein_families.includes(input.proteinFamily)) return false;
        if (input.proteinCut && !(facets.protein_cuts as string[]).includes(input.proteinCut)) return false;
      }
      return true;
    });
  }
  private async loadInventory(ctx:RecommendationExecutionContext):Promise<QualifiedLot[]> {
    // V11-05 E9: each lot carries the packaging of its product, if the account entered one.
    const [{ data,error },packagings]=await Promise.all([
      ctx.userClient.from('inventory').select('id,product_id,quantity,unit,stock_version,expiry_date,date_kind,quantity_quality,location,notes,products(name,unit_type)').eq('user_id',ctx.userId),
      readPackagings(ctx.userClient,ctx.userId).catch(()=>{ throw new Error('STOCK_DATA_UNAVAILABLE'); }),
    ]);
    if (error) throw new Error('STOCK_DATA_UNAVAILABLE');
    return (data ?? []).map(row=>{ const product=Array.isArray(row.products) ? row.products[0] : row.products;return { ...row,quantity:Number(row.quantity),stock_version:Number(row.stock_version),unit:row.unit ?? product?.unit_type ?? null,product_name:product?.name ?? '',packaging:packagings.get(row.product_id) ?? null }; });
  }
  private async loadProducts(ctx:RecommendationExecutionContext,ids:string[]):Promise<Map<string,IngredientProduct>> {
    if (!ids.length) return new Map();
    const { data,error }=await ctx.userClient.from('products').select('id,name,nutrition_json,allergens_json,off_last_synced_at,enrichment_status,updated_at').in('id',ids);
    if (error) throw new Error('PRODUCT_DATA_UNAVAILABLE');
    return new Map((data ?? []).map(row=>[row.id,row]));
  }
  private async loadInteractions(ctx:RecommendationExecutionContext):Promise<Interaction[]|null> {
    const { data,error }=await ctx.userClient.from('recipe_interactions').select('recipe_id,recipe_reference,feedback,interaction_type,created_at,metadata').eq('user_id',ctx.userId).order('created_at',{ ascending:false }).limit(2000);
    return error ? null : data ?? [];
  }
  private async loadHistory(ctx:RecommendationExecutionContext):Promise<History[]|null> {
    const { data,error }=await ctx.userClient.from('cooking_journal_entries').select('recipe_id,cooked_at,adjustments').eq('user_id',ctx.userId).is('voided_at',null).order('cooked_at',{ ascending:false }).limit(200);
    return error ? null : data ?? [];
  }
}
