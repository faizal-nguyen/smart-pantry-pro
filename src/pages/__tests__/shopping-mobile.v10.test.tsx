import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { formatMoney, shoppingShareText } from '@smart/shared';
import SmartShoppingList from '../SmartShoppingList';
const owner='00000000-0000-4000-8000-000000000001';
const mockAdd=jest.fn(),mockToggle=jest.fn(),mockUndo=jest.fn(),mockAdopt=jest.fn();
let mockPending=false,mockChange:{ commandId:string;message:string }|null=null;
// Ce test couvre l'ancienne interface : la nouvelle est celle par défaut depuis le 2026-12-09.
jest.mock('@/hooks/useUiVersion', () => ({ useUiV2: () => false }));
jest.mock('@/hooks/useAuthenticatedUser',()=>({ useAuthenticatedUser:()=>({ id:owner }) }));
const FLOUR={ id:'line',product:{ name:'Farine' },quantity:1,unit:'kg',is_purchased:false };
let mockList:Record<string,unknown>[]=[FLOUR],mockOrder:string[]|null=null,mockLoading=false,mockPreferencesLoading=false;
const mockSaveOrder=jest.fn();
jest.mock('@/hooks/useRoutinePreferences',()=>({ useRoutinePreferences:()=>({ data:mockPreferencesLoading ? undefined : { aisle_order:mockOrder },
  isLoading:mockPreferencesLoading,isError:false,update:mockSaveOrder }) }));
const RICE='10000000-0000-4000-8000-000000000001';
const RICE_RESTOCK={ productId:RICE,name:'Riz',kind:'deficit',quantity:0.75,unit:'kg',counted:0.25,threshold:{ quantity:1,unit:'kg' },unverified:false,
  reason:null,expiredUseBy:0,mark:1,lastStoredAt:null };
const mockRefetchSuggestions=jest.fn();
let mockSuggestions:Record<string,unknown>={},mockSuggestionsInput:Record<string,unknown>={},mockShoppingError:string|null=null;
const quietSuggestions=()=>({ status:'waiting',restock:[],frequent:[],candidates:new Set(),now:new Date('2026-12-01T10:00:00Z'),available:true,refetch:mockRefetchSuggestions });
jest.mock('@/hooks/useShoppingSuggestions',()=>({ useShoppingSuggestions:(input:Record<string,unknown>)=>{ mockSuggestionsInput=input;return mockSuggestions; } }));
jest.mock('@/hooks/useShoppingList',()=>({ useShoppingList:()=>({ shoppingList:mockList,loading:mockLoading,error:mockShoppingError,addToShoppingList:mockAdd,togglePurchased:mockToggle,getPurchasedCount:()=>0,pendingTransfer:mockPending,refetch:jest.fn(),
  lastShoppingChange:mockChange,undoLastShoppingChange:mockUndo,adoptShoppingChange:mockAdopt }) }));
jest.mock('@/components/shopping/ShoppingStorageReview',()=>({ __esModule:true,default:()=>null }));
jest.mock('@/components/shopping/EditShoppingItemDialog',()=>({ __esModule:true,default:()=>null }));
beforeEach(()=>{ localStorage.clear();jest.clearAllMocks();mockPending=false;mockChange=null;mockList=[FLOUR];mockOrder=null;mockLoading=false;mockPreferencesLoading=false;mockSuggestions=quietSuggestions();mockShoppingError=null; });
test('the last confirmed list change is announced with its undo',async()=>{
  mockChange={ commandId:'c1',message:'Lait : 1 l ajouté, 2 l au total.' };
  mockUndo.mockResolvedValue(undefined);
  render(<MemoryRouter><SmartShoppingList /></MemoryRouter>);
  expect(screen.getByText('Lait : 1 l ajouté, 2 l au total.').closest('[role="status"]')).not.toBeNull();
  fireEvent.click(screen.getByRole('button',{ name:'Annuler : Lait : 1 l ajouté, 2 l au total.' }));
  expect(mockUndo).toHaveBeenCalledTimes(1);
  expect(await screen.findByText('Action annulée.')).toBeInTheDocument();
});
test('adding is progressive, an error preserves the draft, and closing restores access to the list',async()=>{
  mockAdd.mockRejectedValueOnce(new Error('Ajout non confirmé.'));
  render(<MemoryRouter><SmartShoppingList /></MemoryRouter>);
  expect(screen.getByRole('checkbox',{ name:'Marquer acheté : Farine' })).toBeVisible();
  expect(screen.queryByRole('textbox',{ name:'Ajouter un produit' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{ name:'Ajouter' }));
  fireEvent.change(screen.getByRole('textbox',{ name:'Ajouter un produit' }),{ target:{ value:'Riz' } });
  fireEvent.click(screen.getByRole('button',{ name:'Préciser la quantité' }));
  fireEvent.change(screen.getByRole('textbox',{ name:'Quantité' }),{ target:{ value:'2' } });
  fireEvent.change(screen.getByRole('combobox',{ name:'Unité' }),{ target:{ value:'kg' } });
  fireEvent.click(screen.getByRole('button',{ name:'Ajouter aux courses' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Ajout non confirmé.');
  fireEvent.click(screen.getByRole('button',{ name:'Fermer' }));
  fireEvent.click(screen.getByRole('button',{ name:'Ajouter' }));
  expect(screen.getByRole('textbox',{ name:'Ajouter un produit' })).toHaveValue('Riz');
  expect(screen.getByRole('textbox',{ name:'Quantité' })).toHaveValue('2');
  expect(screen.getByRole('combobox',{ name:'Unité' })).toHaveValue('kg');
  expect(mockAdd).toHaveBeenCalledTimes(1);
});
async function openAdd(name:string) {
  fireEvent.click(screen.getByRole('button',{ name:'Ajouter' }));
  fireEvent.change(screen.getByRole('textbox',{ name:'Ajouter un produit' }),{ target:{ value:name } });
  fireEvent.click(screen.getByRole('button',{ name:'Préciser la quantité' }));
}
test('the unit of the row already on the list is proposed so the add tops it up; an explicit choice wins',async()=>{
  mockAdd.mockResolvedValue(undefined);
  render(<MemoryRouter><SmartShoppingList /></MemoryRouter>);
  await openAdd(' farine ');
  expect(screen.getByRole('combobox',{ name:'Unité' })).toHaveValue('kg');
  expect(screen.getByText('Unité de la ligne déjà prévue : la quantité s’y ajoutera.')).toBeInTheDocument();
  fireEvent.change(screen.getByRole('textbox',{ name:'Quantité' }),{ target:{ value:'0,5' } });
  fireEvent.click(screen.getByRole('button',{ name:'Ajouter aux courses' }));
  await waitFor(()=>expect(mockAdd).toHaveBeenCalledWith(expect.objectContaining({ productName:'farine',quantity:.5,unit:'kg' })));
  await waitFor(()=>expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  await openAdd('Farine');
  fireEvent.change(screen.getByRole('combobox',{ name:'Unité' }),{ target:{ value:'paquet' } });
  expect(screen.queryByText('Unité de la ligne déjà prévue : la quantité s’y ajoutera.')).not.toBeInTheDocument();
  fireEvent.change(screen.getByRole('textbox',{ name:'Quantité' }),{ target:{ value:'1' } });
  fireEvent.click(screen.getByRole('button',{ name:'Ajouter aux courses' }));
  await waitFor(()=>expect(mockAdd).toHaveBeenLastCalledWith(expect.objectContaining({ unit:'paquet' })));
});
test('a product not on the list keeps the default unit, and « Autre… » takes a typed unit',async()=>{
  mockAdd.mockResolvedValue(undefined);
  render(<MemoryRouter><SmartShoppingList /></MemoryRouter>);
  await openAdd('Riz');
  expect(screen.getByRole('combobox',{ name:'Unité' })).toHaveValue('pièce');
  fireEvent.change(screen.getByRole('combobox',{ name:'Unité' }),{ target:{ value:'__other__' } });
  fireEvent.change(screen.getByRole('textbox',{ name:'Autre unité' }),{ target:{ value:'bocal' } });
  fireEvent.change(screen.getByRole('textbox',{ name:'Quantité' }),{ target:{ value:'2' } });
  fireEvent.click(screen.getByRole('button',{ name:'Ajouter aux courses' }));
  await waitFor(()=>expect(mockAdd).toHaveBeenCalledWith(expect.objectContaining({ productName:'Riz',quantity:2,unit:'bocal' })));
});
test('checking a purchase sends its explicit state; a pending transfer freezes edits and keeps recovery visible',async()=>{
  mockToggle.mockResolvedValue(undefined);
  const page=render(<MemoryRouter><SmartShoppingList /></MemoryRouter>);
  fireEvent.click(screen.getByRole('checkbox',{ name:'Marquer acheté : Farine' }));
  expect(mockToggle).toHaveBeenCalledWith('line',true);
  mockPending=true;page.rerender(<MemoryRouter><SmartShoppingList /></MemoryRouter>);
  expect(screen.getByRole('checkbox',{ name:'Marquer acheté : Farine' })).toBeDisabled();
  await waitFor(()=>expect(screen.getByRole('button',{ name:'Vérifier le rangement' })).toBeEnabled());
});
// V11-01 E2: the list leads to what the week's menu needs.
test('the list leads to the week’s shopping from the menu',()=>{
  render(<MemoryRouter><SmartShoppingList /></MemoryRouter>);
  expect(screen.getByRole('link',{ name:'Courses du menu' })).toHaveAttribute('href','/shopping/week');
});

// V11-01 E5b: the receipt has its own page; a receipt applied there arrives here with its notice, read once.
test('Courses opens the receipt page, and adopts the notice of a receipt applied there once',()=>{
  function Location() { const location=useLocation(); return <output data-testid="location">{JSON.stringify(location.state)}</output>; }
  const notice={ commandId:'c9',message:'Ticket rapproché : 3 achats cochés.' };
  mockChange=notice;
  render(<MemoryRouter initialEntries={[{ pathname:'/shopping/list',state:{ shoppingChange:notice } }]}><Routes><Route path="/shopping/list" element={<><SmartShoppingList /><Location /></>} /></Routes></MemoryRouter>);
  expect(screen.getByRole('link',{ name:'Scanner le ticket' })).toHaveAttribute('href','/shopping/ticket');
  expect(mockAdopt).toHaveBeenCalledTimes(1);
  expect(mockAdopt).toHaveBeenCalledWith(notice);
  expect(screen.getByTestId('location')).toHaveTextContent('null');
  expect(screen.getByRole('button',{ name:'Annuler : Ticket rapproché : 3 achats cochés.' })).toHaveFocus();
});

/** A sum as the page writes it, its no-break spaces read as spaces, as Testing Library reads the page. */
const money=(value:number)=>formatMoney(value).replace(/\s/g,' ');
const line=(id:string,name:string,extra:Record<string,unknown>={})=>({ id,product:{ name,category:null },quantity:1,unit:'pièce',is_purchased:false,
  store_section:null,estimated_line_price:null,line_price_review:false,...extra });
const E6_LIST=[line('milk','Lait',{ product:{ name:'Lait',category:'Produits laitiers' },estimated_line_price:1.25 }),
  line('apples','Pommes',{ product:{ name:'Pommes',category:'Fruits et légumes' },quantity:2,unit:'kg' }),
  line('butter','Beurre',{ store_section:'Crèmerie',line_price_review:true }),
  line('rice','Riz',{ product:{ name:'Riz',category:'Épicerie' },is_purchased:true,estimated_line_price:9 })];
test('what is left to buy is grouped by aisle in the account order, with the total of the known line prices',()=>{
  mockList=E6_LIST;mockOrder=['cremerie'];
  render(<MemoryRouter><SmartShoppingList /></MemoryRouter>);
  expect(screen.getAllByRole('heading',{ level:3 }).map(heading=>heading.textContent)).toEqual(['Crèmerie (2)','Fruits et légumes (1)']);
  const dairy=screen.getByRole('region',{ name:'Crèmerie (2)' });
  expect(within(dairy).getAllByRole('checkbox').map(box=>box.getAttribute('aria-label'))).toEqual(['Marquer acheté : Lait','Marquer acheté : Beurre']);
  expect(within(dairy).getByText(/prix à revoir/)).toBeInTheDocument();
  expect(within(dairy).getByText(new RegExp(money(1.25)))).toBeInTheDocument();
  // Some prices are missing: the sum is said to be partial, never presented as the total.
  expect(screen.getByText(`Total partiel : ${money(1.25)} · 2 articles sans prix`)).toBeInTheDocument();
});
test('the total covers what the list shows: complete when every price is known, the search included',()=>{
  mockList=E6_LIST;
  render(<MemoryRouter><SmartShoppingList /></MemoryRouter>);
  fireEvent.change(screen.getByRole('searchbox',{ name:'Rechercher dans les courses' }),{ target:{ value:'lait' } });
  expect(screen.getByRole('heading',{ level:2,name:'À acheter (1)' })).toBeInTheDocument();
  expect(screen.getByText(`Total estimé : ${money(1.25)}`)).toBeInTheDocument();
});
test('a checked purchase leaves the list: the focus goes to the next one, then to the heading',async()=>{
  mockList=E6_LIST;mockOrder=['cremerie'];mockToggle.mockResolvedValue(undefined);
  render(<MemoryRouter><SmartShoppingList /></MemoryRouter>);
  fireEvent.click(screen.getByRole('checkbox',{ name:'Marquer acheté : Lait' }));
  await waitFor(()=>expect(screen.getByRole('checkbox',{ name:'Marquer acheté : Beurre' })).toHaveFocus());
});
test('the last purchase left checked sends the focus to the heading of what is left to buy',async()=>{
  mockList=[line('eggs','Œufs')];mockToggle.mockResolvedValue(undefined);
  render(<MemoryRouter><SmartShoppingList /></MemoryRouter>);
  fireEvent.click(screen.getByRole('checkbox',{ name:'Marquer acheté : Œufs' }));
  await waitFor(()=>expect(screen.getByRole('heading',{ level:2,name:/^À acheter/ })).toHaveFocus());
});
test('a refused check keeps the focus where it was',async()=>{
  mockList=E6_LIST;mockToggle.mockRejectedValueOnce(new Error('Action non confirmée.'));
  render(<MemoryRouter><SmartShoppingList /></MemoryRouter>);
  const milk=screen.getByRole('checkbox',{ name:'Marquer acheté : Lait' });
  milk.focus();
  fireEvent.click(milk);
  expect(await screen.findByRole('alert')).toHaveTextContent('Action non confirmée.');
  expect(milk).toHaveFocus();
});
test('sharing waits for the list, and the aisle order for the preferences',()=>{
  mockLoading=true;
  const { unmount }=render(<MemoryRouter><SmartShoppingList /></MemoryRouter>);
  expect(screen.getByRole('button',{ name:'Partager la liste' })).toBeDisabled();
  unmount();
  mockLoading=false;mockPreferencesLoading=true;
  render(<MemoryRouter><SmartShoppingList /></MemoryRouter>);
  expect(screen.getByRole('button',{ name:'Partager la liste' })).toBeEnabled();
  expect(screen.getByRole('button',{ name:'Ordre des rayons' })).toBeDisabled();
});
test('the checked purchases stay folded while something is left to buy; a search or an empty list shows them',()=>{
  mockList=E6_LIST;
  const { unmount }=render(<MemoryRouter><SmartShoppingList /></MemoryRouter>);
  expect(screen.queryByRole('checkbox',{ name:'Remettre à acheter : Riz' })).not.toBeInTheDocument();
  const unfold=screen.getByRole('button',{ name:'Afficher les achats cochés (1)' });
  expect(unfold).toHaveAttribute('aria-expanded','false');
  fireEvent.click(unfold);
  expect(screen.getByRole('checkbox',{ name:'Remettre à acheter : Riz' })).toBeVisible();
  expect(screen.getByRole('button',{ name:'Masquer les achats cochés (1)' })).toHaveAttribute('aria-expanded','true');
  unmount();
  render(<MemoryRouter><SmartShoppingList /></MemoryRouter>);
  fireEvent.change(screen.getByRole('searchbox',{ name:'Rechercher dans les courses' }),{ target:{ value:'riz' } });
  expect(screen.getByRole('checkbox',{ name:'Remettre à acheter : Riz' })).toBeVisible();
});
test('without a known price there is no total, only the count; with nothing left, no total line',()=>{
  mockList=[line('eggs','Œufs'),line('salt','Sel')];
  const { unmount }=render(<MemoryRouter><SmartShoppingList /></MemoryRouter>);
  expect(screen.getByText('Aucun prix renseigné · 2 articles sans prix')).toBeInTheDocument();
  expect(screen.getByRole('button',{ name:'Ordre des rayons' })).toBeEnabled();
  unmount();
  mockList=[line('rice','Riz',{ is_purchased:true,estimated_line_price:9 })];
  render(<MemoryRouter><SmartShoppingList /></MemoryRouter>);
  expect(screen.queryByText(/Total estimé|Aucun prix/)).not.toBeInTheDocument();
  expect(screen.getByRole('checkbox',{ name:'Remettre à acheter : Riz' })).toBeVisible();
});
describe('sharing the list',()=>{
  const share=navigator.share, clipboard=navigator.clipboard;
  afterEach(()=>{ Object.assign(navigator,{ share,clipboard }); });
  test('the system sheet receives the list by aisle; closing it says nothing',async()=>{
    mockList=E6_LIST;mockOrder=['cremerie'];
    const sheet=jest.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(Object.assign(new Error('closed'),{ name:'AbortError' }));
    const copy=jest.fn();
    Object.assign(navigator,{ share:sheet,clipboard:{ writeText:copy } });
    render(<MemoryRouter><SmartShoppingList /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button',{ name:'Partager la liste' }));
    await waitFor(()=>expect(sheet).toHaveBeenCalledWith({ title:'Ma liste de courses',text:shoppingShareText(E6_LIST,['cremerie']) }));
    fireEvent.click(screen.getByRole('button',{ name:'Partager la liste' }));
    await waitFor(()=>expect(sheet).toHaveBeenCalledTimes(2));
    expect(copy).not.toHaveBeenCalled();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
  test('without a sheet, or when it fails, the list is copied',async()=>{
    const copy=jest.fn().mockResolvedValue(undefined);
    Object.assign(navigator,{ share:undefined,clipboard:{ writeText:copy } });
    const { unmount }=render(<MemoryRouter><SmartShoppingList /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button',{ name:'Partager la liste' }));
    expect(await screen.findByText('Liste copiée.')).toBeInTheDocument();
    expect(copy).toHaveBeenCalledWith('Ma liste de courses\n\nAutres\n- Farine : 1 kg');
    unmount();
    Object.assign(navigator,{ share:jest.fn().mockRejectedValue(new Error('not allowed')) });
    render(<MemoryRouter><SmartShoppingList /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button',{ name:'Partager la liste' }));
    expect(await screen.findByText('Liste copiée.')).toBeInTheDocument();
    expect(copy).toHaveBeenCalledTimes(2);
  });
});
test('the aisle order is set from the list and saved for the account alone',async()=>{
  mockList=E6_LIST;mockSaveOrder.mockResolvedValue(undefined);
  render(<MemoryRouter><SmartShoppingList /></MemoryRouter>);
  fireEvent.click(screen.getByRole('button',{ name:'Ordre des rayons' }));
  const dialog=screen.getByRole('dialog',{ name:'Ordre des rayons' });
  fireEvent.click(within(dialog).getByRole('button',{ name:'Monter Crèmerie' }));
  fireEvent.click(within(dialog).getByRole('button',{ name:'Enregistrer l’ordre' }));
  await waitFor(()=>expect(mockSaveOrder).toHaveBeenCalledWith({ aisle_order:['fruits-et-legumes','boulangerie','boucherie-poissonnerie','cremerie',
    'charcuterie-traiteur','epicerie-salee','epicerie-sucree','surgeles','boissons','hygiene-beaute','maison-entretien','autres'] }));
  await waitFor(()=>expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
});

describe('suggestions (V11-05 E7)',()=>{
  const ready=()=>{ mockSuggestions={ ...quietSuggestions(),status:'ready',restock:[RICE_RESTOCK],candidates:new Set([RICE]) }; };
  test('a suggestion is added through the list with its product and its origin; the hook reads the list as it is',async()=>{
    ready();mockAdd.mockResolvedValue(undefined);
    render(<MemoryRouter><SmartShoppingList /></MemoryRouter>);
    expect(mockSuggestionsInput).toEqual(expect.objectContaining({ shoppingList:[FLOUR],loading:false,error:null,pendingTransfer:false }));
    fireEvent.click(screen.getByText(/^Réassort/));
    fireEvent.click(screen.getByRole('button',{ name:'Ajouter 0,75 kg de Riz aux courses' }));
    await waitFor(()=>expect(mockAdd).toHaveBeenCalledWith({ productName:'Riz',productId:RICE,quantity:0.75,unit:'kg',category:'' },'restock'));
  });
  test('a double tap sends one add, and no « already running » alert',async()=>{
    ready();
    let settle:()=>void=()=>undefined;
    mockAdd.mockImplementation(()=>new Promise<void>(resolve=>{ settle=resolve; }));
    render(<MemoryRouter><SmartShoppingList /></MemoryRouter>);
    fireEvent.click(screen.getByText(/^Réassort/));
    const add=screen.getByRole('button',{ name:'Ajouter 0,75 kg de Riz aux courses' });
    // Two taps in the same frame: no render between them disables the button, the guards by reference must hold.
    act(()=>{ add.click();add.click(); });
    expect(mockAdd).toHaveBeenCalledTimes(1);
    settle();
    await waitFor(()=>expect(screen.queryByText('Riz')).not.toBeInTheDocument());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
  test('a refused add says why, keeps the proposal and reads the suggestions again',async()=>{
    ready();mockAdd.mockRejectedValueOnce(new Error('Ce produit n’existe plus : la liste et les suggestions sont relues.'));
    render(<MemoryRouter><SmartShoppingList /></MemoryRouter>);
    fireEvent.click(screen.getByText(/^Réassort/));
    fireEvent.click(screen.getByRole('button',{ name:'Ajouter 0,75 kg de Riz aux courses' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Ce produit n’existe plus : la liste et les suggestions sont relues.');
    expect(mockRefetchSuggestions).toHaveBeenCalled();
    expect(screen.getByText('Riz')).toBeInTheDocument();
  });
  test('a list that cannot be read is said to the suggestions, which then wait; a refused write on a read list is not',()=>{
    mockList=[];mockShoppingError='Impossible de charger les courses. Réessaie.';
    const { unmount }=render(<MemoryRouter><SmartShoppingList /></MemoryRouter>);
    expect(mockSuggestionsInput).toEqual(expect.objectContaining({ error:'Impossible de charger les courses. Réessaie.' }));
    unmount();
    mockList=[FLOUR];mockShoppingError='Action non confirmée.';
    render(<MemoryRouter><SmartShoppingList /></MemoryRouter>);
    expect(mockSuggestionsInput).toEqual(expect.objectContaining({ error:null }));
  });
});
