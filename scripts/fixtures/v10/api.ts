import {RecipeLibraryCursorError,RecipeLibraryQuerySchema,RecipeLifecycleWriteSchema,foldRecipeLifecycle,recipeLibraryCards,selectRecipeLibraryPage,type RecipeLibraryRows,type RecipeLifecycleEvent} from '@smart/shared';
import { discoveryFixtureRequest, isDiscoveryFixturePath } from './discovery';
import { classifyMemoryFact,MemoryCommandSchema,type MemoryWriteResult,emptyNutritionProfile,mapLibraryRecipe,recipeDurationMinutes,type LibraryRecipeRow,type RecipeCatalogRow,type RecipeEvaluationInput,type RecipeEvaluation,type NutritionProfile,type ProfileWrite,allocateRecipeStock, allocateCookingStock, convertQuantity, packagingsUsed, type RecipeStockPreview, type StockCommand, type StockCommandResult, type StockIngredient, type StockLot } from '@smart/shared';
import { data, failures, OWNER,persistFixtureData,recordFixtureRequest } from './supabase';
import { ApiError } from '@/lib/apiError';
import {modelCatalog,modelReceipt,MODEL_CONVERSATION} from './models';
import { applyMenuAddMissing, weekShoppingPreview } from './weekShopping';
import { applyUpdateMenu } from './menuEdit';
import { weekProposalFixture } from './weekProposal';
import { applyReviewFixture, undoReviewLosses } from './inventoryReview';
import { applyReconcileFixture, receiptFixture, receiptHistoryFixture, scanReceiptFixture, undoReconcileFixture } from './receipts';
import {buildFoodGuidance} from '@smart/shared';

// Only for the isolated visual fixture; never supplies a real access token.
export async function authHeader(): Promise<Record<string,string>> { return {}; }

// The application's class: hooks importing it from '@/lib/apiError' recognise the fixture's refusals (V11-03 E1).
export { ApiError };
function fixtureRecipe(id:string,source='auto') {
  const legacy=(source==='auto' || source==='recipes') && data.recipes.find(row=>row.id===id);
  if (legacy) return { ...legacy,id,source:'recipes',inlineIngredients:data.recipe_ingredients.filter(row=>row.recipe_id===id) };
  if (source==='auto' || source==='user_recipes') {
    const row=data.user_recipes.find(row=>row.id===id);
    if (row) return mapLibraryRecipe({ ...row,catalog_recipe:data.recipes_catalog.find(catalog=>catalog.id===row.recipe_id) } as unknown as LibraryRecipeRow);
  }
  if (source==='auto' || source==='recipes_catalog') {
    const row=data.recipes_catalog.find(row=>row.id===id);
    if (row) return { ...mapLibraryRecipe({ id,user_id:OWNER,is_from_catalog:true,catalog_recipe:row as unknown as RecipeCatalogRow,created_at:String(row.created_at),updated_at:String(row.updated_at) }),source:'recipes_catalog' };
  }
  throw new ApiError('Recette absente du jeu de test.',{ status:404,code:'RECIPE_NOT_FOUND' });
}
function preview(id: string, requested?: number,source='auto'): RecipeStockPreview {
  const row = fixtureRecipe(id,source) as Record<string,unknown>;
  if (!row) throw new Error('Recette introuvable dans le jeu de test.');
  const ingredients: StockIngredient[] = (row.inlineIngredients as Array<Record<string,unknown>>).map(ingredient => ({
    ingredient_name: String(ingredient.ingredient_name), quantity: ingredient.quantity == null ? null : Number(ingredient.quantity),
    unit: ingredient.unit == null ? null : String(ingredient.unit), inventory_product_id: ingredient.inventory_product_id == null ? null : String(ingredient.inventory_product_id),
    is_essential: ingredient.is_essential !== false,
  }));
  // V11-05 E9: each lot with the packaging of its product, as the API reads it.
  const packaging = (productId: unknown) => {
    const row = (data.pantry_product_settings ?? []).find(setting => setting.product_id === productId && setting.equivalence_count_unit);
    return row ? { count_unit: String(row.equivalence_count_unit), quantity: Number(row.equivalence_quantity), unit: String(row.equivalence_unit),
      settings_version: Number(row.settings_version) } : null;
  };
  const lots: StockLot[] = data.inventory.map(lot => ({ id: String(lot.id), product_id: String(lot.product_id), quantity: Number(lot.quantity),
    unit: String(lot.unit), stock_version: Number(lot.stock_version), expiry_date: lot.expiry_date == null ? null : String(lot.expiry_date),
    product_name: String(data.products.find(product => product.id === lot.product_id)?.name ?? ''), packaging: packaging(lot.product_id),
  }));
  if (!Number.isFinite(row.servings) || !(Number(row.servings)>0)) throw new ApiError('Portions de base inconnues dans le test.',{ status:409 });
  const recipe = { id, source: row.source, canonicalId: row.canonicalId ?? id, name: row.name, servings: row.servings, version: 'local-fixture', ingredients } as RecipeStockPreview['recipe'];
  const servings = requested ?? Number(row.servings);
  const allocated = allocateRecipeStock(ingredients,lots,Number(row.servings),servings);
  return { recipe, servings, lots, ...allocated, equivalences: packagingsUsed(lots,allocated.allocations) } as RecipeStockPreview;
}
function fixtureProfile():NutritionProfile { return (data.nutrition_profiles?.[0] ?? { user_id:OWNER,version:0,schema_version:1,settings:emptyNutritionProfile(),origin:'empty',updated_at:null }) as unknown as NutritionProfile; }
const results = new Map<string,StockCommandResult>(JSON.parse(localStorage.getItem('v10-fixture-results') ?? '[]'));
let memoryRevision=4;
let privacy={ hasConsent:false,allowAnalytics:false,saveHistory:true,assistantMemoryEnabled:true,allowImageProcessing:false,shareAnonymizedData:false,batterySaver:false,dataRetention:'standard' };
const memoryReceipts=new Map<string,MemoryWriteResult>();
const snapshots = new Map<string,{ inventory:typeof data.inventory;shopping:typeof data.shopping_list;meals?:typeof data.inventory }>(JSON.parse(localStorage.getItem('v10-fixture-snapshots') ?? '[]'));
export async function apiPost<T>(path: string, body?: unknown): Promise<T> {
  recordFixtureRequest(`api:POST ${path}`);
  // V11-03 E1: the shared library rules applied to the fixture rows, as the API applies them to the database.
  if(path==='/v1/recommendations/library'){
    const query=RecipeLibraryQuerySchema.safeParse(body ?? {});
    if(!query.success)throw new ApiError('Recherche de recettes invalide.',{status:400,code:'INVALID_BODY'});
    if(failures.holdReads)return new Promise<T>(()=>undefined);
    if(failures.readErrors.includes('library'))throw new ApiError('Bibliothèque indisponible dans le test local.',{status:503,code:'LIBRARY_UNAVAILABLE'});
    if(failures.readErrors.includes('library-disabled'))throw new ApiError('Lecture serveur désactivée dans le test local.',{status:503,code:'LIBRARY_DISABLED'});
    const rows={
      recipes:data.recipes.filter(row=>row.user_id===OWNER||row.is_public).map(row=>({...row,recipe_ingredients:data.recipe_ingredients.filter(line=>line.recipe_id===row.id)})),
      userRecipes:data.user_recipes.filter(row=>row.user_id===OWNER).map(row=>({...row,catalog_recipe:data.recipes_catalog.find(catalog=>catalog.id===row.recipe_id) ?? null})),
      catalog:data.recipes_catalog,
    } as unknown as RecipeLibraryRows;
    const favorites=data.routine_recipe_favorites.filter(row=>row.user_id===OWNER).map(row=>String(row.recipe_id));
    try{return selectRecipeLibraryPage(recipeLibraryCards(OWNER,rows),query.data,{owner:OWNER,favorites,now:new Date()}) as T;}
    catch(error){if(error instanceof RecipeLibraryCursorError)throw new ApiError('La liste a changé. Elle repart du début.',{status:409,code:error.code});throw error;}
  }
  if(path==='/v1/recommendations/library-events'){
    const {commands}=RecipeLifecycleWriteSchema.parse(body);
    for(const c of commands)if(!data.recipe_interactions.some(row=>row.id===c.id))data.recipe_interactions.push({id:c.id,user_id:OWNER,recipe_reference:c.recipe,metadata:{library_lifecycle:true,action:c.action},created_at:new Date().toISOString()});
    persistFixtureData();return {ids:commands.map(c=>c.id)} as T;
  }
  if (isDiscoveryFixturePath(path)) return discoveryFixtureRequest('POST', path, body) as Promise<T>;
  if (path==='/v1/settings/privacy') { privacy={...privacy,...body as typeof privacy};memoryRevision++;return {settings:privacy} as T; }
  if (path==='/assistant/memory-commands') {
    const c=MemoryCommandSchema.parse(body),row=data.assistant_memory_items.find(r=>r.id===c.memory_id);
    const prior=memoryReceipts.get(c.command_id);if(prior) return {receipt:{...prior,replayed:true}} as T;
    if (failures.memoryConflict) {failures.memoryConflict=false;if(row) {row.version=Number(row.version)+1;row.content='Je préfère les plats doux.';}memoryRevision++;throw new ApiError('Un autre appareil a changé ce souvenir.',{status:409,code:'VERSION_CONFLICT'});}
    if(!row || row.version!==c.expected_version || c.expected_revision!==memoryRevision) throw new ApiError('Version actuelle à relire.',{status:409,code:'VERSION_CONFLICT'});
    const fact=c.payload ? classifyMemoryFact(c.payload.content,{explicit:true,kind:c.payload.kind}) : null;
    const status=['forget','reject'].includes(c.operation) || privacy.assistantMemoryEnabled ? fact?.destination==='profile' ? 'awaiting_confirmation':'saved' : 'disabled';
    if(status!=='disabled') {
      row.version=Number(row.version)+1;memoryRevision++;
      if(['forget','reject'].includes(c.operation)) {row.status=c.operation==='forget' ? 'deleted':'rejected';row.content='';row.payload=null;}
      else if(fact) {row.content=fact.content;row.payload=fact.payload;row.destination=fact.destination;row.status=fact.status;}
      else row.status='active';
    }
    const receipt:MemoryWriteResult={command_id:c.command_id,operation:c.operation,status,memory_id:String(row.id),version:Number(row.version),destination:(row.destination ?? 'memory') as MemoryWriteResult['destination'],policy_revision:memoryRevision,profile_version:null,reason:null};
    memoryReceipts.set(c.command_id,receipt);persistFixtureData();
    if(failures.memoryReplyLost) {failures.memoryReplyLost=false;throw new ApiError('Réponse perdue après écriture fictive.',{status:503});}
    return {receipt} as T;
  }
  const request = body as { recipe: { id: string;source?:string }; servings?: number };
  if (path === '/v1/stock/preview') return preview(request.recipe.id,request.servings,request.recipe.source) as T;
  if (path==='/v1/recommendations/evaluate') {
    if (failures.evaluationOffline) throw new ApiError('Vérification indisponible dans le test local. Réessaie.',{ status:503 });
    // Presentation contract only. The actual common evaluator is exercised in API tests.
    const input=body as RecipeEvaluationInput,row=fixtureRecipe(input.recipe.id,input.recipe.source) as Record<string,unknown>;
    const base=Number(row.servings)>0 ? Number(row.servings) : null;
    const computed=base ? preview(input.recipe.id,input.servings,input.recipe.source) : null;
    const result:RecipeEvaluation={ reference:input.recipe,servings:input.servings,base_servings:base,recipe_version:'visual-fixture',profile_version:fixtureProfile().version,
      stock_version:'visual-fixture',calculated_at:new Date().toISOString(),duration_minutes:recipeDurationMinutes(row),
      constraints:{ status:base ? 'compatible':'verify',findings:[],registry_version:'visual-fixture',limitations:['Présentation fictive ; aucun résultat médical.'] },
      availability:{ status:!base || !computed?.recipe.ingredients.length ? 'verify' : computed.missing.length ? 'missing':'available',missing:computed?.missing ?? [],allocations:computed?.allocations ?? [],excluded_lots:[],uncertainties:base ? [] : ['Portions de base inconnues ; quantités à vérifier.'] },
      nutrition:{ status:base ? 'partial':'unavailable',coverage:base ? 1:0,known_ingredients:base ? 1:0,total_ingredients:1,
        per_serving:{ energyKcal:base ? 100:null,proteinG:null,fiberG:base ? 0:null },sources:base ? [{ product_id:'visual-fixture',source:'manual',updated_at:'2026-10-08T12:00:00Z',base:'100g' }] : [],limitations:['Valeurs fictives pour vérifier la présentation de zéro et des inconnues.'] } };
    return result as T;
  }
  if (path==='/v1/settings/nutrition-profile') {
    const command=body as ProfileWrite,current=fixtureProfile();
    const receipt=localStorage.getItem(`v10-fixture-profile:${command.command_id}`);
    if (receipt) return { applied_version:Number(receipt),profile:current } as T;
    if (command.expected_version!==current.version) throw new ApiError('Le profil a changé sur un autre appareil.',{ status:409,code:'PROFILE_VERSION_CONFLICT' });
    const updated={ ...current,settings:command.operation==='clear' ? emptyNutritionProfile() : command.settings,origin:command.origin,version:current.version+1,updated_at:new Date().toISOString() };
    data.nutrition_profiles=[updated];persistFixtureData();localStorage.setItem(`v10-fixture-profile:${command.command_id}`,String(updated.version));
    if (failures.nextReplyLost) { failures.nextReplyLost=false;throw new ApiError('Réponse perdue après sauvegarde du profil.',{ status:503 }); }
    return { applied_version:updated.version,profile:updated } as T;
  }
  if (path==='/v1/recommendations/feedback') {
    const command=body as Record<string,unknown>;
    const previous=data.recipe_interactions.find(row=>row.feedback_command_id===command.command_id);
    const row=previous ?? { id:crypto.randomUUID(),user_id:OWNER,feedback_command_id:command.command_id,recipe_reference:command.recipe,feedback:command.feedback };
    if (!previous) { data.recipe_interactions.push(row);persistFixtureData(); }
    return { id:row.id } as T;
  }
  if (path==='/v1/recommendations/suggest') {
    // Contract fixtures for visual QA only; server scoring is verified by the API tests.
    const profile=fixtureProfile(),input=body as Record<string,unknown>,settings=profile.settings;
    const cookable:unknown[]=[],almost:unknown[]=[],verify:unknown[]=[],excluded:unknown[]=[];
    const rows=[...data.recipes.map(row=>fixtureRecipe(String(row.id),'recipes')),...data.user_recipes.map(row=>fixtureRecipe(String(row.id),'user_recipes')),...data.recipes_catalog.map(row=>fixtureRecipe(String(row.id),'recipes_catalog'))] as Array<Record<string,unknown>>;
    for (const row of rows) {
      if (input.query && !String(row.name).toLowerCase().includes(String(input.query).toLowerCase())) continue;
      const servings=Number(input.servings ?? settings.usualServings ?? row.servings ?? 2);
      const evaluation=await apiPost<RecipeEvaluation>('/v1/recommendations/evaluate',{ recipe:{ id:row.id,source:row.source },servings });
      const incompatible=settings.allergies.some(value=>['lait','milk'].includes(value.toLowerCase())) && (row.inlineIngredients as StockIngredient[]).some(item=>['lait','beurre'].includes(item.ingredient_name.toLowerCase()));
      const minutes=evaluation.duration_minutes,limit=Number(input.timeLimitMinutes ?? settings.usualTimeMinutes ?? 600);
      if (minutes!=null && minutes>limit) continue;
      const reasons=[{ code:evaluation.availability.status==='available' ? 'STOCK_AVAILABLE':'STOCK_UNCERTAIN',text:evaluation.availability.status==='available' ? 'Quantités et lots utilisables renseignés pour les portions demandées.' : 'Des quantités ou des ingrédients sont à vérifier.' },{ code:minutes==null ? 'TIME_UNKNOWN':'TIME_FITS',text:minutes==null ? 'Durée à vérifier.' : `Durée enregistrée ${minutes} min.` }];
      const candidate={ ...row,...evaluation,score_total:80,
        constraints:incompatible ? { ...evaluation.constraints,status:'incompatible',findings:[{ code:'DECLARED_ALLERGY',ingredient:'Lait',message:'Un ingrédient signalé est exclu par votre profil.' }] } : evaluation.constraints,
        reason_codes:reasons,reasons:reasons.map(item=>item.text),unavailable_criteria:['nutrition','variety'] };
      const feedback=data.recipe_interactions.filter(item=>(item.recipe_reference as { id:string })?.id===row.id).at(-1)?.feedback;
      if (incompatible || feedback==='dislike') excluded.push(candidate);else if (feedback==='not_today' || evaluation.availability.status==='verify') verify.push(candidate);else if (evaluation.availability.missing.length) almost.push(candidate);else cookable.push(candidate);
    }
    return { cookable_now:cookable,almost_cookable:almost,verify_suggestions:verify,excluded_suggestions:excluded,recent_suggestions:[],total_user_recipes:rows.length,pipeline_version:3,profile_version:profile.version,calculated_at:new Date().toISOString(),has_constraints:settings.allergies.length+settings.diets.length>0 } as T;
  }
  if (path==='/v1/settings/export') return { nutrition_profile:fixtureProfile(),assistant_memory:data.assistant_memory_items } as T;
  if (path==='/v1/settings/delete-request') return { id:crypto.randomUUID(),status:'pending',requestedAt:new Date().toISOString(),alreadyPending:false } as T;
  if (path==='/v1/menus/shopping-preview') return weekShoppingPreview(String((body as { week_start?: string })?.week_start)) as T;
  if (path==='/v1/menus/week-proposal') {
    try { return weekProposalFixture(body as never) as T; }
    catch (failure) { const known=failure as { message:string;status?:number;code?:string };throw new ApiError(known.message,{ status:known.status ?? 503,code:known.code }); }
  }
  if (path === '/v1/stock/commands') {
    const command = body as StockCommand;
    if (results.has(command.command_id)) return results.get(command.command_id) as T;
    if (failures.nextCommand) { failures.nextCommand = false; throw new ApiError('Connexion interrompue : résultat à vérifier. Réessaie la même action.',{ status: 503, code: 'STOCK_WRITE_FAILED' }); }
    const result: StockCommandResult = { command_id: command.command_id, command_type: command.command_type, status: 'confirmed', affected_tables: [] };
    snapshots.set(command.command_id,structuredClone({ inventory:data.inventory,shopping:data.shopping_list,meals:data.meal_plan_entries ?? [] }));
    if (command.command_type === 'transfer_shopping') {
      const selected = data.shopping_list.filter(row => command.payload.items.some(item => item.id === row.id));
      const inserted = selected.map(row => { const edited=command.payload.items.find(item=>item.id===row.id)!;return { ...row,id:crypto.randomUUID(),stock_version:0,quantity:edited.quantity ?? row.quantity,unit:edited.unit ?? row.unit,location:edited.location ?? null,expiry_date:edited.expiry_date ?? null }; });
      data.inventory.push(...inserted); data.shopping_list = data.shopping_list.filter(row => !selected.includes(row));
      result.affected_tables = ['inventory','shopping_list']; result.inventory_ids = inserted.map(row => String(row.id));
    } else if (command.command_type === 'consume_recipe') {
      // Visual QA only: the meal link of V11-01 E1, checked before any change; SQL rules are tested on PostgreSQL.
      const mealId=command.payload.meal_plan_entry_id;
      const meal=mealId ? (data.meal_plan_entries ?? []).find(row=>row.id===mealId) : undefined;
      if (mealId && !meal) throw new ApiError('Ce produit ou cet achat n’est plus disponible. Actualise la liste.',{ status:400,code:'ITEM_NOT_FOUND' });
      if (meal?.cooked_command_id) throw new ApiError('Ce repas est déjà marqué cuisiné.',{ status:409,code:'ALREADY_COOKED' });
      if (meal && Number(meal.version ?? 0)!==command.payload.entry_version) throw new ApiError('Ce repas a changé dans le menu entre-temps : rien n’a été modifié. Relis le menu avant de recommencer.',{ status:409,code:'MENU_CHANGED' });
      const computed = preview(command.payload.recipe.id,command.payload.servings);
      const actual=allocateCookingStock(computed.recipe.ingredients,computed.lots,computed.recipe.servings,computed.servings,command.payload.adjustments,command.payload.outside_inventory);
      if (actual.missing.length) throw new ApiError('Stock insuffisant.',{ status:409,code:'INSUFFICIENT_QUANTITY' });
      for (const allocation of actual.allocations) {
        const lot = data.inventory.find(row => row.id === allocation.inventory_id)!;
        lot.quantity = Number(lot.quantity)-allocation.quantity; lot.stock_version = Number(lot.stock_version)+1;
      }
      result.journal_id = crypto.randomUUID(); result.affected_tables = ['inventory','cooking_journal'];
      if (meal) { meal.cooked_command_id=command.command_id;result.meal_plan_entry_id=String(meal.id); }
      data.cooking_journal_entries.push({ id:result.journal_id,user_id:OWNER,stock_command_id:command.command_id });
    } else if (command.command_type==='adjust_inventory' || command.command_type==='consume_inventory') {
      result.changes=[];
      for (const item of command.payload.items) {
        const lot=data.inventory.find(row=>row.id===item.id)!;
        if (!lot || item.expected_version!==undefined && lot.stock_version!==item.expected_version) throw new ApiError('Le stock a changé.',{ status:409,code:'CONFLICT' });
        const before=Number(lot.quantity);
        if (command.command_type==='adjust_inventory') {
          // Stock fix 2026-12-06: a lot renamed moves to the product of that name, found or created (visual QA only).
          const { product_name:name,...fields }=item;
          Object.assign(lot,fields,{ stock_version:Number(lot.stock_version)+1 });
          if (name) {
            let product=data.products.find(row=>String(row.name).toLowerCase()===name.toLowerCase());
            if (!product) { const old=data.products.find(row=>row.id===lot.product_id);product={ id:crypto.randomUUID(),name,category:old?.category ?? 'Autres',unit_type:lot.unit };data.products.push(product); }
            lot.product_id=product.id;
          }
        }
        else { lot.quantity=before-convertQuantity(item.quantity,item.unit,String(lot.unit));lot.stock_version=Number(lot.stock_version)+1; }
        lot.updated_at=new Date().toISOString();
        result.changes.push({ id:item.id,before_quantity:before,after_quantity:Number(lot.quantity),unit:String(lot.unit),stock_version:Number(lot.stock_version) });
      }
      result.affected_tables=['inventory'];
    } else if (command.command_type==='remove_inventory') {
      // Stock fix 2026-12-06 (visual QA only): lots removed on their version, put back by the undo's snapshot; SQL rules are tested on PostgreSQL.
      result.changes=command.payload.items.map(item => {
        const lot=data.inventory.find(row=>row.id===item.id);
        if (!lot) throw new ApiError('Ce produit ou cet achat n’est plus disponible. Actualise la liste.',{ status:400,code:'ITEM_NOT_FOUND' });
        if (Number(lot.stock_version)!==item.expected_version) throw new ApiError('Le stock a changé.',{ status:409,code:'CONFLICT' });
        return { id:item.id,before_quantity:Number(lot.quantity),after_quantity:0,unit:String(lot.unit),stock_version:Number(lot.stock_version) };
      });
      data.inventory=data.inventory.filter(row=>!command.payload.items.some(item=>item.id===row.id));
      result.affected_tables=['inventory'];result.inventory_ids=command.payload.items.map(item=>item.id);
    } else if (command.command_type==='review_inventory') {
      applyReviewFixture(command,result,()=>{ throw new ApiError('Le stock a changé.',{ status:409,code:'CONFLICT' }); });
    } else if (command.command_type==='update_menu') {
      applyUpdateMenu(command,result,(code,message)=>{ throw new ApiError(message,{ status:409,code }); });
    } else if (command.command_type==='menu_add_missing') {
      applyMenuAddMissing(command,result,(code,message)=>{ throw new ApiError(message,{ status:409,code }); });
    } else if (command.command_type==='reconcile_receipt') {
      applyReconcileFixture(command,result,(code,message,status=409)=>{ throw new ApiError(message,{ status,code }); });
    } else if (command.command_type==='undo_stock') {
      const previous=snapshots.get(command.payload.original_command_id);
      if (!previous) throw new ApiError('Action introuvable.',{ status:409,code:'COMMAND_NOT_FOUND' });
      // An edit of the menu goes back to the meals it had (the receipt's « before » in SQL), and only them.
      if (results.get(command.payload.original_command_id)?.command_type==='update_menu') { data.meal_plan_entries=structuredClone(previous.meals ?? []);result.affected_tables=['meal_plan_entries']; }
      else {
        data.inventory=structuredClone(previous.inventory);data.shopping_list=structuredClone(previous.shopping);
        const original=results.get(command.payload.original_command_id);
        if (original?.command_type==='reconcile_receipt') undoReconcileFixture(original.receipt_scan_id);
        // V11-05 E8: a review's losses go with its undo.
        if (original?.command_type==='review_inventory') undoReviewLosses(command.payload.original_command_id);
        (data.meal_plan_entries ?? []).filter(row=>row.cooked_command_id===command.payload.original_command_id).forEach(row=>{ row.cooked_command_id=null; });
        result.affected_tables=original?.command_type==='review_inventory' ? ['inventory','food_waste_events'] : ['inventory','shopping_list','cooking_journal'];
      }
    } else if (command.command_type==='shopping_add') {
      // Visual QA only: the oldest unchecked row in a convertible unit is topped up (D16); SQL rules are tested on PostgreSQL.
      const changes: NonNullable<StockCommandResult['shopping_changes']> = [];
      for (const item of command.payload.items) {
        let product=data.products.find(row=>item.product_id ? row.id===item.product_id : String(row.name).toLowerCase()===item.name?.toLowerCase());
        if (!product) { product={ id:crypto.randomUUID(),name:item.name,category:item.category ?? 'Autres',unit_type:item.unit };data.products.push(product); }
        const convertible=(row:Record<string,unknown>) => { try { convertQuantity(1,item.unit,String(row.unit));return true; } catch { return false; } };
        const target=data.shopping_list.filter(row=>row.product_id===product!.id && !row.is_purchased && convertible(row)).sort((a,b)=>String(a.created_at).localeCompare(String(b.created_at)))[0];
        if (target) {
          const added=convertQuantity(item.quantity,item.unit,String(target.unit));
          // V11-05 E6 (D9): the quantity changed, a known line price is cleared and marked for review.
          const priced=target.estimated_line_price!==null && target.estimated_line_price!==undefined;
          Object.assign(target,{ quantity:Number(target.quantity)+added,stock_version:Number(target.stock_version)+1,updated_at:new Date().toISOString(),
            ...(priced ? { estimated_line_price:null,line_price_review:true } : {}) });
          changes.push({ id:String(target.id),outcome:'merged',name:String(product.name),quantity:Number(target.quantity),unit:String(target.unit),added_quantity:added });
        } else {
          const now=new Date().toISOString(),row={ id:crypto.randomUUID(),user_id:OWNER,product_id:product.id,quantity:item.quantity,unit:item.unit,is_purchased:false,stock_version:0,priority:1,store_section:item.store_section ?? null,created_at:now,updated_at:now };
          const note=data.shopping_list.some(other=>other.product_id===product!.id && !other.is_purchased) ? 'unit_incompatible' as const : data.shopping_list.some(other=>other.product_id===product!.id) ? 'purchased_pending' as const : undefined;
          data.shopping_list.push(row);
          changes.push({ id:row.id,outcome:'created',name:String(product.name),quantity:item.quantity,unit:item.unit,added_quantity:item.quantity,...(note ? { note } : {}) });
        }
      }
      result.shopping_changes=changes;result.shopping_ids=changes.map(change=>change.id);result.affected_tables=['shopping_list','products'];
    } else if (command.command_type==='shopping_check' || command.command_type==='shopping_update' || command.command_type==='shopping_remove') {
      const changes: NonNullable<StockCommandResult['shopping_changes']> = [];
      for (const item of command.payload.items) {
        const row=data.shopping_list.find(line=>line.id===item.id);
        if (!row || Number(row.stock_version)!==item.expected_version) throw new ApiError('Cet article a changé.',{ status:409,code:'CONFLICT' });
        const name=()=>String(data.products.find(product=>product.id===row.product_id)?.name ?? 'Produit');
        if (command.command_type==='shopping_remove') { data.shopping_list=data.shopping_list.filter(line=>line!==row);changes.push({ id:item.id,outcome:'removed',name:name() });continue; }
        if ('purchased' in item) Object.assign(row,{ is_purchased:item.purchased });
        else {
          const edit=item as Extract<StockCommand,{ command_type:'shopping_update' }>['payload']['items'][number];
          if (edit.name) { const product=data.products.find(line=>String(line.name).toLowerCase()===edit.name!.toLowerCase());if (product) row.product_id=product.id; }
          Object.assign(row,{ ...(edit.quantity!==undefined ? { quantity:edit.quantity } : {}),...(edit.unit ? { unit:edit.unit } : {}),
            ...(edit.estimated_price!==undefined ? { estimated_price:edit.estimated_price } : {}),...(edit.store_section!==undefined ? { store_section:edit.store_section || null } : {}),
            ...(edit.estimated_line_price!==undefined ? { estimated_line_price:edit.estimated_line_price,line_price_review:false }
              : row.estimated_line_price!=null && ((edit.quantity!==undefined && Number(edit.quantity)!==Number(row.quantity)) || (edit.unit && edit.unit!==row.unit))
                ? { estimated_line_price:null,line_price_review:true } : {}) });
        }
        Object.assign(row,{ stock_version:Number(row.stock_version)+1,updated_at:new Date().toISOString() });
        changes.push({ id:item.id,outcome:command.command_type==='shopping_update' ? 'updated' : row.is_purchased ? 'checked' : 'unchecked',name:name(),quantity:Number(row.quantity),unit:String(row.unit) });
      }
      result.shopping_changes=changes;result.shopping_ids=changes.map(change=>change.id);result.affected_tables=['shopping_list'];
    } else if (command.command_type === 'save_recipe') {
      result.recipe_id = crypto.randomUUID();
      data.recipes.push({ ...command.payload.recipe, id: result.recipe_id, user_id: OWNER });
      data.recipe_ingredients.push(...command.payload.ingredients.map(ingredient => ({ ...ingredient, id: crypto.randomUUID(), recipe_id: result.recipe_id })));
      result.affected_tables = ['recipes','recipe_ingredients'];
    } else throw new ApiError('Cette action ne fait pas partie du contrôle visuel.',{ status: 409, code: 'UNSUPPORTED_FIXTURE_ACTION' });
    results.set(command.command_id,result);persistFixtureData();
    localStorage.setItem('v10-fixture-results',JSON.stringify([...results]));
    localStorage.setItem('v10-fixture-snapshots',JSON.stringify([...snapshots]));
    if (failures.nextReplyLost) { failures.nextReplyLost=false;throw new ApiError('Réponse perdue après écriture. Vérifie la confirmation.',{ status:503 }); }
    return result as T;
  }
  throw new ApiError('Service absent du jeu de test visuel.',{ status: 503 });
}
/** V11-01 E5b: a receipt photo, read after a short wait as the real reading would. */
export async function apiPostForm<T>(path:string,_form:FormData,options?:{ signal?:AbortSignal }):Promise<T> {
  if (path==='/v1/receipts/scan') {
    await new Promise((resolve,reject)=>{ const timer=setTimeout(resolve,900);options?.signal?.addEventListener('abort',()=>{ clearTimeout(timer);reject(new DOMException('Lecture annulée.','AbortError')); }); });
    try { return scanReceiptFixture() as T; }
    catch (failure) { const known=failure as { message:string;status?:number;code?:string };throw new ApiError(known.message,{ status:known.status ?? 503,code:known.code }); }
  }
  throw new ApiError('Service absent du jeu de test visuel.',{ status:503 });
}
// The query travels apart, as with the real client (`apiGet(path, query, options)`).
export async function apiGet<T>(base:string,query?:Record<string,string|number|boolean|undefined>):Promise<T> {
  const search=new URLSearchParams(Object.entries(query ?? {}).flatMap(([key,value])=>value===undefined?[]:[[key,String(value)]])).toString();
  const path=search?`${base}${base.includes('?')?'&':'?'}${search}`:base;
  recordFixtureRequest(`api:GET ${path}`);
  if (path==='/v1/receipts/history') return receiptHistoryFixture() as T;
  if (path.startsWith('/v1/receipts/')) {
    try { return receiptFixture(decodeURIComponent(path.split('/').pop()!)) as T; }
    catch (failure) { const known=failure as { message:string;status?:number;code?:string };throw new ApiError(known.message,{ status:known.status ?? 503,code:known.code }); }
  }
  if(path.split('?')[0]==='/v1/recommendations/library-state'){
    const events=data.recipe_interactions.filter(r=>(r.metadata as {library_lifecycle?:boolean})?.library_lifecycle).map(r=>({id:r.id,recipe:r.recipe_reference,action:(r.metadata as {action:string}).action,at:r.created_at})) as RecipeLifecycleEvent[];
    if(path.endsWith('?eligibility=false'))return {...foldRecipeLifecycle(events),eligibility:[],eligibility_included:false} as T;
    return {...foldRecipeLifecycle(events),eligibility:[...data.recipes.map(r=>({recipe:{id:r.id,source:'recipes'},status:'compatible'})),...data.user_recipes.map(r=>({recipe:{id:r.id,source:'user_recipes'},status:'compatible'}))],eligibility_included:true} as T;
  }
  if(path==='/v1/recommendations/food-guidance')return buildFoodGuidance(data.inventory.map(lot=>({...lot,id:String(lot.id),product_id:String(lot.product_id),quantity:Number(lot.quantity),product_name:String(data.products.find(p=>p.id===lot.product_id)?.name??'')}))) as T;
  if (isDiscoveryFixturePath(path)) return discoveryFixtureRequest('GET', path) as Promise<T>;
  if(path==='/assistant/models') {
    if(failures.modelsOffline) throw new ApiError('Catalogue fictif indisponible.',{status:503});
    return {catalog:modelCatalog} as T;
  }
  if(path.startsWith('/assistant/conversations/'+MODEL_CONVERSATION+'/messages')) return {items:[
    {id:'90000000-0000-4000-8000-000000000002',user_id:OWNER,conversation_id:MODEL_CONVERSATION,role:'user',content:'Que cuisiner ce soir ?',content_format:'text',action_log_ids:[],metadata:{},created_at:'2026-10-11T10:00:00Z'},
    {id:'90000000-0000-4000-8000-000000000003',user_id:OWNER,conversation_id:MODEL_CONVERSATION,role:'assistant',content:'Ces brocolis feront un accompagnement.',content_format:'text',action_log_ids:[],metadata:{model_receipt:modelReceipt,recipe_proposals:{almost_cookable:[{id:'brocoli',name:'Brocolis rôtis chipotle, citron vert et tahini',meal_type:'accompagnement',cuisine_category:'Cuisine internationale',duration_minutes:28,servings:2,availability:{status:'missing',uncertainties:[],missing:[{ingredient_name:'Tahini',quantity:30,unit:'g',reason:'NOT_IN_STOCK',is_essential:true},{ingredient_name:'Brocoli',quantity:null,unit:'g',reason:'QUANTITY_UNKNOWN',is_essential:true}]}}]}},created_at:'2026-10-11T10:00:01Z'},
  ],nextCursor:null} as T;
  if(path==='/assistant/conversations/'+MODEL_CONVERSATION) return {conversation:{id:MODEL_CONVERSATION,user_id:OWNER,mode:'general',status:'active',title:'Conversation fictive',created_at:'2026-10-11T10:00:00Z',updated_at:'2026-10-11T10:00:01Z'}} as T;
  if(path==='/assistant/memory-policy') return {policy:{userId:OWNER,revision:memoryRevision,memoryEnabled:privacy.assistantMemoryEnabled,saveHistory:privacy.saveHistory,shareProfile:false,profileVersion:fixtureProfile().version}} as T;
  if(path.startsWith('/assistant/memory-commands/')) return {receipt:memoryReceipts.get(path.split('/').pop()!) ?? null} as T;
  if (path==='/v1/settings/nutrition-profile') return { profile:fixtureProfile(),legacyServerPresent:false } as T;
  if (path.startsWith('/assistant/memories')) {if(failures.memoryOffline) throw new ApiError('Mémoire indisponible dans le test.',{status:503});return { items:data.assistant_memory_items.filter(row=>!['deleted','rejected'].includes(String(row.status))),nextCursor:null } as T;}
  if (path==='/assistant/conversations' || path.startsWith('/assistant/conversations?')) return { items:[],nextCursor:null } as T;
  if (path==='/v1/settings/privacy') return { settings:privacy } as T;
  if (path.startsWith('/v1/stock/commands/')) {
    const result=results.get(path.split('/').pop()!);
    if (!result) throw new ApiError('Aucun reçu pour cette commande.',{ status:404,code:'COMMAND_NOT_FOUND' });
    return result as T;
  }
  if (path==='/imports/social') return { items:[],nextCursor:null } as T;
  if (path==='/imports/social/counts') return { total:0,active:0,byPlatform:{},byStatus:{},quota:{ tier:'free',limit:50,remaining:50 } } as T;
  throw new ApiError('Service absent du jeu de test visuel.',{ status:503 });
}
export async function apiPatch<T>(path:string,body?:unknown):Promise<T> {
  if (isDiscoveryFixturePath(path)) return discoveryFixtureRequest('PATCH',path,body) as Promise<T>;
  return apiPost<T>(path,body);
}
export const apiDelete = apiGet;
