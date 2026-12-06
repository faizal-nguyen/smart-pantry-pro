// « À cuisiner bientôt » shows every queued recipe, catalogue ones included (recipe fix 2026-12-06).
jest.mock('../RecipeLibraryActions',()=>({__esModule:true,default:({ recipe,name }:{ recipe:{ id:string;source:string };name:string })=><button>{`À cuisiner bientôt : ${name} (${recipe.source}:${recipe.id})`}</button>}));
import { fireEvent,render,screen,within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import RecipeSoon from '../RecipeSoon';
const A='00000000-0000-4000-8000-000000000001';
jest.mock('@/hooks/useAuthenticatedUser',()=>({ useAuthenticatedUser:()=>({ id:A }) }));
jest.mock('@/hooks/useRecipeListReturn',()=>({ useRecipeListReturn:()=>jest.fn() }));
type Queued={ recipe:{ id:string;source:string };queued_at:string|null;last_cooked_at?:string|null };
let mockQueue:Queued[]=[];
const mockLifeRefetch=jest.fn();
jest.mock('@/hooks/useRecipeLifecycle',()=>({
  useRecipeLifecycle:()=>({ data:{ recipes:mockQueue },isLoading:false,isError:false,refetch:mockLifeRefetch }),
  useRecipeExposure:()=>({ current:null }),
}));
let mockOwn:Record<string,unknown>[]=[];
jest.mock('@/hooks/useRecipes',()=>({ useRecipes:()=>({ recipes:mockOwn,loading:false,error:null,fetchRecipes:jest.fn() }) }));
const mockCatalogCalls:string[][]=[];
const mockCatalogRefetch=jest.fn();
let mockCatalog:{ data?:Record<string,unknown>[];isLoading:boolean;isError:boolean }={ data:[],isLoading:false,isError:false };
jest.mock('@/hooks/useCatalogRecipes',()=>({ useCatalogRecipes:(ids:string[])=>{ mockCatalogCalls.push(ids);return { ...mockCatalog,refetch:mockCatalogRefetch }; } }));
const rice={ id:'cat-1',source:'recipes_catalog',canonicalId:'cat-1',name:'Riz simple',image_url:'/riz.jpg',prep_time:5,cook_time:15,rest_time:null,user_id:null };
const bread={ id:'own-1',source:'recipes',canonicalId:'own-1',name:'Pain maison',image_url:null,prep_time:10,cook_time:20,rest_time:null,user_id:A };
beforeEach(()=>{ mockQueue=[];mockOwn=[];mockCatalog={ data:[],isLoading:false,isError:false };mockCatalogCalls.length=0;jest.clearAllMocks(); });
const show=()=>render(<MemoryRouter><RecipeSoon/></MemoryRouter>);

test('an empty selection explains how to fill it and leads to ideas and the library',()=>{
  show();
  expect(screen.getByText('Tes envies, sans date. Ouvre une recette pour la cuisiner, ajouter ce qui manque aux courses ou lui choisir une date.')).toBeVisible();
  expect(screen.getByText('Touche « À cuisiner bientôt » sur une recette : elle s’affiche ici.')).toBeVisible();
  expect(screen.getByRole('link',{ name:'Voir mes idées' })).toHaveAttribute('href','/kitchen/recipes?tab=for-you');
  expect(screen.getByRole('link',{ name:'Parcourir la bibliothèque' })).toHaveAttribute('href','/kitchen/recipes?tab=library');
  expect(mockCatalogCalls[mockCatalogCalls.length-1]).toEqual([]);
});
test('a queued catalogue recipe shows with its title, photo and own link, and only it is read from the catalogue',()=>{
  mockQueue=[{ recipe:{ id:'own-1',source:'recipes' },queued_at:'2026-12-05T10:00:00Z' },{ recipe:{ id:'cat-1',source:'recipes_catalog' },queued_at:'2026-12-06T10:00:00Z' }];
  mockOwn=[bread];mockCatalog={ data:[rice],isLoading:false,isError:false };
  show();
  expect(mockCatalogCalls[mockCatalogCalls.length-1]).toEqual(['cat-1']);
  expect(screen.getByRole('heading',{ name:'À cuisiner bientôt · 2' })).toBeVisible();
  const cards=screen.getAllByRole('listitem');
  expect(cards.map(card=>within(card).getByRole('heading',{ level:3 }).textContent)).toEqual(['Riz simple','Pain maison']);
  expect(within(cards[0]).getByRole('link',{ name:/Riz simple/ })).toHaveAttribute('href','/kitchen/recipes/cat-1?source=recipes_catalog');
  expect(cards[0].querySelector('img')).toHaveAttribute('src','/riz.jpg');
  expect(within(cards[0]).getByRole('button',{ name:'À cuisiner bientôt : Riz simple (recipes_catalog:cat-1)' })).toBeVisible();
  expect(screen.queryByText('Ouvrir la recette sélectionnée')).not.toBeInTheDocument();
});
test('the selection waits for the catalogue before showing its cards',()=>{
  mockQueue=[{ recipe:{ id:'cat-1',source:'recipes_catalog' },queued_at:'2026-12-06T10:00:00Z' }];
  mockCatalog={ data:undefined,isLoading:true,isError:false };
  show();
  expect(screen.getByRole('status')).toHaveTextContent('Lecture de tes envies…');
});
test('an unreadable catalogue keeps a link to each recipe and offers to retry',()=>{
  mockQueue=[{ recipe:{ id:'cat-1',source:'recipes_catalog' },queued_at:'2026-12-06T10:00:00Z' }];
  mockCatalog={ data:undefined,isLoading:false,isError:true };
  show();
  const alert=screen.getByRole('alert');
  expect(alert).toHaveTextContent('Les recettes du catalogue ne peuvent pas être relues.');
  fireEvent.click(within(alert).getByRole('button',{ name:'Réessayer' }));
  expect(mockCatalogRefetch).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('link',{ name:'Ouvrir la recette sélectionnée' })).toHaveAttribute('href','/kitchen/recipes/cat-1?source=recipes_catalog');
});
test('a recipe gone from the catalogue still offers its link and its queue action',()=>{
  mockQueue=[{ recipe:{ id:'gone',source:'recipes_catalog' },queued_at:'2026-12-06T10:00:00Z' }];
  show();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.getByRole('link',{ name:'Ouvrir la recette sélectionnée' })).toHaveAttribute('href','/kitchen/recipes/gone?source=recipes_catalog');
  expect(screen.getByRole('button',{ name:'À cuisiner bientôt : Cette recette (recipes_catalog:gone)' })).toBeVisible();
});
test('a recipe cooked and no longer queued leaves the selection',()=>{
  mockQueue=[{ recipe:{ id:'own-1',source:'recipes' },queued_at:null,last_cooked_at:'2026-12-05T10:00:00Z' }];
  mockOwn=[bread];
  show();
  expect(screen.queryByRole('heading',{ name:'Pain maison' })).not.toBeInTheDocument();
  expect(screen.getByText('Touche « À cuisiner bientôt » sur une recette : elle s’affiche ici.')).toBeVisible();
});
