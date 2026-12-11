import { carnetScene, fixtureStorageKey, seedCarnetScene,seedRecipeLifeScene } from './carnet';
import { seedLibraryFacetsScene } from './libraryFacets';
/* Fictitious local QA data, persisted only on this dedicated localhost origin. */
export const OWNER = '00000000-0000-4000-8000-000000000001';
export const RECIPE = '30000000-0000-4000-8000-000000000001';
export const CATALOG = '60000000-0000-4000-8000-000000000001';
export const WRAPPER = '70000000-0000-4000-8000-000000000001';
const uuid = (prefix: string, n: number) => `${prefix}0000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
type Row = Record<string, unknown>;

/**
 * V11-05 E7: products followed by the restock, off the list (to verify: a threshold in packets and a
 * lot in grams; a deficit counted on an unverified lot; a staple none is left of), and storings: two
 * of « Beurre » make it a frequent purchase, the second of « Yaourts » was undone.
 */
function seedSuggestions() {
  const product = (n: number, name: string, unit: string) => ({ id: uuid('1',n), name, normalized_name: name.toLowerCase(), category: 'Autres', unit_type: unit });
  data.products.push(product(7,'Pâtes','paquet'),product(8,'Sel','kg'),product(9,'Café','paquet'),product(10,'Beurre','pièce'),product(11,'Yaourts','pièce'));
  const setting = (n: number, extra: Row) => ({ user_id: OWNER, product_id: uuid('1',n), is_staple: true, min_quantity: null, min_unit: null, settings_version: 0, ...extra });
  data.pantry_product_settings = [setting(7,{ min_quantity: 2, min_unit: 'paquet' }),setting(8,{ min_quantity: 1, min_unit: 'kg' }),setting(9,{})];
  const lot = (n: number, product: number, quantity: number, unit: string, quality: string) => ({ id: uuid('2',n), user_id: OWNER, product_id: uuid('1',product),
    quantity, unit, stock_version: 0, location: 'Placard', date_kind: 'unknown', quantity_quality: quality, expiry_date: null, created_at: '2026-11-20T10:00:00Z' });
  data.inventory.push(lot(7,7,500,'g','measured'),lot(8,8,0.25,'kg','unknown'),lot(9,9,0,'paquet','measured'));
  const command = (n: number, type: string, at: string, reverses: string | null = null) => ({ user_id: OWNER, command_id: uuid('8',n), command_type: type,
    payload_version: 1, payload: {}, result: {}, reverses_command_id: reverses, created_at: at });
  data.stock_commands = [command(1,'transfer_shopping','2026-11-01T10:00:00+00:00'),command(2,'transfer_shopping','2026-11-15T10:00:00+00:00'),
    command(3,'transfer_shopping','2026-11-20T10:00:00+00:00'),command(4,'undo_stock','2026-11-20T10:05:00+00:00',uuid('8',3)),
    command(5,'transfer_shopping','2026-11-08T10:00:00+00:00')];
  // Rows as the suggestions select them (the local client ignores the columns asked for).
  const stored = (n: number, commandId: number, product: number, at: string, quantity: number, unit: string) => {
    const line = { id: uuid('5',20+n), user_id: OWNER, product_id: uuid('1',product), quantity, unit, is_purchased: true };
    return { id: n, user_id: OWNER, command_id: uuid('8',commandId), inventory_id: uuid('2',30+n), created_at: at, delta: quantity, unit, source_shopping: line,
      shopping_id: line.id, product_id: line.product_id, quantity, listed_unit: unit };
  };
  data.stock_movements = [stored(1,1,10,'2026-11-01T10:00:00+00:00',2,'pièce'),stored(2,2,10,'2026-11-15T10:00:00+00:00',4,'pièce'),
    stored(3,3,11,'2026-11-20T10:00:00+00:00',8,'pièce'),stored(4,5,11,'2026-11-08T10:00:00+00:00',8,'pièce'),stored(5,1,9,'2026-11-01T10:00:00+00:00',2,'paquet')];
}
/**
 * V11-05 E9: a recipe in grams over lots counted in a packaging: « Tomates concassées » in boîtes with
 * its packaging (1 boîte = 400 g), « Huile d'olive » in a bouteille without one (asked when cooking).
 */
function seedPackaging() {
  const product = (n: number, name: string, unit: string) => ({ id: uuid('1',n), name, normalized_name: name.toLowerCase(), category: 'Épicerie', unit_type: unit });
  data.products.push(product(12,'Tomates concassées','boîte'),product(13,"Huile d'olive",'bouteille'));
  data.pantry_product_settings.push({ user_id: OWNER, product_id: uuid('1',12), is_staple: false, min_quantity: null, min_unit: null, settings_version: 2,
    equivalence_count_unit: 'boîte', equivalence_quantity: 400, equivalence_unit: 'g' });
  const lot = (n: number, product: number, quantity: number, unit: string) => ({ id: uuid('2',n), user_id: OWNER, product_id: uuid('1',product),
    quantity, unit, stock_version: 0, location: 'Placard', date_kind: 'unknown', quantity_quality: 'measured', expiry_date: null, created_at: '2026-11-20T10:00:00Z' });
  data.inventory.push(lot(12,12,2,'boîte'),lot(13,13,1,'bouteille'));
  const sauce = uuid('3',2);
  data.recipes.push({ id: sauce, user_id: OWNER, name: 'Sauce tomate', instructions: 'Chauffer l’huile.\nAjouter les tomates et mijoter.',
    servings: 4, prep_time: 5, cook_time: 20, difficulty: 1, tags: ['Maison'], is_public: false, created_at: '2026-11-20T10:00:00Z', updated_at: '2026-11-20T10:00:00Z' });
  data.recipe_ingredients.push({ id: uuid('4',12), recipe_id: sauce, ingredient_name: 'Tomates concassées', quantity: 200, unit: 'g',
    inventory_product_id: uuid('1',12), is_essential: true, order_index: 0 },
  { id: uuid('4',13), recipe_id: sauce, ingredient_name: "Huile d'olive", quantity: 2, unit: 'c. à soupe', inventory_product_id: uuid('1',13), is_essential: true, order_index: 1 });
}
export const data: Record<string, Row[]> = {
  user_profiles: [{ id: OWNER, user_id: OWNER, onboarding_completed: true, display_name: 'Test local' }],
  profiles: [{ id: OWNER, user_id: OWNER, onboarding_completed: true, display_name: 'Test local' }],
  products: ['Farine','Lait','Tomate','Pomme','Riz','Œuf'].map((name,index) => ({ id: uuid('1',index+1), name,normalized_name:name.toLowerCase(),
    category: 'Autres', unit_type: index === 0 || index === 4 ? 'kg' : index === 1 ? 'l' : 'pièce',
    nutrition_json: { source: 'manual', per100g: { energyKcal: 200, proteinG: 8,fiberG:3, carbsG: 30, fatG: 4 } },
  })),
  recipes: [{ id: RECIPE, user_id: OWNER, name: 'Pain maison', instructions: 'Mélanger les ingrédients.\nCuire le pain.',
    servings: 4, prep_time: 15, cook_time: 30, difficulty: 2, tags: ['Maison'], is_public: false,
    created_at: '2026-10-08T10:00:00Z', updated_at: '2026-10-08T10:00:00Z' }],
  recipe_ingredients: [{ id: uuid('4',1), recipe_id: RECIPE, ingredient_name: 'Farine', quantity: 200, unit: 'g',
    inventory_product_id: uuid('1',1), is_essential: true, order_index: 0 }],
  inventory: [{ id: uuid('2',1), user_id: OWNER, product_id: uuid('1',1), quantity: 1, unit: 'kg', stock_version: 0,
    location: 'Placard',date_kind:'best_before',quantity_quality:'measured', expiry_date: '2026-11-08', created_at: '2026-10-08T10:00:00Z' }],
  shopping_list: Array.from({ length: 6 },(_,index) => ({ id: uuid('5',index+1), user_id: OWNER,
    product_id: uuid('1',index+1), quantity: 1, unit: index === 0 || index === 4 ? 'kg' : index === 1 ? 'l' : 'pièce',
    stock_version: 0, is_purchased: false, priority: 1, created_at: '2026-10-08T10:00:00Z', updated_at: '2026-10-08T10:00:00Z',
    // V11-05 E6: aisles (two older names among them, one none) and line prices: known, unknown, one to review after a merge.
    store_section: ['Épicerie salée','Frais/Produits laitiers','Fruits & Légumes',null,'Épicerie salée','Crèmerie'][index],
    estimated_line_price: [1.15,null,2.4,null,null,3.2][index], line_price_review: index === 1 })),
  user_recipes: [], recipes_catalog: [], cooking_journal_entries: [],
  mobile_routine_preferences: [],routine_recipe_favorites: [],user_meal_preferences: [],nutrition_profiles:[],assistant_memory_items:[],recipe_interactions:[],recommendation_events:[],
  food_waste_events: [],
};
seedSuggestions();
seedPackaging();
if (carnetScene) seedCarnetScene(data,OWNER,RECIPE);
seedRecipeLifeScene(data,OWNER);
seedLibraryFacetsScene(data,OWNER);
try { Object.assign(data,JSON.parse(localStorage.getItem(fixtureStorageKey) ?? '{}')); } catch { /* New fixture. */ }
if (!data.recipes_catalog.some(row=>row.id===CATALOG)) data.recipes_catalog.push({ id:CATALOG,title:'Riz express',prep_time:5,cook_time:15,servings:2,instructions:'Rincer le riz.\nCuire le riz.',ingredients_json:[{ name:'Riz',amount:'100',unit:'g' }],tags:[],created_at:'2026-10-08T10:00:00Z',updated_at:'2026-10-08T10:00:00Z' });
if (!data.user_recipes.some(row=>row.id===WRAPPER)) data.user_recipes.push({ id:WRAPPER,user_id:OWNER,is_from_catalog:false,custom_title:'Soupe personnelle',custom_instructions:'Couper les tomates.\nFaire cuire.',custom_ingredients_json:[{ name:'Tomate',amount:'2',unit:'pièce' }],custom_modifications:{},personal_tags:[],collections:[],created_at:'2026-10-08T10:00:00Z',updated_at:'2026-10-08T10:00:00Z' });
// SVGs are explicitly labelled test images, never production recipe photos.
const recipe=data.recipes.find(row=>row.id===RECIPE);
if (recipe && !recipe.image_url) recipe.image_url='/scripts/fixtures/v10/assets/pain.svg';
const catalogue=data.recipes_catalog.find(row=>row.id===CATALOG)!;
if (!catalogue.photo_url) catalogue.photo_url='/scripts/fixtures/v10/assets/riz.svg';
const personal=data.user_recipes.find(row=>row.id===WRAPPER)!;
if (!personal.custom_photo_url) personal.custom_photo_url='/scripts/fixtures/v10/assets/soupe.svg';
const broken='30000000-0000-4000-8000-000000000002',absent='30000000-0000-4000-8000-000000000003';
if (!carnetScene && !data.recipes.some(row=>row.id===broken)) data.recipes.push({ ...recipe,id:broken,name:'Recette de test avec une image cassée et un titre assez long pour vérifier la lecture sur petit écran',image_url:'/scripts/fixtures/v10/assets/missing-image.jpg' });
if (!carnetScene && !data.recipes.some(row=>row.id===absent)) data.recipes.push({ ...recipe,id:absent,name:'Recette de test sans photo',image_url:null,prep_time:null });
/**
 * V11-06 E0: states for the visual captures, from the address; nothing is saved while one is set:
 * `empty=inventory,shopping_list` empties tables; `fail=food_waste_events` makes their reads fail;
 * `hold=1` keeps every read pending (the loading state).
 * V11-03 E1: `fail=library` refuses the library read; `fail=library-disabled` answers as with the rollback switch off.
 */
const states = new URLSearchParams(location.search);
for (const table of (states.get('empty') ?? '').split(',').filter(Boolean)) data[table] = [];
const transientState = ['empty', 'fail', 'hold'].some(key => states.has(key));
export function persistFixtureData() { if (!transientState) localStorage.setItem(fixtureStorageKey,JSON.stringify(data)); }
export const failures = { readErrors: (states.get('fail') ?? '').split(',').filter(Boolean), holdReads: states.get('hold') === '1', receiptUnreadable: false,receiptDuplicate: false,proposalExpired: false,menuChanged: false,nextCommand: false,nextReplyLost:false,evaluationOffline:false,memoryConflict:false,memoryOffline:false,memoryReplyLost:false,modelsOffline:false };
const session = { user: { id: OWNER, email: 'test@example.invalid', user_metadata: { full_name:carnetScene ? 'Foyer démo':'Test local' } }, access_token: 'local-test-only' };
type Answer = { data: unknown; error: { message: string } | null; count: number };
class Query implements PromiseLike<Answer> {
  private filters: Array<(row: Row) => boolean> = [];
  private mode = 'read'; private patch: Row = {}; private added: Row[] = []; private singleResult = false;
  private offset=0;private maximum=Infinity;private sorts:Array<[string,boolean]>=[];
  constructor(private table: string) {}
  select() { return this; }
  eq(key: string,value: unknown) { this.filters.push(row => row[key] === value); return this; }
  in(key: string,values: unknown[]) { this.filters.push(row => values.includes(row[key])); return this; }
  is(key: string,value: unknown) { this.filters.push(row => (row[key] ?? null) === value); return this; }
  lte(key:string,value:string|number) { this.filters.push(row=>row[key]!=null && String(row[key])<=String(value));return this; }
  gte(key:string,value:string|number) { this.filters.push(row=>row[key]!=null && String(row[key])>=String(value));return this; }
  not(key:string,operator:string,value:unknown) { if (operator==='is') this.filters.push(row=>(row[key] ?? null)!==value);return this; }
  or() { return this; }
  ilike(key:string,value:string) { const needle=value.replace(/^%|%$/g,'').replace(/\\([%_\\])/g,'$1').toLowerCase();this.filters.push(row=>String(row[key] ?? '').toLowerCase().includes(needle));return this; }
  gt(key: string,value: number) { this.filters.push(row => Number(row[key]) > value); return this; }
  // Several orders: the first one decides, the next ones break ties (as in PostgREST). Numbers compare as numbers.
  order(key:string,options?:{ ascending?:boolean }) { this.sorts.push([key,options?.ascending!==false]);return this; }
  limit(value:number) { this.maximum=value;return this; }
  range(from:number,to:number) { this.offset=from;this.maximum=to-from+1;return this; }
  abortSignal() { return this; }
  update(value: Row) { this.mode = 'update'; this.patch = value; return this; }
  insert(value: Row | Row[]) { this.mode = 'insert'; this.added = Array.isArray(value) ? value : [value]; return this; }
  upsert(value: Row | Row[]) { this.mode='upsert';this.added=Array.isArray(value) ? value:[value];return this; }
  delete() { this.mode = 'delete'; return this; }
  single() { this.singleResult = true; return this; }
  maybeSingle() { return this.single(); }
  then<TResult1 = Answer, TResult2 = never>(
    resolve?: ((value: Answer) => TResult1 | PromiseLike<TResult1>) | null,
    reject?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ): PromiseLike<TResult1 | TResult2> {
    if (this.mode === 'read' && failures.holdReads) return new Promise<TResult1 | TResult2>(() => undefined);
    if (this.mode === 'read' && failures.readErrors.includes(this.table)) {
      return Promise.resolve<Answer>({ data: null, error: { message: 'Lecture refusée dans le test local.' }, count: 0 }).then(resolve, reject);
    }
    let rows = data[this.table] ?? [];
    if (this.mode === 'upsert') {
      const all=data[this.table] ?? [];
      rows=this.added.map(row=>{
        const previous=all.find(item=>row.id ? item.id===row.id : item.user_id===row.user_id && (!row.recipe_id || row.recipe_id===item.recipe_id));
        if (previous) { Object.assign(previous,row);return previous; }
        const inserted={ id:crypto.randomUUID(),...row };all.push(inserted);return inserted;
      });data[this.table]=all;
    } else if (this.mode === 'insert') { rows = this.added.map(row => ({ id: crypto.randomUUID(), ...row })); data[this.table] = [...(data[this.table] ?? []),...rows]; }
    else {
      rows = rows.filter(row => this.filters.every(filter => filter(row)));
      if (this.mode === 'update') rows.forEach(row => Object.assign(row, this.patch, { stock_version: Number(row.stock_version ?? 0)+1 }));
      if (this.mode === 'delete') data[this.table] = (data[this.table] ?? []).filter(row => !rows.includes(row));
    }
    if (this.mode!=='read') persistFixtureData();
    const count=rows.length;
    if (this.sorts.length) rows=[...rows].sort((a,b)=>{
      for (const [key,ascending] of this.sorts) {
        const left=a[key],right=b[key];
        const order=typeof left==='number' && typeof right==='number' ? left-right : String(left ?? '').localeCompare(String(right ?? ''));
        if (order) return order*(ascending ? 1:-1);
      }
      return 0;
    });
    const mapped = rows.slice(this.offset,this.offset+this.maximum).map(row => ({ ...row,
      ...(row.product_id ? { product: data.products.find(product => product.id === row.product_id), products: data.products.find(product => product.id === row.product_id) } : {}),
      ...(this.table === 'weekly_meal_plans' ? { meal_plan_entries:(data.meal_plan_entries ?? []).filter(entry=>entry.meal_plan_id===row.id) } : {}),
      ...(this.table === 'recipes' ? { recipe_ingredients: data.recipe_ingredients.filter(ingredient => ingredient.recipe_id === row.id) } : {}),
      ...(this.table === 'user_recipes' && row.recipe_id ? { catalog_recipe: data.recipes_catalog.find(catalog=>catalog.id===row.recipe_id) } : {}),
    }));
    return Promise.resolve<Answer>({ data: this.singleResult ? mapped[0] ?? null : mapped, error: null, count }).then(resolve,reject);
  }
}
/**
 * Refonte, édition d'une recette : la fonction d'enregistrement (20261211120000), simulée. `&saveFails=changed`
 * (la recette a changé ailleurs), `invalid` ou `network` la fait échouer sans rien écrire.
 */
function updateRecipeWithIngredients(params: Row): { data: unknown; error: { message: string } | null } {
  const failure = states.get('saveFails');
  if (failure === 'changed') return { data: null, error: { message: 'RECIPE_CHANGED' } };
  if (failure === 'invalid') return { data: null, error: { message: 'INVALID_INGREDIENT' } };
  if (failure === 'network') return { data: null, error: { message: 'TypeError: Failed to fetch' } };
  const recipe = data.recipes.find(row => row.id === params.p_recipe_id && row.user_id === OWNER);
  if (!recipe) return { data: null, error: { message: 'RECIPE_NOT_FOUND' } };
  if (recipe.updated_at !== params.p_expected_updated_at) return { data: null, error: { message: 'RECIPE_CHANGED' } };
  const updatedAt = new Date().toISOString();
  Object.assign(recipe, params.p_recipe as Row, { updated_at: updatedAt, nutrition_info: null });
  const previous = data.recipe_ingredients.filter(row => row.recipe_id === recipe.id);
  const added = (params.p_ingredients as Row[]).map((item, index) => {
    const before = previous.find(row => row.id === item.id && row.ingredient_name === item.ingredient_name);
    return { id: crypto.randomUUID(), recipe_id: recipe.id, ingredient_name: item.ingredient_name, quantity: item.quantity, unit: item.unit,
      is_essential: item.is_essential, notes: item.notes, inventory_product_id: before?.inventory_product_id ?? null, order_index: index,
      created_at: updatedAt };
  });
  data.recipe_ingredients = [...data.recipe_ingredients.filter(row => row.recipe_id !== recipe.id), ...added];
  persistFixtureData();
  return { data: { recipe_id: recipe.id, updated_at: updatedAt, ingredients: added.length }, error: null };
}
const channel = { on: () => channel, subscribe: () => channel, unsubscribe: async () => {} };
/**
 * V11-03 E1: every query the screen starts, in order (`table:…`, `rpc:…`, `api:GET …`), read from the
 * console as `__v10Requests` to count the requests of a whole screen. `__v10Requests.length = 0` resets it.
 */
const requests: string[] = [];
(globalThis as { __v10Requests?: string[] }).__v10Requests = requests;
export function recordFixtureRequest(request: string) { requests.push(request); }
/** `&signedOut=1` : personne n'est connecté (écran de connexion) ; la connexion est refusée, l'inscription envoie un lien. */
const signedOut = states.get('signedOut') === '1';
export const supabase = {
  auth: { getSession: async () => ({ data: { session: signedOut ? null : session }, error: null }),
    getUser: async () => ({ data: { user: signedOut ? null : session.user }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }), signOut: async () => ({ error: null }),
    signInWithPassword: async () => ({ data: { user: null, session: null }, error: { message: 'Invalid login credentials' } }),
    signUp: async () => ({ data: { user: { id: 'nouveau-compte-fictif' }, session: null }, error: null }),
    resetPasswordForEmail: async () => ({ data: {}, error: null }),
    // Un mot de passe « ancien12 » est refusé comme identique à l'ancien ; les autres sont acceptés.
    updateUser: async ({ password }: { password?: string }) => (password === 'ancien12'
      ? { data: { user: null }, error: { code: 'same_password', message: 'New password should be different from the old password.' } }
      : { data: { user: session.user }, error: null }) },
  from: (table: string) => { recordFixtureRequest(`table:${table}`); return new Query(table); }, channel: () => channel, removeChannel: async () => {},
  rpc: async (name: string, params?: Row) => {
    recordFixtureRequest(`rpc:${name}`);
    if (name === 'update_recipe_with_ingredients' && params) return updateRecipeWithIngredients(params);
    return { data: [], error: null };
  },
  functions: { invoke: async () => ({ data: null, error: new Error('Service indisponible dans le test local.') }) },
  storage: { from: () => ({ getPublicUrl: () => ({ data: { publicUrl: '' } }) }) },
};
