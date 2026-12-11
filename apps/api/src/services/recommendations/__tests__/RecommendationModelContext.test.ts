import { modelServings, recommendationModelContext } from '../RecommendationModelContext.js';

const recipe = {
  id: 'recipe', name: 'Riz', reference: { id: 'recipe', source: 'recipes' }, profile_version: 2,
  servings: 2, duration_minutes: 15,
  availability: { status: 'available', missing: [], uncertainties: [] },
  constraints: { status: 'compatible', findings: [{ code: 'DECLARED_ALLERGY', ingredient: 'Beurre', message: 'Allergie privée au lait.' }], limitations: [] },
  nutrition: { status: 'known', coverage: 1, per_serving: { proteinG: 8 }, limitations: [] },
  reason_codes: [{ code: 'STOCK_AVAILABLE', text: 'Stock renseigné.' }, { code: 'DECLARED_TASTE', text: 'Préférence privée pour le riz.' }],
};
const result = () => ({ pipeline_version: 3, profile_version: 2, cookable_now: [recipe], almost_cookable: [], verify_suggestions: [], excluded_suggestions: [recipe] });
test('a different private portion count leaves servings and scaled quantities on the recipe card',()=>{
  const value={...recipe,servings:99,recipe_facts:{servings:4,availability:{status:'missing',missing:[{ingredient_name:'Bouillon',quantity:800,unit:'ml',reason:'NOT_IN_STOCK'}],uncertainties:['Conservation à vérifier : lait.']},nutrition:recipe.nutrition}};
  const shaped=recommendationModelContext({...result(),cookable_now:[value]}) as {cookable_now:Array<Record<string,unknown>>};
  expect(shaped.cookable_now[0]).toMatchObject({name:'Riz',details_on_card:true,nutrition:{per_serving:{proteinG:8}}});
  expect(shaped.cookable_now[0]).not.toHaveProperty('servings');
  expect(shaped.cookable_now[0]).not.toHaveProperty('missing');
  expect(shaped.cookable_now[0]).not.toHaveProperty('availability');
  expect(JSON.stringify(shaped)).not.toMatch(/Allergie privée|99|800/);
  const matching = recommendationModelContext({...result(),cookable_now:[{...value,servings:4}]});
  expect(matching).toMatchObject({cookable_now:[{servings:4,missing:[{ingredient_name:'Bouillon',quantity:800,needs_purchase:true}]}]});
  expect(JSON.stringify(matching)).toContain('Conservation à vérifier');
});

test('a library match missing several ingredients reaches the model with what to buy, as its card shows it (iPhone 2026-12-07)', () => {
  const ramen = { ...recipe, id: 'ramen', name: 'Chicken Katsu Ramen', reference: { id: 'ramen', source: 'recipes' },
    availability: { status: 'missing', missing: [{ ingredient_name: 'Nouilles ramen', quantity: 200, unit: 'g', reason: 'NOT_IN_STOCK' }], uncertainties: [] } };
  const shaped = recommendationModelContext({ ...result(), cookable_now: [], recent_suggestions: [ramen, ramen, ramen] }, 2) as { recent_suggestions: Array<Record<string, unknown>> };
  expect(shaped.recent_suggestions).toHaveLength(2);
  expect(shaped.recent_suggestions[0]).toMatchObject({ name: 'Chicken Katsu Ramen', missing: [{ ingredient_name: 'Nouilles ramen', needs_purchase: true }] });
  const withCookable = recommendationModelContext({ ...result(), recent_suggestions: [ramen] }, 2) as { recent_suggestions: unknown[] };
  expect(withCookable.recent_suggestions).toEqual([]);
});
test('sharing disabled removes inferred profile details from model transport while preserving full UI evidence', () => {
  const original = result();
  const serialised = JSON.stringify(recommendationModelContext(original));
  expect(serialised).toContain('Stock renseigné');
  for (const privateText of ['Allergie privée', 'Beurre', 'Préférence privée', 'servings']) expect(serialised).not.toContain(privateText);
  expect(original.excluded_suggestions[0].constraints.findings[0].message).toBe('Allergie privée au lait.');
});
test('explicit sharing sends computed reasons for the exact confirmed profile version', () => {
  const serialised = JSON.stringify(recommendationModelContext(result(), 2));
  expect(serialised).toContain('Allergie privée');
  expect(serialised).toContain('Préférence privée');
});
test('a changed profile and legacy cookability tool results cannot inherit old consent', () => {
  expect(JSON.stringify(recommendationModelContext(result(), 1))).not.toContain('Allergie privée');
  expect(JSON.stringify(recommendationModelContext({ recipes: [recipe] }))).not.toContain('Préférence privée');
});
test('bounded recipe context remains complete JSON instead of cutting an evidence payload mid-object', () => {
  const long = { ...recipe, reason_codes: [{ code: 'TIME_FITS', text: 'x'.repeat(5000) }] };
  const transport = recommendationModelContext({ ...result(), cookable_now: Array(8).fill(long) }, 2);
  const parsed = JSON.parse(JSON.stringify(transport));
  expect(parsed.cookable_now).toHaveLength(3);
  expect(parsed.cookable_now[0].reason_codes[0].text).toHaveLength(160);
  expect(recommendationModelContext({ products: [] })).toBeNull();
});

test('the constraints of the current request reach the model even when the profile is private', () => {
  const shaped = { ...result(), request_constraints: { exclude_ingredients: ['crème'], diets: ['gluten_free'] } };
  expect(recommendationModelContext(shaped, undefined)).toMatchObject({ request_constraints: { exclude_ingredients: ['crème'], diets: ['gluten_free'] } });
  expect(recommendationModelContext(result(), undefined)).not.toHaveProperty('request_constraints');
});

test('stock gaps preserve purchase versus quantity checks and are not silently cut after three ingredients',()=>{
 const value={...recipe,availability:{status:'missing',uncertainties:[],missing:[
 {ingredient_name:'Beurre',quantity:25,unit:'g',reason:'UNIT_INCOMPATIBLE',is_essential:true},
 ...['Farine','Bouillon','Pain','Emmental'].map(ingredient_name=>({ingredient_name,quantity:100,unit:'g',reason:'NOT_IN_STOCK',is_essential:true})),
 ]}};
 const shaped=recommendationModelContext({...result(),cookable_now:[],almost_cookable:[value]},2) as {almost_cookable:Array<{missing_complete:boolean;missing:Array<{ingredient_name:string;needs_purchase:boolean}>}>};
 expect(shaped.almost_cookable[0].missing_complete).toBe(true);
 expect(shaped.almost_cookable[0].missing).toHaveLength(5);
 expect(shaped.almost_cookable[0].missing[0]).toMatchObject({ingredient_name:'Beurre',needs_purchase:false});
 expect(shaped.almost_cookable[0].missing[4]).toMatchObject({ingredient_name:'Emmental',needs_purchase:true});
});

test('a dish the request names reaches the model even when another is nearly cookable (bench 2026-12-11, plat.05)', () => {
  const ramen = { ...recipe, id: 'ramen', name: 'Chicken Katsu Ramen', reference: { id: 'ramen', source: 'recipes' } };
  const shaped = recommendationModelContext({ ...result(), recent_suggestions: [{ ...ramen, requested_dish: true }, { ...ramen, name: 'Bibimbap' }] }, 2) as
    { recent_suggestions: Array<Record<string, unknown>> };
  expect(shaped.recent_suggestions).toHaveLength(1);
  expect(shaped.recent_suggestions[0]).toMatchObject({ name: 'Chicken Katsu Ramen', requested_dish: true });
});

test('the portions the model may see: the household\'s with a shared profile, the request\'s otherwise, none when they stay on the card', () => {
  expect(modelServings({ ...recipe, servings: 2 }, 2)).toBe(2);
  expect(modelServings({ ...recipe, servings: 4, recipe_facts: { servings: 4 } })).toBe(4);
  expect(modelServings({ ...recipe, servings: 4, recipe_facts: { servings: 2 } })).toBeUndefined();
  expect(modelServings({ ...recipe, servings: 4 })).toBeUndefined();
});
