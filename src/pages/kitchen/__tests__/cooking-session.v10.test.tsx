import { act,fireEvent,render,screen,waitFor,within } from '@testing-library/react';
import { MemoryRouter,Routes,Route } from 'react-router-dom';
import CookingSessionPage from '../CookingSessionPage';
import { startCookingSession,readCookingSessions,patchCookingSession } from '@/services/cookingSessions';
import { kitchenAlarm } from '@/lib/kitchenAlarm';
import { executeStockCommand,previewRecipeStock } from '@/services/stockCommands';
const A='00000000-0000-4000-8000-000000000001',ID='40000000-0000-4000-8000-000000000001',R='30000000-0000-4000-8000-000000000001',LOT='20000000-0000-4000-8000-000000000001';
jest.mock('@/hooks/useAuthenticatedUser',()=>({ useAuthenticatedUser:()=>({ id:A }) }));
// The current interface: the new one has its own tests (components/kitchen-ui/cooking).
jest.mock('@/hooks/useUiVersion',()=>({ useUiV2:()=>false }));
jest.mock('@/integrations/supabase/client',()=>({ supabase:{ auth:{ getSession:async()=>({ data:{ session:{ user:{ id:A } } } }) } } }));
jest.mock('@/lib/api',()=>({ ApiError:class extends Error { status=0; } }));
const mockSaveSetting=jest.fn();let mockSettingAvailable=true;
jest.mock('@/hooks/useProductSetting',()=>({ useProductSetting:()=>({ isLoading:false,isError:false,available:mockSettingAvailable,setting:null,save:mockSaveSetting,refetch:jest.fn() }) }));
jest.mock('@/services/stockCommands',()=>({ previewRecipeStock:jest.fn(),executeStockCommand:jest.fn(),getStockCommandResult:jest.fn(),pendingIntent:async()=>null,finishIntent:jest.fn(),undoStockCommand:jest.fn() }));
const preview={ recipe:{ id:R,canonicalId:R,source:'recipes' as const,name:'Pain',servings:4,version:'v1',ingredients:[{ ingredient_name:'Farine',quantity:200,unit:'g' }] },servings:4,lots:[{ id:LOT,product_id:LOT,product_name:'Farine',quantity:1,unit:'kg',stock_version:0 }],allocations:[],missing:[] };
beforeEach(async()=>{
  localStorage.clear();jest.clearAllMocks();mockSettingAvailable=true;Object.defineProperty(crypto,'randomUUID',{ configurable:true,value:()=>ID });
  jest.mocked(previewRecipeStock).mockResolvedValue(preview);
  await startCookingSession(A,{ id:R,source:'recipes' },['Mélanger','Cuire']);
});
function show() { return render(<MemoryRouter initialEntries={[`/kitchen/cooking/${ID}`]}><Routes><Route path="/kitchen/cooking/:sessionId" element={<CookingSessionPage/>}/></Routes></MemoryRouter>); }
test('step and timer return after remount, with a focused heading and no stock write',async()=>{
  const page=show();fireEvent.click(screen.getByRole('button',{ name:'Commencer les étapes' }));fireEvent.click(screen.getByRole('button',{ name:'Suivante' }));
  fireEvent.click(screen.getByRole('button',{ name:'Démarrer le minuteur' }));page.unmount();show();
  expect(screen.getByRole('heading',{ name:'Étape 2 sur 2' })).toHaveFocus();
  expect(readCookingSessions(A)[0].timers).toHaveLength(1);
  expect(executeStockCommand).not.toHaveBeenCalled();
});
// V11-03 E5b: « Ce que tu as utilisé » starts filled in and is corrected by exception; nothing blocks the confirmation.
const CONFIRMED={ command_id:ID,command_type:'consume_recipe' as const,status:'confirmed' as const,journal_id:ID,affected_tables:['inventory','cooking_journal'] };
const sent=()=>{ const calls=jest.mocked(executeStockCommand).mock.calls;return calls[calls.length-1]?.[0].payload as Record<string,unknown>; };
async function reviewOf(value:typeof preview) {
  localStorage.clear();jest.mocked(previewRecipeStock).mockResolvedValue(value);
  await startCookingSession(A,{ id:R,source:'recipes' },['Mélanger']);
  const page=show();fireEvent.click(screen.getByRole('button',{ name:'Commencer les étapes' }));
  fireEvent.click(screen.getByRole('button',{ name:'J’ai terminé : vérifier les ingrédients' }));
  return page;
}
const taken=()=>screen.getByRole('list',{ name:'Je retire de ton stock' });

describe('the review of what was used',()=>{
  test('filled in as the recipe: one gesture takes it, and reopening the completed screen sends nothing',async()=>{
    jest.mocked(executeStockCommand).mockResolvedValue(CONFIRMED);
    const page=show();fireEvent.click(screen.getByRole('button',{ name:'Commencer les étapes' }));fireEvent.click(screen.getByRole('button',{ name:'Suivante' }));
    fireEvent.click(screen.getByRole('button',{ name:'J’ai terminé : vérifier les ingrédients' }));
    await waitFor(()=>expect(screen.getByRole('button',{ name:'Retirer du stock' })).toBeEnabled());
    const line=within(taken()).getByRole('listitem');
    expect(line.textContent).toContain('200 g, comme la recette');
    expect(line.textContent).toContain('1 kg → il restera 0,8 kg');
    expect(screen.getByText('Annulable juste après')).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{ name:'Retirer du stock' }));
    await screen.findByText('Le stock et le journal sont confirmés. Ce repas ne sera pas enregistré une deuxième fois.');
    expect(sent()).toMatchObject({ adjustments:[],outside_inventory:[] });
    page.unmount();show();expect(executeStockCommand).toHaveBeenCalledTimes(1);
  });

  test('a line corrected in the sheet: the amount and its lot are sent, the focus comes back',async()=>{
    jest.mocked(executeStockCommand).mockResolvedValue(CONFIRMED);
    await reviewOf(preview);
    const edit=await screen.findByRole('button',{ name:'Modifier Farine' });
    edit.focus();fireEvent.click(edit);
    const sheet=await screen.findByRole('dialog',{ name:'Farine' });
    const amount=within(sheet).getByRole('textbox',{ name:'Quantité utilisée de Farine' }) as HTMLInputElement;
    expect(amount.value).toBe('200');
    fireEvent.change(amount,{ target:{ value:'5000' } });
    expect(within(sheet).getByRole('status').textContent).toMatch(/^Ton stock n’en compte que 1.000 g\.$/);
    expect(within(sheet).getByRole('button',{ name:'Valider' })).toBeDisabled();
    fireEvent.change(amount,{ target:{ value:'250' } });
    expect(within(sheet).getByRole('status').textContent).toBe('Il te restera 0,75 kg.');
    fireEvent.click(within(sheet).getByRole('button',{ name:'Valider' }));
    await waitFor(()=>expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByRole('button',{ name:'Modifier Farine' })).toHaveFocus();
    expect(within(taken()).getByRole('listitem').textContent).toContain('Corrigé · la recette disait 200 g');
    fireEvent.click(screen.getByRole('button',{ name:'Retirer du stock' }));
    await waitFor(()=>expect(executeStockCommand).toHaveBeenCalled());
    expect(sent()).toMatchObject({ adjustments:[{ ingredient_index:0,quantity:250,unit:'g',inventory_id:LOT,inventory_product_id:LOT }],outside_inventory:[] });
  });

  test('« Rien » leaves the ingredient untouched, and the button says the meal is only recorded',async()=>{
    jest.mocked(executeStockCommand).mockResolvedValue(CONFIRMED);
    await reviewOf(preview);
    fireEvent.click(await screen.findByRole('button',{ name:'Modifier Farine' }));
    const sheet=await screen.findByRole('dialog',{ name:'Farine' });
    fireEvent.click(within(sheet).getByRole('button',{ name:'Rien' }));
    expect(within(sheet).getByRole('button',{ name:'Rien' })).toHaveAttribute('aria-pressed','true');
    fireEvent.click(within(sheet).getByRole('button',{ name:'Valider' }));
    fireEvent.click(await screen.findByRole('button',{ name:'Enregistrer le repas' }));
    await waitFor(()=>expect(executeStockCommand).toHaveBeenCalled());
    expect(sent()).toMatchObject({ adjustments:[],outside_inventory:[0] });
  });

  test('nothing blocks: an ingredient absent from the stock is said, never in red, and the meal is recorded',async()=>{
    jest.mocked(executeStockCommand).mockResolvedValue(CONFIRMED);
    await reviewOf({ ...preview,lots:[] });
    expect(await screen.findByText('Rien à retirer · 1')).toBeTruthy();
    expect(screen.getByText('· pas dans ton stock')).toBeTruthy();
    expect(screen.queryByRole('list',{ name:'Je retire de ton stock' })).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(document.querySelector('.text-destructive')).toBeNull();
    fireEvent.click(screen.getByRole('button',{ name:'Enregistrer le repas' }));
    await waitFor(()=>expect(executeStockCommand).toHaveBeenCalled());
    expect(sent()).toMatchObject({ adjustments:[],outside_inventory:[0] });
  });

  test('a substitution: an absent ingredient taken from another product found in the stock; close products only otherwise',async()=>{
    jest.mocked(executeStockCommand).mockResolvedValue(CONFIRMED);
    const LOT2='20000000-0000-4000-8000-000000000002',P2='10000000-0000-4000-8000-000000000002';
    await reviewOf({ ...preview,recipe:{ ...preview.recipe,ingredients:[{ ingredient_name:'Farine',quantity:200,unit:'g' },{ ingredient_name:'Sucre',quantity:50,unit:'g' }] },
      lots:[...preview.lots,{ id:LOT2,product_id:P2,product_name:'Cassonade',quantity:500,unit:'g',stock_version:0 }] });
    fireEvent.click(await screen.findByRole('button',{ name:'Modifier Farine' }));
    let sheet=await screen.findByRole('dialog',{ name:'Farine' });
    expect(within(sheet).getAllByRole('radio').map(radio=>radio.closest('label')?.textContent)).toEqual(['Farine · 1 kg']);
    expect(within(sheet).getByText('Seulement les produits proches de « Farine ».')).toBeTruthy();
    fireEvent.click(within(sheet).getByRole('button',{ name:'Fermer' }));
    await waitFor(()=>expect(screen.queryByRole('dialog')).toBeNull());
    fireEvent.click(screen.getByRole('button',{ name:'J’en ai pris dans mon stock : Sucre' }));
    sheet=await screen.findByRole('dialog',{ name:'Sucre' });
    expect(within(sheet).getByRole('status').textContent).toBe('Choisis le produit pris dans ton stock.');
    fireEvent.change(within(sheet).getByRole('searchbox',{ name:'Chercher un produit du stock' }),{ target:{ value:'cass' } });
    fireEvent.click(within(sheet).getByRole('radio',{ name:'Cassonade · 500 g' }));
    fireEvent.change(within(sheet).getByRole('textbox',{ name:'Quantité utilisée de Sucre' }),{ target:{ value:'50' } });
    expect(within(sheet).getByRole('status').textContent).toBe('Il te restera 450 g.');
    fireEvent.click(within(sheet).getByRole('button',{ name:'Valider' }));
    await waitFor(()=>expect(within(taken()).getAllByRole('listitem')).toHaveLength(2));
    // The line moved to what is taken: the focus goes to its « Modifier ».
    expect(screen.getByRole('button',{ name:'Modifier Sucre' })).toHaveFocus();
    fireEvent.click(screen.getByRole('button',{ name:'Retirer du stock' }));
    await waitFor(()=>expect(executeStockCommand).toHaveBeenCalled());
    expect(sent()).toMatchObject({ adjustments:[{ ingredient_index:1,quantity:50,unit:'g',inventory_id:LOT2,inventory_product_id:P2 }],outside_inventory:[] });
  });

  test('the sheet converts what is typed when the unit changes, through the packaging; another product in another unit asks again',async()=>{
    const P2='10000000-0000-4000-8000-000000000002',LOT2='20000000-0000-4000-8000-000000000002';
    const lots=[{ id:LOT,product_id:P2,product_name:'Tomates concassées',quantity:2,unit:'boîte',stock_version:0,packaging:{ count_unit:'boîte',quantity:400,unit:'g',settings_version:3 } },
      { id:LOT2,product_id:LOT2,product_name:'Tomates concassées bio',quantity:1,unit:'pot',stock_version:0 }];
    await reviewOf({ ...preview,recipe:{ ...preview.recipe,ingredients:[{ ingredient_name:'Tomates concassées',quantity:200,unit:'g' }] },lots });
    fireEvent.click(await screen.findByRole('button',{ name:'Modifier Tomates concassées' }));
    const sheet=await screen.findByRole('dialog',{ name:'Tomates concassées' });
    const amount=()=>within(sheet).getByRole('textbox',{ name:'Quantité utilisée de Tomates concassées' }) as HTMLInputElement;
    expect(amount().value).toBe('200');
    fireEvent.change(within(sheet).getByRole('combobox',{ name:'Unité' }),{ target:{ value:'boîte' } });
    expect(amount().value).toBe('0,5');
    expect(within(sheet).getByRole('status').textContent).toBe('Il te restera 1 ½ boîte.');
    fireEvent.click(within(sheet).getByRole('radio',{ name:'Tomates concassées bio · 1 pot' }));
    expect(amount().value).toBe('');
    expect(within(sheet).getByText('pot')).toBeTruthy();
    expect(within(sheet).getByRole('status').textContent).toBe('Indique la quantité utilisée.');
    expect(within(sheet).getByRole('button',{ name:'Valider' })).toBeDisabled();
  });

  test('the old typed fields are forgotten on opening, and the choices once the meal is recorded',async()=>{
    jest.mocked(executeStockCommand).mockResolvedValue(CONFIRMED);
    const old=`v10-routine:${A}:cooking-fields:${ID}`,kept=`v10-routine:${A}:cooking-review:${ID}`;
    localStorage.setItem(old,JSON.stringify({ 0:{ quantity:'5',unit:'g' } }));
    show();
    expect(localStorage.getItem(old)).toBeNull();
    fireEvent.click(screen.getByRole('button',{ name:'Commencer les étapes' }));fireEvent.click(screen.getByRole('button',{ name:'Suivante' }));
    fireEvent.click(screen.getByRole('button',{ name:'J’ai terminé : vérifier les ingrédients' }));
    fireEvent.click(await screen.findByRole('button',{ name:'Modifier Farine' }));
    const sheet=await screen.findByRole('dialog',{ name:'Farine' });
    fireEvent.click(within(sheet).getByRole('button',{ name:'Rien' }));fireEvent.click(within(sheet).getByRole('button',{ name:'Valider' }));
    expect(JSON.parse(localStorage.getItem(kept) ?? 'null')).toEqual({ 0:{ kind:'none' } });
    fireEvent.click(await screen.findByRole('button',{ name:'Enregistrer le repas' }));
    await screen.findByText('Le stock et le journal sont confirmés. Ce repas ne sera pas enregistré une deuxième fois.');
    expect(localStorage.getItem(kept)).toBeNull();
  });
});

// The gauge of B (choice of 4 December 2026): a lot counted in packagings, met by a recipe in spoons.
describe('what is left of a lot counted in packagings',()=>{
  const PRODUCT='10000000-0000-4000-8000-000000000001';
  const oil={ ...preview,recipe:{ ...preview.recipe,name:'Vinaigrette',ingredients:[{ ingredient_name:'Huile d’olive',quantity:2,unit:'c. à soupe' }] },
    lots:[{ id:LOT,product_id:PRODUCT,product_name:'Huile d’olive',quantity:1,unit:'bouteille',stock_version:0 }] };
  const boxed=(packaging:boolean)=>({ ...preview,recipe:{ ...preview.recipe,name:'Sauce',ingredients:[{ ingredient_name:'Tomates concassées',quantity:200,unit:'g' }] },
    lots:[{ id:LOT,product_id:PRODUCT,product_name:'Tomates concassées',quantity:2,unit:'boîte',stock_version:0,
      ...(packaging ? { packaging:{ count_unit:'boîte',quantity:400,unit:'g',settings_version:3 } } : {}) }] });
  const gauge=(name:string)=>screen.getByRole('group',{ name:`Ce qu’il reste de ${name}` });

  test('¾ left takes a quarter of the bottle, kept on a remount, without a packaging',async()=>{
    jest.mocked(executeStockCommand).mockResolvedValue(CONFIRMED);
    const page=await reviewOf(oil);
    await screen.findByText('À préciser');
    expect(within(gauge('Huile d’olive')).getAllByRole('button').map(button=>button.textContent)).toEqual(['Comme avant','¾','½','¼','Vide']);
    expect(within(gauge('Huile d’olive')).getByRole('button',{ name:'Comme avant' })).toHaveAttribute('aria-pressed','true');
    expect(screen.getByText('Je n’y touche pas.')).toHaveAttribute('role','status');
    expect(screen.getByRole('button',{ name:'Enregistrer le repas' })).toBeEnabled();
    fireEvent.click(within(gauge('Huile d’olive')).getByRole('button',{ name:'¾' }));
    expect(screen.getByText('Je retire ¼ de bouteille.')).toBeTruthy();
    page.unmount();show();
    await waitFor(()=>expect(within(gauge('Huile d’olive')).getByRole('button',{ name:'¾' })).toHaveAttribute('aria-pressed','true'));
    fireEvent.click(screen.getByRole('button',{ name:'Retirer du stock' }));
    await waitFor(()=>expect(executeStockCommand).toHaveBeenCalled());
    expect(sent()).toMatchObject({ adjustments:[{ ingredient_index:0,quantity:0.25,unit:'bouteille',inventory_id:LOT,inventory_product_id:PRODUCT }],outside_inventory:[] });
    expect(sent()).not.toHaveProperty('equivalences');
  });

  test('changing the portions starts the review over',async()=>{
    await reviewOf(oil);
    fireEvent.click(await screen.findByRole('button',{ name:'¾' }));
    fireEvent.change(screen.getByLabelText('Nombre de portions'),{ target:{ value:'2' } });
    await waitFor(()=>expect(within(gauge('Huile d’olive')).getByRole('button',{ name:'Comme avant' })).toHaveAttribute('aria-pressed','true'));
  });

  test('a packaging already saved is said on the line, and declared on its version',async()=>{
    jest.mocked(executeStockCommand).mockResolvedValue(CONFIRMED);
    await reviewOf(boxed(true));
    await waitFor(()=>expect(screen.getByRole('button',{ name:'Retirer du stock' })).toBeEnabled());
    const line=within(taken()).getByRole('listitem').textContent;
    expect(line).toContain('1 boîte = 400 g, ton conditionnement');
    expect(line).toContain('2 boîtes → il restera 1 ½ boîte');
    fireEvent.click(screen.getByRole('button',{ name:'Retirer du stock' }));
    await waitFor(()=>expect(sent()).toMatchObject({ equivalences:[{ product_id:PRODUCT,settings_version:3 }] }));
  });

  test('the packaging is optional: one tap saves it, the stock is checked again and the line takes it',async()=>{
    mockSaveSetting.mockResolvedValue({ is_staple:false,min_quantity:null,min_unit:null,settings_version:3,equivalence_count_unit:'boîte',equivalence_quantity:400,equivalence_unit:'g' });
    await reviewOf(boxed(false));
    const question=await screen.findByRole('group',{ name:/^Facultatif : combien contient 1 boîte \?/ });
    expect(within(question).getAllByRole('button').map(button=>button.textContent)).toEqual(['250 g','400 g','500 g','1 kg','Autre…','Plus tard']);
    expect(screen.getByRole('button',{ name:'Enregistrer le repas' })).toBeEnabled();
    jest.mocked(previewRecipeStock).mockResolvedValue(boxed(true));
    const calls=jest.mocked(previewRecipeStock).mock.calls.length;
    fireEvent.click(within(question).getByRole('button',{ name:'1 boîte = 400 g' }));
    await waitFor(()=>expect(mockSaveSetting).toHaveBeenCalledWith({ isStaple:false,minimum:null,packaging:{ countUnit:'boîte',quantity:400,unit:'g' } }));
    await waitFor(()=>expect(jest.mocked(previewRecipeStock).mock.calls.length).toBeGreaterThan(calls));
    const notice=await screen.findByText('Conditionnement enregistré : 1 boîte de Tomates concassées = 400 g.');
    expect(notice).toHaveAttribute('role','status');
    expect(notice).toHaveFocus();
    await waitFor(()=>expect(within(taken()).getByRole('listitem').textContent).toContain('1 boîte = 400 g, ton conditionnement'));
  });

  test('« Autre… » opens the full form, which checks what is typed; « Plus tard » folds the question, the gauge stays',async()=>{
    await reviewOf(boxed(false));
    const question=await screen.findByRole('group',{ name:/^Facultatif/ });
    fireEvent.click(within(question).getByRole('button',{ name:'Autre…' }));
    expect(within(question).getByRole('button',{ name:'Autre…' })).toHaveAttribute('aria-expanded','true');
    fireEvent.click(screen.getByRole('button',{ name:'Enregistrer le conditionnement' }));
    expect(await screen.findByText('Indique ce que contient un emballage : plus de 0, jusqu’à 100 000.')).toBeTruthy();
    expect(mockSaveSetting).not.toHaveBeenCalled();
    fireEvent.click(within(question).getByRole('button',{ name:'Plus tard' }));
    expect(screen.queryByRole('group',{ name:/^Facultatif/ })).toBeNull();
    expect(gauge('Tomates concassées')).toBeTruthy();
  });

  test('a product setting that cannot be read leaves out the question, never the gauge',async()=>{
    mockSettingAvailable=false;
    await reviewOf(boxed(false));
    expect(await screen.findByText('À préciser')).toBeTruthy();
    expect(gauge('Tomates concassées')).toBeTruthy();
    expect(screen.queryByRole('group',{ name:/^Facultatif/ })).toBeNull();
    expect(screen.getByRole('button',{ name:'Enregistrer le repas' })).toBeEnabled();
  });
});

// V11-03 E5: the screen stays on during the steps, and while a timer runs; said quietly, never as an alert.
describe('the screen stays on while cooking',()=>{
  const lock=()=>({ released:false,release:jest.fn(async()=>undefined),addEventListener:jest.fn() });
  const install=(request:jest.Mock)=>Object.defineProperty(navigator,'wakeLock',{ configurable:true,value:{ request } });
  afterEach(()=>{ delete (navigator as { wakeLock?:unknown }).wakeLock; });
  test('the steps keep the screen on and say so; nothing is asked before them',async()=>{
    const request=jest.fn().mockResolvedValue(lock());install(request);
    show();expect(request).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button',{ name:'Commencer les étapes' }));
    expect(await screen.findByText('Écran maintenu allumé.')).toBeTruthy();
    expect(request).toHaveBeenCalledWith('screen');
  });
  test('a device without it is told, without an alert',()=>{
    show();fireEvent.click(screen.getByRole('button',{ name:'Commencer les étapes' }));
    expect(screen.getByText('L’écran peut s’éteindre : cet appareil ne permet pas de le garder allumé.')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });
  test('a refusal is told, and « Garder l’écran allumé » asks again',async()=>{
    const request=jest.fn().mockRejectedValueOnce(new Error('refused')).mockResolvedValueOnce(lock());install(request);
    show();fireEvent.click(screen.getByRole('button',{ name:'Commencer les étapes' }));
    expect(await screen.findByText('L’écran peut s’éteindre : le téléphone ne l’a pas permis, par exemple en mode économie d’énergie.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{ name:'Garder l’écran allumé' }));
    expect(await screen.findByText('Écran maintenu allumé.')).toBeTruthy();
    expect(request).toHaveBeenCalledTimes(2);
  });
  test('a running timer keeps it on during the review; without one it is released',async()=>{
    const held=lock();install(jest.fn().mockResolvedValue(held));
    const page=show();fireEvent.click(screen.getByRole('button',{ name:'Commencer les étapes' }));fireEvent.click(screen.getByRole('button',{ name:'Suivante' }));
    fireEvent.click(screen.getByRole('button',{ name:'Démarrer le minuteur' }));
    fireEvent.click(screen.getByRole('button',{ name:'J’ai terminé : vérifier les ingrédients' }));
    expect(await screen.findByText('Écran maintenu allumé.')).toBeTruthy();
    expect(held.release).not.toHaveBeenCalled();
    page.unmount();localStorage.clear();
    await startCookingSession(A,{ id:R,source:'recipes' },['Mélanger']);
    const other=lock();install(jest.fn().mockResolvedValue(other));
    show();fireEvent.click(screen.getByRole('button',{ name:'Commencer les étapes' }));
    await screen.findByText('Écran maintenu allumé.');
    fireEvent.click(screen.getByRole('button',{ name:'J’ai terminé : vérifier les ingrédients' }));
    await waitFor(()=>expect(other.release).toHaveBeenCalledTimes(1));
    expect(screen.queryByText('Écran maintenu allumé.')).toBeNull();
  });
});

// V11-03 E5 (D9): the end of a timer is heard once, seen until « J’ai vu », and caught up silently on return.
describe('timers',()=>{
  const T='50000000-0000-4000-8000-000000000009',NOW=1_000_000;
  let start:jest.SpyInstance,stop:jest.SpyInstance;
  beforeEach(()=>{ start=jest.spyOn(kitchenAlarm,'start').mockImplementation(()=>undefined);stop=jest.spyOn(kitchenAlarm,'stop').mockImplementation(()=>undefined); });
  afterEach(()=>{ jest.useRealTimers();start.mockRestore();stop.mockRestore(); });
  test('the end seen live rings once; « J’ai vu » records it, and a remount rings nothing',()=>{
    jest.useFakeTimers({ now:NOW });
    const page=show();fireEvent.click(screen.getByRole('button',{ name:'Commencer les étapes' }));
    fireEvent.change(screen.getByLabelText('Durée du minuteur en minutes'),{ target:{ value:'0,05' } });
    fireEvent.click(screen.getByRole('button',{ name:'Démarrer le minuteur' }));
    expect(screen.getByText('Son indisponible sur cet appareil : garde un œil sur le minuteur.')).toBeTruthy();
    act(()=>{ jest.advanceTimersByTime(4000); });
    expect(start).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('alert').textContent).toContain('Minuteur terminé');
    fireEvent.click(screen.getByRole('button',{ name:'J’ai vu' }));
    expect(stop).toHaveBeenCalled();
    expect(readCookingSessions(A)[0].timers[0].acknowledged_at).toEqual(expect.any(Number));
    expect(screen.queryByRole('alert')).toBeNull();
    page.unmount();show();act(()=>{ jest.advanceTimersByTime(3000); });
    expect(start).toHaveBeenCalledTimes(1);
  });
  test('an end found on return is caught up silently: « Terminé depuis 3 min » and the banner, no sound',()=>{
    jest.useFakeTimers({ now:NOW });
    patchCookingSession(A,ID,{ state:'in_progress',timers:[{ id:T,step:0,duration_ms:60000,remaining_ms:60000,ends_at:NOW-180_000,label:'Cuire' }] });
    show();act(()=>{ jest.advanceTimersByTime(2000); });
    expect(screen.getByText('Terminé depuis 3 min')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain('Étape 1 · Cuire');
    expect(screen.queryByRole('button',{ name:'Pause' })).toBeNull();
    expect(start).not.toHaveBeenCalled();
  });
  test('a running timer follows the review, paused and resumed there',async()=>{
    patchCookingSession(A,ID,{ state:'review',timers:[{ id:T,step:1,duration_ms:600000,remaining_ms:600000,ends_at:Date.now()+300_000 }] });
    show();
    await waitFor(()=>expect(screen.getByRole('button',{ name:'Retirer du stock' })).toBeEnabled());
    expect(screen.getByText('Étape 2')).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{ name:'Pause' }));
    expect(screen.getByRole('timer').textContent).toMatch(/^En pause · /);
    expect(readCookingSessions(A)[0].timers[0].ends_at).toBeNull();
    fireEvent.click(screen.getByRole('button',{ name:'Reprendre' }));
    expect(readCookingSessions(A)[0].timers[0].ends_at).toEqual(expect.any(Number));
  });
  test('« J’ai vu » is recorded while a confirmation is checked',()=>{
    patchCookingSession(A,ID,{ state:'pending',timers:[{ id:T,step:1,duration_ms:60000,remaining_ms:60000,ends_at:Date.now()-1000 }] });
    show();
    fireEvent.click(screen.getByRole('button',{ name:'J’ai vu' }));
    expect(readCookingSessions(A)[0].timers[0].acknowledged_at).toEqual(expect.any(Number));
    expect(screen.queryByRole('alert')).toBeNull();
  });
  // Review 2026-12-04: on an iPhone a touch starts no sound until its click; any click on the page allows it.
  test('a click anywhere on the page allows the sound while timers exist',()=>{
    const prime=jest.spyOn(kitchenAlarm,'prime').mockImplementation(()=>undefined);
    patchCookingSession(A,ID,{ state:'in_progress',timers:[{ id:T,step:0,duration_ms:600000,remaining_ms:600000,ends_at:Date.now()+300_000 }] });
    show();
    fireEvent.click(screen.getByRole('heading',{ name:/Étape 1 sur/ }));
    expect(prime).toHaveBeenCalled();
    prime.mockRestore();
  });
  test('an abandoned cooking shows no timer and no banner',()=>{
    patchCookingSession(A,ID,{ state:'abandoned',timers:[{ id:T,step:1,duration_ms:60000,remaining_ms:60000,ends_at:Date.now()-1000 }] });
    show();
    expect(screen.queryByRole('region',{ name:'Minuteurs' })).toBeNull();
    expect(screen.queryByRole('button',{ name:'J’ai vu' })).toBeNull();
  });
});

// V11-03 E5: under the step, the ingredients it names for the portions chosen, and its durations as timers to start.
describe('the step shows what it uses and proposes its timers',()=>{
  const recipe={ ...preview,recipe:{ ...preview.recipe,ingredients:[{ ingredient_name:'Farine',quantity:200,unit:'g' },{ ingredient_name:'Lait',quantity:0.25,unit:'l' },
    { ingredient_name:'Sel',quantity:null,unit:null },{ ingredient_name:'sel',quantity:1,unit:'pincée' },{ ingredient_name:'Sucre',quantity:50,unit:'g' }] } };
  const STEPS=['Mélanger la farine, le lait et le sel.','Préchauffer le four à 180 °C puis cuire 20 à 25 minutes.','Laisser reposer 10 min.'];
  async function cook() {
    localStorage.clear();jest.mocked(previewRecipeStock).mockResolvedValue(recipe);
    await startCookingSession(A,{ id:R,source:'recipes' },STEPS);
    show();
  }
  const field=()=>screen.getByLabelText('Durée du minuteur en minutes') as HTMLInputElement;
  test('the ingredients the step names, for the portions chosen; the same one twice is joined, never added',async()=>{
    await cook();
    fireEvent.change(screen.getByLabelText('Nombre de portions'),{ target:{ value:'8' } });
    expect(screen.getAllByRole('listitem').map(item=>item.textContent)).toContain('Lait · 0,5 l');
    fireEvent.click(screen.getByRole('button',{ name:'Commencer les étapes' }));
    const used=screen.getByRole('list',{ name:'Dans cette étape' });
    expect(Array.from(used.querySelectorAll('li')).map(item=>item.textContent)).toEqual(['Farine · 400 g','Lait · 0,5 l','Sel · quantité à vérifier + 2 pincée']);
    expect(screen.getByText('Quantités pour toute la recette (8 portions).')).toBeTruthy();
    expect(screen.getByText('Tous les ingrédients (5)')).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{ name:'Suivante' }));fireEvent.click(screen.getByRole('button',{ name:'Suivante' }));
    expect(screen.queryByRole('list',{ name:'Dans cette étape' })).toBeNull();
    expect(screen.getByText('Tous les ingrédients (5)')).toBeTruthy();
  });
  test('a duration of the step is a button; nothing starts without a gesture, a temperature is no timer',async()=>{
    await cook();
    fireEvent.click(screen.getByRole('button',{ name:'Commencer les étapes' }));
    expect(screen.queryByRole('button',{ name:/^Démarrer \d/ })).toBeNull();
    expect(field().value).toBe('5');
    fireEvent.click(screen.getByRole('button',{ name:'Suivante' }));
    expect(screen.getAllByRole('button',{ name:/^Démarrer \d/ }).map(button=>button.textContent)).toEqual(['Démarrer 20 min']);
    expect(screen.getByText('20 à 25 minutes : le minuteur prend la durée la plus courte.')).toBeTruthy();
    expect(readCookingSessions(A)[0].timers).toEqual([]);
    fireEvent.click(screen.getByRole('button',{ name:'Démarrer 20 min' }));
    const [timer]=readCookingSessions(A)[0].timers;
    expect(timer).toMatchObject({ step:1,duration_ms:1_200_000 });
    expect(timer.label).toContain('cuire 20 à 25 minutes');
    expect(screen.getByText(/^Étape 2 · .*cuire 20 à 25 minutes$/)).toBeTruthy();
  });
  test('the duration field takes the first duration of each step, and keeps what is typed for it',async()=>{
    await cook();
    fireEvent.click(screen.getByRole('button',{ name:'Commencer les étapes' }));fireEvent.click(screen.getByRole('button',{ name:'Suivante' }));
    expect(field().value).toBe('20');
    fireEvent.change(field(),{ target:{ value:'30' } });
    fireEvent.click(screen.getByRole('button',{ name:'Suivante' }));
    expect(field().value).toBe('10');
    fireEvent.click(screen.getByRole('button',{ name:'Précédente' }));
    expect(field().value).toBe('30');
  });
});
