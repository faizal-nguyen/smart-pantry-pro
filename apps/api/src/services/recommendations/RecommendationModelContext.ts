import {NUTRIENTS,needsPurchase,type StockMissing} from '@smart/shared';
/** Compact model transport only. The UI and private action receipt keep the
 * original evidence; this module never filters or ranks recipes. */
const object = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown> : null;
const list = (value: unknown): unknown[] => Array.isArray(value) ? value : [];
const text = (value: unknown, max = 160) => typeof value === 'string' ? value.slice(0, max) : null;

function mayShareProfile(recipe: Record<string, unknown> | null, allowedProfileVersion?: number): boolean {
  return allowedProfileVersion !== undefined && recipe?.profile_version === allowedProfileVersion;
}

function portionsBelongOnCard(recipe: Record<string, unknown> | null, allowedProfileVersion?: number): boolean {
  const facts = object(recipe?.recipe_facts);
  return facts !== null && !mayShareProfile(recipe, allowedProfileVersion) &&
    (recipe?.servings ?? null) !== (facts.servings ?? null);
}

/** The portions of a recommended recipe the model may see: the household's only when the profile is shared with it. */
export function modelServings(recipe: Record<string, unknown>, allowedProfileVersion?: number): unknown {
  if (portionsBelongOnCard(recipe, allowedProfileVersion)) return undefined;
  return mayShareProfile(recipe, allowedProfileVersion) ? recipe.servings : object(recipe.recipe_facts)?.servings;
}

export function recommendationUsesCardPortions(value: unknown, allowedProfileVersion?: number): boolean {
  const result = object(value);
  return ['cookable_now', 'almost_cookable', 'verify_suggestions', 'recipes'].some(bucket =>
    list(result?.[bucket]).some(recipe => portionsBelongOnCard(object(recipe), allowedProfileVersion)));
}

export function recommendationProfileChanged(value: unknown, expectedVersion?: number): boolean {
  if (expectedVersion===undefined) return false;
  const result=object(value);
  if (!result) return false;
  const versions=[result.profile_version,...['cookable_now','almost_cookable','verify_suggestions','excluded_suggestions','recipes'].flatMap(key=>list(result[key]).map(item=>object(item)?.profile_version))];
  return versions.some(version=>typeof version==='number' && version!==expectedVersion);
}

/** Library matches missing several ingredients, passed to the model: the cards show more, the answer names a couple. */
const RECENT_FOR_MODEL = 2;

export function recommendationModelContext(value: unknown, allowedProfileVersion?: number): unknown | null {
  const result = object(value);
  if (!result) return null;
  const buckets = ['cookable_now', 'almost_cookable', 'verify_suggestions', 'excluded_suggestions', 'recipes'];
  if (result.pipeline_version !== 3 && !buckets.some(key => list(result[key]).some(item => {
    const recipe = object(item);
    return recipe?.profile_version !== undefined && !!recipe.constraints;
  }))) return null;

  const mayShare = (item: unknown) => mayShareProfile(object(item), allowedProfileVersion);
  const candidate = (item: unknown) => {
    const recipe = object(item) ?? {};
    const share = mayShare(item);
    const cardPortions = portionsBelongOnCard(recipe, allowedProfileVersion);
    const facts = share ? recipe : object(recipe.recipe_facts);
    const stock = object(facts?.availability), constraints = object(recipe.constraints), nutrition = object(facts?.nutrition);
    const reasons = list(recipe.reason_codes).map(object).filter(reason => reason &&
      (share || ['STOCK_AVAILABLE', 'STOCK_MISSING', 'STOCK_UNCERTAIN', 'TIME_UNKNOWN', 'NEAR_DATE'].includes(String(reason.code))))
      .slice(0, 3).map(reason => ({ code: reason!.code, text: text(reason!.text) }));
    if(!share && facts && stock) {
      reasons.splice(0,reasons.length,{code:stock.status==='available' ? 'STOCK_AVAILABLE' : stock.status==='missing' ? 'STOCK_MISSING' : 'STOCK_UNCERTAIN',
        text:stock.status==='available' ? 'Présence en stock ; vérifier les quantités et la conservation signalées.' : stock.status==='missing' ? 'Ingrédients manquants détaillés ci-dessous pour ces portions.' : 'Quantités ou conservation à vérifier.'});
    }
    return {
      id: recipe.id, name: text(recipe.name, 120), reference: { id: object(recipe.reference)?.id, source: object(recipe.reference)?.source },
      // Named by the request (« j'ai envie de ramen » → « Chicken Katsu Ramen »), marked by the agent.
      ...(recipe.requested_dish === true ? { requested_dish: true } : {}),
      meal_type: text(recipe.meal_type, 40),
      duration_minutes: recipe.duration_minutes,
      ...(object(recipe.goal_evidence) ? {goal_evidence:recipe.goal_evidence} : {}),
      ...(cardPortions ? { details_on_card: true } : {
        availability: { status: stock?.status ?? object(recipe.availability)?.status }, reason_codes: reasons,
      }),
      ...(facts && !cardPortions ? {
        servings: facts.servings,
        missing_total:list(stock?.missing).length,missing_complete:list(stock?.missing).length<=20,
        missing: list(stock?.missing).slice(0, 20).map(item => {
          const gap = object(item);
          return { ingredient_name: text(gap?.ingredient_name, 80), quantity: gap?.quantity, unit: text(gap?.unit, 30),reason:text(gap?.reason,50),is_essential:gap?.is_essential!==false,needs_purchase:needsPurchase({reason:gap?.reason as StockMissing['reason']}) };
        }),
      } : {}),
      ...(facts ? {
        nutrition: { status: nutrition?.status, coverage: nutrition?.coverage,
          per_serving:Object.fromEntries(NUTRIENTS.map(({key})=>[key,object(nutrition?.per_serving)?.[key] ?? null])),
          upper_bounds:list(nutrition?.upper_bounds).filter(key=>NUTRIENTS.some(field=>field.key===key)),
          sources: list(nutrition?.sources).slice(0, 3).map(item => ({ source: text(object(item)?.source, 40), base: text(object(item)?.base, 30), updated_at: text(object(item)?.updated_at, 40) })),
        },
        limitations: [...(cardPortions ? [] : list(stock?.uncertainties)), ...list(nutrition?.limitations),...(share ? list(constraints?.limitations) : [])].slice(0, 6).map(value => text(value)),
      } : {}),
      ...(share ? {
        constraints: { status: constraints?.status, findings: list(constraints?.findings).slice(0, 2).map(item => {
          const finding = object(item);
          return { code: finding?.code, ingredient: text(finding?.ingredient, 80), message: text(finding?.message) };
        }) },
        unavailable_criteria: list(recipe.unavailable_criteria).slice(0, 8).map(value => text(value, 40)),
      } : {}),
    };
  };
  const cookable = list(result.cookable_now).slice(0, 3);
  // The user's own words for this request, not profile data: shared even with a private profile.
  const requested = object(result.request_constraints);
  return {
    ...(requested ? { request_constraints: {
      exclude_ingredients: list(requested.exclude_ingredients).slice(0, 10).map(value => text(value, 80)),
      diets: list(requested.diets).slice(0, 8).map(value => text(value, 40)),
    } } : {}),
    cookable_now: cookable.map(candidate),
    almost_cookable: list(result.almost_cookable).slice(0, 3 - cookable.length).map(candidate),
    verify_suggestions: list(result.verify_suggestions).slice(0, 2).map(candidate),
    // The library matches that need several purchases, shown as cards under the answer: when nothing is cookable or
    // nearly, the model must know them (iPhone 2026-12-07: « aucune recette enregistrée » above a Chicken Katsu Ramen
    // card). Otherwise they would only pad an answer that has better options, unless the request names them: searched
    // by cuisine, the Chicken Katsu Ramen hid behind a salmon nearly cookable (bench 2026-12-11, plat.05).
    recent_suggestions: (cookable.length || list(result.almost_cookable).length
      ? list(result.recent_suggestions).filter(item => object(item)?.requested_dish === true) : list(result.recent_suggestions))
      .slice(0, RECENT_FOR_MODEL).map(candidate),
    excluded_suggestions: list(result.excluded_suggestions).filter(mayShare).slice(0, 2).map(candidate),
    ...(Array.isArray(result.recipes) ? { recipes: result.recipes.slice(0, 3).map(candidate) } : {}),
    note: 'Les cartes dans l’application portent les explications complètes. Seules les raisons présentes ici peuvent être expliquées. Ne déduisez aucune allergie ni besoin de santé et ne certifiez pas une compatibilité. Une exclusion de la demande (« sans X ») n’est appliquée que si elle figure dans request_constraints, et seulement d’après le nom des ingrédients.',
  };
}
