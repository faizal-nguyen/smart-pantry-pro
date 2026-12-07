// The queue action, as a marker naming the reference it acts on.
jest.mock('../RecipeLibraryActions',()=>({__esModule:true,default:({ recipe,name,queuedAs }:{ recipe:{ id:string;source:string };name:string;queuedAs?:{ id:string;source:string } })=><button>{`À cuisiner bientôt : ${name} (${recipe.source}:${recipe.id})${queuedAs ? ` = ${queuedAs.source}:${queuedAs.id}` : ''}`}</button>}));
jest.mock('../PersonalizedRecipeSuggestions',()=>({ __esModule:true,default:({ onBrowse }:{ onBrowse?:()=>void })=><button onClick={onBrowse}>Parcourir les recettes</button> }));
// The former screen writes its search in the URL at each key, as the real one does.
const mockLegacy={ mounts:0 };
jest.mock('../RoutineRecipeLibraryLegacy',()=>({ __esModule:true,default:function Legacy() {
  const { useSearchParams }=jest.requireActual('react-router-dom'),{ useEffect }=jest.requireActual('react');
  const [params,setParams]=useSearchParams();
  useEffect(()=>{ mockLegacy.mounts+=1; },[]);
  return <><p>Ancienne bibliothèque</p><input aria-label="Recherche de l’ancienne bibliothèque" value={params.get('search') ?? ''}
    onChange={event=>setParams((previous:URLSearchParams)=>{ const next=new URLSearchParams(previous);next.set('search',event.target.value);return next; },{ replace:true })}/></>;
} }));
import { act,fireEvent,render,screen,waitFor,within } from '@testing-library/react';
import { MemoryRouter,useLocation,useNavigate } from 'react-router-dom';
import { QueryClient,QueryClientProvider } from '@tanstack/react-query';
import { RecipeLibraryQuerySchema,recipeLibraryCards,selectRecipeLibraryPage,type RecipeLibraryQueryInput,type RecipeLibraryRows } from '@smart/shared';
import { ApiError } from '@/lib/apiError';
import { readRecipeLibrary } from '@/services/recipeLibraryApi';
import { dispatchAgentDbChanged } from '@/lib/agentEvents';
import RoutineRecipeLibrary from '../RoutineRecipeLibrary';
const A='00000000-0000-4000-8000-000000000001',B='00000000-0000-4000-8000-000000000002';
jest.mock('@/hooks/useAuthenticatedUser',()=>({ useAuthenticatedUser:()=>({ id:'00000000-0000-4000-8000-000000000001' }) }));
jest.mock('@/services/recipeLibraryApi',()=>({ readRecipeLibrary:jest.fn() }));
const mockRead=jest.mocked(readRecipeLibrary);
const at=(day:number)=>`2026-11-${String(day).padStart(2,'0')}T10:00:00Z`;
const catalog={ id:'catalog',title:'Riz simple',photo_url:'/catalog.jpg',prep_time:5,cook_time:15,rest_time:null,servings:2,tags:['Japanese'],ingredients_json:[{ name:'Riz',amount:'100',unit:'g' }],created_at:at(1),updated_at:at(1) };
const ownRows=():RecipeLibraryRows=>({
  recipes:[{ id:'legacy',user_id:A,name:'Pain maison',cuisine_category:'Française',image_url:'/legacy.jpg',prep_time:10,cook_time:20,rest_time:15,servings:4,tags:[],created_at:at(3),updated_at:at(3),recipe_ingredients:[{ ingredient_name:'Farine',inventory_product_id:'flour' }] }],
  userRecipes:[{ id:'wrapper',user_id:A,is_from_catalog:false,catalog_recipe:null,custom_title:'Soupe personnelle',custom_photo_url:'/personal.jpg',custom_ingredients_json:[{ name:'Tomate' }],personal_tags:['Japonaise'],personal_rating:null,custom_modifications:null,created_at:at(2),updated_at:at(2) }],
  catalog:[catalog],
});
let mockRows=ownRows();
const serve=async(_owner:string,query:RecipeLibraryQueryInput)=>selectRecipeLibraryPage(recipeLibraryCards(A,mockRows),RecipeLibraryQuerySchema.parse(query),{ owner:A,favorites:[],now:new Date('2026-12-07T12:00:00Z') });
beforeEach(()=>{ mockRows=ownRows();mockLegacy.mounts=0;mockRead.mockReset();mockRead.mockImplementation(serve); });
afterEach(()=>{ jest.useRealTimers(); });
function Url() {
  const navigate=useNavigate();
  return <><output data-testid="url">{useLocation().search}</output>
    <button onClick={()=>navigate('/kitchen/recipes?search=riz')}>Lien vers riz</button><button onClick={()=>navigate(-1)}>Retour</button></>;
}
function show(route='/kitchen/recipes') {
  return render(<QueryClientProvider client={new QueryClient({ defaultOptions:{ queries:{ retry:false } } })}><MemoryRouter initialEntries={[route]}><RoutineRecipeLibrary onAdd={jest.fn()} isAdding={false}/><Url/></MemoryRouter></QueryClientProvider>);
}
const queries=()=>mockRead.mock.calls.map(call=>call[1]);

test('legacy, custom wrapper and actual catalogue are reachable without invented times',async()=>{
  show();expect(await screen.findByRole('heading',{ name:'Pain maison' })).toBeVisible();expect(screen.getByRole('heading',{ name:'Soupe personnelle' })).toBeVisible();expect(screen.getByRole('heading',{ name:'Riz simple' })).toBeVisible();expect(screen.getByText(/Durée à vérifier/)).toBeVisible();
  expect(screen.getByText('3 recettes')).toBeVisible();
});
test('the ingredient shortcut sends the product and the name, and finds a recipe by its ingredient',async()=>{
  show('/kitchen/recipes?ingredient=flour&ingredient_name=Farine');
  await screen.findByRole('heading',{ name:'Pain maison' });
  expect(screen.queryByRole('heading',{ name:'Riz simple' })).not.toBeInTheDocument();
  expect(queries()).toEqual([{ origin:'all',ingredient:{ product_id:'flour',name:'Farine' } }]);
});
test('the three origins expose their photos and exact source links; image failure preserves navigation',async()=>{
  show();
  await screen.findByRole('heading',{ name:'Pain maison' });
  for (const [name,url,id,source] of [['Pain maison','/legacy.jpg','legacy','recipes'],['Soupe personnelle','/personal.jpg','wrapper','user_recipes'],['Riz simple','/catalog.jpg','catalog','recipes_catalog']]) {
    const row=screen.getByRole('heading',{ name }).closest('li')!;
    const image=row.querySelector('img')!;
    expect(image).toHaveAttribute('src',url);
    expect(image).toHaveAttribute('loading',source==='recipes' ? 'eager' : 'lazy');
    expect(row.querySelector('a')).toHaveAttribute('href',`/kitchen/recipes/${id}?source=${source}`);
    fireEvent.error(image);
    expect(row).toHaveTextContent('Photo indisponible');
    expect(row.querySelector('a')).toHaveAttribute('href',`/kitchen/recipes/${id}?source=${source}`);
  }
  expect(screen.getByText(/45 min/)).toBeVisible();
});
test('suggestions open on demand and their browse action returns focus to the search',async()=>{
  show();
  await screen.findByRole('heading',{ name:'Pain maison' });
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{ name:'Idées avec mon stock' }));
  expect(screen.getByRole('dialog')).toBeVisible();
  fireEvent.click(screen.getByRole('button',{ name:'Parcourir les recettes' }));
  await waitFor(()=>expect(screen.getByRole('searchbox')).toHaveFocus());
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});
test('an empty search offers an effective reset rather than returning to the same filtered list',async()=>{
  show('/kitchen/recipes?search=introuvable&filter=personal');
  fireEvent.click(await screen.findByRole('button',{ name:'Retirer les filtres et la recherche' }));
  expect(screen.getByRole('searchbox')).toHaveValue('');
  expect(await screen.findByRole('heading',{ name:'Riz simple' })).toBeVisible();
  expect(screen.getByTestId('url')).toHaveTextContent(/^$/);
});

test('cuisine filtering keeps its URL state, combines with search and can be reset',async()=>{
 show('/kitchen/recipes?cuisine=japonaise');
 expect(await screen.findByRole('heading',{name:'Soupe personnelle'})).toBeVisible();
 expect(screen.queryByRole('heading',{name:'Pain maison'})).not.toBeInTheDocument();
 expect(screen.getByRole('heading',{name:'Riz simple'})).toBeVisible();
 fireEvent.change(screen.getByRole('combobox',{name:'Type de cuisine'}),{target:{value:'francaise'}});
 expect(await screen.findByRole('heading',{name:'Pain maison'})).toBeVisible();
 await waitFor(()=>expect(screen.queryByRole('heading',{name:'Riz simple'})).not.toBeInTheDocument());
 expect(screen.getByTestId('url')).toHaveTextContent('cuisine=francaise');
});

// Recipe fix 2026-12-06: « À cuisiner bientôt » was missing on the catalogue cards; a catalogue recipe
// already saved showed twice, once saved and once from the catalogue.
test('a catalogue card offers « À cuisiner bientôt » on its own reference, next to saving it',async()=>{
  show();
  const card=(await screen.findByRole('heading',{ name:'Riz simple' })).closest('li')!;
  expect(within(card).getByRole('button',{ name:'À cuisiner bientôt : Riz simple (recipes_catalog:catalog)' })).toBeVisible();
  expect(within(card).getByRole('button',{ name:'Enregistrer dans mes recettes' })).toBeVisible();
  expect(within(card).getByText('Catalogue')).toBeVisible();
});
test('a catalogue recipe already saved shows once, as a saved recipe',async()=>{
  mockRows={ ...ownRows(),userRecipes:[...ownRows().userRecipes,{ id:'saved-wrapper',user_id:A,is_from_catalog:true,catalog_recipe:catalog,custom_title:null,custom_photo_url:null,custom_ingredients_json:null,personal_tags:[],personal_rating:null,custom_modifications:null,created_at:at(4),updated_at:at(4) }] };
  show();
  await screen.findByRole('heading',{ name:'Pain maison' });
  const cards=screen.getAllByRole('heading',{ name:'Riz simple' }).map(heading=>heading.closest('li')!);
  expect(cards).toHaveLength(1);
  expect(cards[0].querySelector('a')).toHaveAttribute('href','/kitchen/recipes/saved-wrapper?source=user_recipes');
  expect(within(cards[0]).queryByRole('button',{ name:'Enregistrer dans mes recettes' })).not.toBeInTheDocument();
  // An envie put on the catalogue card before saving still counts for the saved one.
  expect(within(cards[0]).getByRole('button',{ name:'À cuisiner bientôt : Riz simple (user_recipes:saved-wrapper) = recipes_catalog:catalog' })).toBeVisible();
  expect(screen.getByRole('button',{ name:'À cuisiner bientôt : Soupe personnelle (user_recipes:wrapper)' })).toBeVisible();
});

// V11-03 E1: the server read.
test('a quick typing sends one search after the delay, then writes it in the URL',async()=>{
  jest.useFakeTimers();
  show();
  await screen.findByRole('heading',{ name:'Pain maison' });
  mockRead.mockClear();
  for (const value of ['p','pa','pai','pain']) { fireEvent.change(screen.getByRole('searchbox'),{ target:{ value } });act(()=>{ jest.advanceTimersByTime(100); }); }
  expect(mockRead).not.toHaveBeenCalled();
  expect(screen.getByTestId('url')).not.toHaveTextContent('search=');
  act(()=>{ jest.advanceTimersByTime(300); });
  await waitFor(()=>expect(mockRead).toHaveBeenCalledTimes(1));
  expect(queries()).toEqual([{ origin:'all',q:'pain' }]);
  expect(screen.getByTestId('url')).toHaveTextContent('search=pain');
  await waitFor(()=>expect(screen.queryByRole('heading',{ name:'Riz simple' })).not.toBeInTheDocument());
  expect(screen.getByRole('heading',{ name:'Pain maison' })).toBeVisible();
});
test('under three letters, no search is sent and the list stays whole, with a hint',async()=>{
  jest.useFakeTimers();
  show();
  await screen.findByRole('heading',{ name:'Pain maison' });
  fireEvent.change(screen.getByRole('searchbox'),{ target:{ value:'ri' } });
  act(()=>{ jest.advanceTimersByTime(400); });
  expect(screen.getByText('Tape au moins 3 lettres pour chercher.')).toBeVisible();
  expect(queries().every(query=>!query.q)).toBe(true);
  expect(screen.getByRole('heading',{ name:'Riz simple' })).toBeVisible();
});
test('favorites, the total, a public recipe and « Voir plus de recettes » come from the server pages',async()=>{
  mockRows={ ...ownRows(),recipes:[...ownRows().recipes,...Array.from({ length:30 },(_,index)=>({ id:`public-${index}`,user_id:B,name:`Publique ${index}`,image_url:null,prep_time:5,cook_time:5,rest_time:null,servings:2,tags:[],created_at:at(4),updated_at:at(4),recipe_ingredients:[] }))] };
  show();
  expect(await screen.findByText('33 recettes')).toBeVisible();
  expect(screen.getAllByRole('heading',{ level:2 })).toHaveLength(24);
  expect(within(screen.getByRole('heading',{ name:'Publique 0' }).closest('li')!).getByText('Recette publique')).toBeVisible();
  fireEvent.click(screen.getByRole('button',{ name:'Voir plus de recettes' }));
  await waitFor(()=>expect(screen.getAllByRole('heading',{ level:2 })).toHaveLength(33));
  expect(queries()[1]).toEqual({ origin:'all',cursor:expect.any(String) });
  expect(screen.queryByRole('button',{ name:'Voir plus de recettes' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{ name:'Favoris' }));
  await waitFor(()=>expect(queries()[queries().length - 1]).toEqual({ origin:'favorites' }));
  expect(screen.getByTestId('url')).toHaveTextContent('filter=favorites');
});
test('a stale cursor reloads the first page instead of showing an error',async()=>{
  mockRows={ ...ownRows(),recipes:Array.from({ length:30 },(_,index)=>({ id:`own-${index}`,user_id:A,name:`Plat ${index}`,image_url:null,prep_time:5,cook_time:5,rest_time:null,servings:2,tags:[],created_at:at(4),updated_at:at(4),recipe_ingredients:[] })) };
  show();
  await screen.findByText('32 recettes');
  mockRead.mockImplementationOnce(async()=>{ throw new ApiError('La liste a changé.',{ status:409,code:'LIBRARY_CURSOR_STALE' }); });
  fireEvent.click(screen.getByRole('button',{ name:'Voir plus de recettes' }));
  await waitFor(()=>expect(queries().filter(query=>!query.cursor)).toHaveLength(2));
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.getAllByRole('heading',{ level:2 })).toHaveLength(24);
});
test('a change made elsewhere reloads the library',async()=>{
  show();
  await screen.findByRole('heading',{ name:'Pain maison' });
  mockRows={ ...mockRows,recipes:[...mockRows.recipes,{ id:'new',user_id:A,name:'Gratin neuf',image_url:null,prep_time:5,cook_time:5,rest_time:null,servings:2,tags:[],created_at:at(9),updated_at:at(9),recipe_ingredients:[] }] };
  act(()=>{ dispatchAgentDbChanged(['recipes']); });
  expect(await screen.findByRole('heading',{ name:'Gratin neuf' })).toBeVisible();
});
test('a failed read says so and can be retried',async()=>{
  mockRead.mockImplementationOnce(async()=>{ throw new ApiError('Tes recettes ne peuvent pas être lues.',{ status:503,code:'LIBRARY_UNAVAILABLE' }); });
  show();
  expect(await screen.findByRole('alert')).toHaveTextContent('Tes recettes ne peuvent pas être lues.');
  // An unreadable library is not an empty one.
  expect(screen.queryByText(/^0 recettes?$/)).not.toBeInTheDocument();
  expect(screen.queryByText('Aucune recette pour cette recherche.')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{ name:'Réessayer' }));
  expect(await screen.findByRole('heading',{ name:'Pain maison' })).toBeVisible();
  expect(screen.getByText(/^\d+ recettes$/)).toBeVisible();
});
test('the former library comes back when the server read is switched off',async()=>{
  mockRead.mockImplementation(async()=>{ throw new ApiError('La bibliothèque passe par l’ancien affichage.',{ status:503,code:'LIBRARY_DISABLED' }); });
  show();
  expect(await screen.findByText('Ancienne bibliothèque')).toBeVisible();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});
test('in rollback mode, the former screen keeps every key and never flips back to the server read',async()=>{
  jest.useFakeTimers();
  mockRead.mockImplementation(async()=>{ throw new ApiError('La bibliothèque passe par l’ancien affichage.',{ status:503,code:'LIBRARY_DISABLED' }); });
  show();
  for (const value of ['p','pa','pain']) {
    fireEvent.change(await screen.findByRole('textbox',{ name:'Recherche de l’ancienne bibliothèque' }),{ target:{ value } });
    act(()=>{ jest.advanceTimersByTime(400); });
  }
  expect(screen.getByRole('textbox',{ name:'Recherche de l’ancienne bibliothèque' })).toHaveValue('pain');
  expect(screen.getByTestId('url')).toHaveTextContent('search=pain');
  act(()=>{ dispatchAgentDbChanged(['recipes']);jest.advanceTimersByTime(400); });
  expect(mockLegacy.mounts).toBe(1);
  expect(mockRead).toHaveBeenCalledTimes(1);
});
test('a link or the back button refills the field, and the former search is never written back',async()=>{
  jest.useFakeTimers();
  show();
  await screen.findByRole('heading',{ name:'Pain maison' });
  fireEvent.change(screen.getByRole('searchbox'),{ target:{ value:'pain' } });
  act(()=>{ jest.advanceTimersByTime(400); });
  expect(screen.getByTestId('url')).toHaveTextContent('search=pain');
  const before=mockRead.mock.calls.length;
  fireEvent.click(screen.getByRole('button',{ name:'Lien vers riz' }));
  // At once, without waiting for the typing pause.
  expect(screen.getByRole('searchbox')).toHaveValue('riz');
  expect(screen.getByTestId('url')).toHaveTextContent('search=riz');
  act(()=>{ jest.advanceTimersByTime(400); });
  expect(screen.getByTestId('url')).toHaveTextContent('search=riz');
  await waitFor(()=>expect(queries()[queries().length-1]).toEqual({ origin:'all',q:'riz' }));
  expect(queries().slice(before)).not.toContainEqual({ origin:'all',q:'pain' });
  fireEvent.click(screen.getByRole('button',{ name:'Retour' }));
  expect(screen.getByRole('searchbox')).toHaveValue('pain');
  expect(screen.getByTestId('url')).toHaveTextContent('search=pain');
  act(()=>{ jest.advanceTimersByTime(400); });
  expect(screen.getByTestId('url')).toHaveTextContent('search=pain');
  // Typing again, before the pause, the search the link replaced is written too.
  fireEvent.click(screen.getByRole('button',{ name:'Lien vers riz' }));
  fireEvent.change(screen.getByRole('searchbox'),{ target:{ value:'pain' } });
  act(()=>{ jest.advanceTimersByTime(400); });
  expect(screen.getByTestId('url')).toHaveTextContent('search=pain');
});
