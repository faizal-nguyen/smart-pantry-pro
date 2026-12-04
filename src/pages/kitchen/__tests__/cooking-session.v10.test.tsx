import { act,fireEvent,render,screen,waitFor } from '@testing-library/react';
import { MemoryRouter,Routes,Route } from 'react-router-dom';
import CookingSessionPage from '../CookingSessionPage';
import { startCookingSession,readCookingSessions,patchCookingSession } from '@/services/cookingSessions';
import { kitchenAlarm } from '@/lib/kitchenAlarm';
import { executeStockCommand,previewRecipeStock } from '@/services/stockCommands';
const A='00000000-0000-4000-8000-000000000001',ID='40000000-0000-4000-8000-000000000001',R='30000000-0000-4000-8000-000000000001',LOT='20000000-0000-4000-8000-000000000001';
jest.mock('@/hooks/useAuthenticatedUser',()=>({ useAuthenticatedUser:()=>({ id:A }) }));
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
test('actual quantity enters one typed confirmation, then reopening the completed screen sends nothing',async()=>{
  jest.mocked(executeStockCommand).mockResolvedValue({ command_id:ID,command_type:'consume_recipe',status:'confirmed',journal_id:ID,affected_tables:['inventory','cooking_journal'] });
  const page=show();fireEvent.click(screen.getByRole('button',{ name:'Commencer les étapes' }));fireEvent.click(screen.getByRole('button',{ name:'Suivante' }));fireEvent.click(screen.getByRole('button',{ name:'J’ai terminé : vérifier les ingrédients' }));
  await waitFor(()=>expect(screen.getByRole('button',{ name:'Confirmer et mettre à jour le stock' })).toBeEnabled());
  fireEvent.change(screen.getByLabelText('Quantité utilisée de Farine'),{ target:{ value:'125' } });
  fireEvent.click(screen.getByRole('button',{ name:'Confirmer et mettre à jour le stock' }));
  await screen.findByText('Le stock et le journal sont confirmés. Ce repas ne sera pas enregistré une deuxième fois.');
  expect(executeStockCommand).toHaveBeenCalledWith(expect.objectContaining({ payload:expect.objectContaining({ adjustments:[{ ingredient_index:0,quantity:125,unit:'g' }] }) }),A);
  page.unmount();show();expect(executeStockCommand).toHaveBeenCalledTimes(1);
});

// V11-05 E9: a lot in boîtes against a recipe in grams goes through the packaging of its product.
describe('packaging',()=>{
  const PRODUCT='10000000-0000-4000-8000-000000000001';
  const boxed=(packaging:boolean)=>({ ...preview,recipe:{ ...preview.recipe,name:'Sauce',ingredients:[{ ingredient_name:'Tomates concassées',quantity:200,unit:'g' }] },
    lots:[{ id:LOT,product_id:PRODUCT,product_name:'Tomates concassées',quantity:2,unit:'boîte',stock_version:0,
      ...(packaging ? { packaging:{ count_unit:'boîte',quantity:400,unit:'g',settings_version:3 } } : {}) }] });
  async function review(packaging:boolean) {
    localStorage.clear();jest.mocked(previewRecipeStock).mockResolvedValue(boxed(packaging));
    await startCookingSession(A,{ id:R,source:'recipes' },['Mélanger']);
    show();fireEvent.click(screen.getByRole('button',{ name:'Commencer les étapes' }));
    fireEvent.click(screen.getByRole('button',{ name:'J’ai terminé : vérifier les ingrédients' }));
  }
  test('the line says the conversion it uses, and the confirmation declares the packaging on its version',async()=>{
    jest.mocked(executeStockCommand).mockResolvedValue({ command_id:ID,command_type:'consume_recipe',status:'confirmed',journal_id:ID,affected_tables:['inventory','cooking_journal'] });
    await review(true);
    expect(await screen.findByText(/retirer 0,5 boîte .* 1 boîte = 400 g, ton conditionnement/)).toBeTruthy();
    await waitFor(()=>expect(screen.getByRole('button',{ name:'Confirmer et mettre à jour le stock' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button',{ name:'Confirmer et mettre à jour le stock' }));
    await waitFor(()=>expect(executeStockCommand).toHaveBeenCalledWith(expect.objectContaining({ payload:expect.objectContaining({
      equivalences:[{ product_id:PRODUCT,settings_version:3 }] }) }),A));
  });
  // Review 2026-12-02: the lot chosen as a substitute is the one asked about; a packaging in another unit is replaced, said so.
  test('the prompt asks about the lot chosen in « Lot ou substitution », and names a packaging it would replace',async()=>{
    const OTHER='20000000-0000-4000-8000-000000000009',PEELED='10000000-0000-4000-8000-000000000009';
    const both={ ...boxed(true),lots:[...boxed(true).lots,{ id:OTHER,product_id:PEELED,product_name:'Tomates pelées',quantity:3,unit:'boîte',stock_version:0,
      packaging:{ count_unit:'bocal',quantity:0.75,unit:'l',settings_version:1 } }] };
    localStorage.clear();jest.mocked(previewRecipeStock).mockResolvedValue(both);
    await startCookingSession(A,{ id:R,source:'recipes' },['Mélanger']);
    show();fireEvent.click(screen.getByRole('button',{ name:'Commencer les étapes' }));
    fireEvent.click(screen.getByRole('button',{ name:'J’ai terminé : vérifier les ingrédients' }));
    await screen.findByText(/1 boîte = 400 g, ton conditionnement/);
    expect(screen.queryByRole('form',{ name:/Conditionnement de/ })).toBeNull();
    fireEvent.change(screen.getByRole('combobox',{ name:'Lot pour Tomates concassées' }),{ target:{ value:OTHER } });
    const prompt=await screen.findByRole('form',{ name:'Conditionnement de Tomates pelées' });
    expect(prompt.textContent).toContain('Il remplace « 1 bocal = 0,75 l », enregistré pour ce produit.');
  });
  test('without a packaging, it is asked on the spot, saved for the product, and the stock is checked again',async()=>{
    mockSaveSetting.mockResolvedValue({ is_staple:false,min_quantity:null,min_unit:null,settings_version:0,equivalence_count_unit:'boîte',equivalence_quantity:400,equivalence_unit:'g' });
    await review(false);
    const prompt=await screen.findByRole('form',{ name:'Conditionnement de Tomates concassées' });
    expect(prompt.textContent).toContain('Ton stock compte Tomates concassées en boîte : combien contient 1 boîte ?');
    // The prompt says what is to settle: the generic warning is not repeated above it.
    expect(document.querySelector('p.text-destructive[role="status"]')).toBeNull();
    expect(screen.getByRole('button',{ name:'Confirmer et mettre à jour le stock' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button',{ name:'Enregistrer le conditionnement' }));
    expect(await screen.findByText('Indique ce que contient un emballage : plus de 0, jusqu’à 100 000.')).toBeTruthy();
    expect(mockSaveSetting).not.toHaveBeenCalled();
    fireEvent.change(screen.getByRole('textbox',{ name:'Contenu de 1 boîte' }),{ target:{ value:'400' } });
    const calls=jest.mocked(previewRecipeStock).mock.calls.length;
    fireEvent.click(screen.getByRole('button',{ name:'Enregistrer le conditionnement' }));
    await waitFor(()=>expect(mockSaveSetting).toHaveBeenCalledWith({ isStaple:false,minimum:null,packaging:{ countUnit:'boîte',quantity:400,unit:'g' } }));
    await waitFor(()=>expect(jest.mocked(previewRecipeStock).mock.calls.length).toBeGreaterThan(calls));
    // Said, and the focus lands on it: the form it replaces is gone.
    const notice=await screen.findByText('Conditionnement enregistré : 1 boîte de Tomates concassées = 400 g.');
    expect(notice.getAttribute('role')).toBe('status');
    expect(notice).toHaveFocus();
  });
  // V11-03 E5: the prompt rendered nothing when the product's setting could not be read, and the line said nothing.
  test('a product setting that cannot be read leaves the reason said',async()=>{
    mockSettingAvailable=false;
    await review(false);
    await waitFor(()=>expect(document.querySelector('p.text-destructive[role="status"]')).not.toBeNull());
    expect(screen.queryByRole('form',{ name:'Conditionnement de Tomates concassées' })).toBeNull();
    expect(screen.getByRole('button',{ name:'Confirmer et mettre à jour le stock' })).toBeDisabled();
  });
});


// Tests sur téléphone (4 décembre 2026) : « Stock insuffisant ou quantité/unité à vérifier. » ne disait pas lequel des cas.
describe('what blocks an ingredient is said, case by case',()=>{
  async function review(lots=preview.lots) {
    localStorage.clear();jest.mocked(previewRecipeStock).mockResolvedValue({ ...preview,lots });
    await startCookingSession(A,{ id:R,source:'recipes' },['Mélanger']);
    show();fireEvent.click(screen.getByRole('button',{ name:'Commencer les étapes' }));
    fireEvent.click(screen.getByRole('button',{ name:'J’ai terminé : vérifier les ingrédients' }));
  }
  async function said(text:string) {
    const message=await screen.findByText(text);
    expect(message).toHaveAttribute('role','status');
    expect(message).toHaveClass('text-destructive');
    expect(screen.getByRole('button',{ name:'Confirmer et mettre à jour le stock' })).toBeDisabled();
  }
  test('no lot of the stock matches',async()=>{
    await review([]);
    await said('Rien de disponible dans ton stock pour cet ingrédient : choisis un lot dans « Lot ou substitution », ou coche « Utilisé hors de mon stock suivi ».');
  });
  test('the stock holds less than the quantity typed',async()=>{
    await review();
    fireEvent.change(screen.getByLabelText('Quantité utilisée de Farine'),{ target:{ value:'5000' } });
    await said('Ton stock n’en a pas assez pour cette quantité : baisse-la, choisis un autre lot, ou coche « Utilisé hors de mon stock suivi ».');
  });
  test('the lot is counted in another kind of unit',async()=>{
    await review();
    fireEvent.change(screen.getByLabelText('Unité utilisée de Farine'),{ target:{ value:'pièce' } });
    await said('Ton lot est compté autrement (en pièces, en poids ou en volume) : change l’unité, choisis un autre lot, ou coche « Utilisé hors de mon stock suivi ».');
  });
  test('the unit typed is unknown',async()=>{
    await review();
    fireEvent.change(screen.getByLabelText('Unité utilisée de Farine'),{ target:{ value:'pincée' } });
    await said('Unité à vérifier : écris par exemple g, ml ou pièce, ou choisis un autre lot. Si c’est l’unité du lot, corrige-la dans « Mon stock ».');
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
    await waitFor(()=>expect(screen.getByRole('button',{ name:'Confirmer et mettre à jour le stock' })).toBeEnabled());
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
