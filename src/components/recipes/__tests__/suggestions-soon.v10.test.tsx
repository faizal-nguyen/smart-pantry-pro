// « À cuisiner bientôt » on the full suggestion cards (recipe fix 2026-12-06).
jest.mock('../RecipeLibraryActions',()=>({__esModule:true,default:({ recipe,name }:{ recipe:{ id:string;source:string };name:string })=><button>{`À cuisiner bientôt : ${name} (${recipe.source}:${recipe.id})`}</button>}));
import { useEffect,type ReactNode } from 'react';
import { fireEvent,render,screen,within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient,QueryClientProvider } from '@tanstack/react-query';
import PersonalizedRecipeSuggestions from '../PersonalizedRecipeSuggestions';
import { RecipeLifecycleContext } from '@/contexts/RecipeLifecycleContext';
import type { RecommendationResultView,RecommendedRecipeView } from '@/services/recommendationsApi';
const owner='00000000-0000-4000-8000-000000000001';
let mockResult:RecommendationResultView;
let mockLifecycleReads=0;
jest.mock('@/hooks/useRoutineMealIdeas',()=>({ useRoutineMealIdeas:()=>({ owner,data:mockResult,isLoading:false,isError:false,refetch:jest.fn() }) }));
jest.mock('@/hooks/useRecipeLifecycle',()=>({
  // One mount, one read of the selection: counted per provider, not per render.
  useRecipeLifecycleData:()=>{ useEffect(()=>{ mockLifecycleReads++; },[]);return { data:{ recipes:[] },isLoading:false,isError:false }; },
  useRecipeExposure:()=>({ current:null }),
}));
jest.mock('@/hooks/useNutritionProfile',()=>({ useNutritionProfile:()=>({ data:{ profile:{ version:1 } },isLoading:false,error:null }) }));
jest.mock('@/lib/api',()=>({ apiPost:jest.fn(),apiGet:jest.fn(),apiPatch:jest.fn(),ApiError:class extends Error {} }));
jest.mock('@/integrations/supabase/client',()=>({ supabase:{ auth:{ getSession:jest.fn() } } }));
function candidate(id:string,source:'recipes'|'recipes_catalog'='recipes'):RecommendedRecipeView { return { id,name:`Recette ${id}`,image_url:`/${id}.jpg`,servings:2,score_total:70,reasons:[],reference:{ id,source },duration_minutes:15,profile_version:1,stock_version:'fixture',calculated_at:'2026-12-06T12:00:00Z',
  constraints:{ status:'compatible',findings:[],registry_version:'fixture',limitations:[] },
  availability:{ status:'available',missing:[],allocations:[],uncertainties:[],excluded_lots:[] },
  nutrition:{ status:'unavailable',coverage:0,known_ingredients:0,total_ingredients:1,per_serving:{ energyKcal:null,proteinG:null,fiberG:null },sources:[],limitations:[] },
  reason_codes:[{ code:'TIME_FITS',text:'Durée enregistrée 15 min.' }],unavailable_criteria:[] }; }
const result=(patch:Partial<RecommendationResultView>={}):RecommendationResultView=>({ cookable_now:[candidate('a'),candidate('cat','recipes_catalog'),candidate('c')],almost_cookable:[],recent_suggestions:[],verify_suggestions:[],excluded_suggestions:[],total_user_recipes:3,pipeline_version:3,profile_version:1,calculated_at:'2026-12-06T12:00:00Z',has_constraints:false,...patch });
beforeEach(()=>{ mockLifecycleReads=0;mockResult=result();localStorage.clear(); });
const lifecycle={ data:{ recipes:[] },isLoading:false,isError:false } as never;
function wrap(element:ReactNode,provided=false) {
  const content=<QueryClientProvider client={new QueryClient()}><MemoryRouter>{element}</MemoryRouter></QueryClientProvider>;
  return provided ? <RecipeLifecycleContext.Provider value={lifecycle}>{content}</RecipeLifecycleContext.Provider> : content;
}
const soonButtons=(scope:HTMLElement=document.body)=>within(scope).queryAllByRole('button',{ name:/^À cuisiner bientôt :/ }).map(button=>button.textContent);

test('each idea of « Pour toi » can go to « À cuisiner bientôt » on its own reference, catalogue included',()=>{
  render(wrap(<PersonalizedRecipeSuggestions/>,true));
  expect(soonButtons()).toEqual(['À cuisiner bientôt : Recette a (recipes:a)','À cuisiner bientôt : Recette cat (recipes_catalog:cat)','À cuisiner bientôt : Recette c (recipes:c)']);
  expect(mockLifecycleReads).toBe(0);
});
test('outside the recipes pages, the list reads the selection once for all its cards',()=>{
  render(wrap(<PersonalizedRecipeSuggestions/>));
  expect(soonButtons()).toHaveLength(3);
  expect(mockLifecycleReads).toBe(1);
});
test('recipes to verify can be queued; excluded ones cannot',()=>{
  mockResult=result({ verify_suggestions:[{ ...candidate('check'),constraints:{ status:'verify',findings:[],registry_version:'fixture',limitations:[] } }],excluded_suggestions:[{ ...candidate('no'),constraints:{ status:'incompatible',findings:[],registry_version:'fixture',limitations:[] } }] });
  render(wrap(<PersonalizedRecipeSuggestions/>,true));
  expect(soonButtons()).toContain('À cuisiner bientôt : Recette check (recipes:check)');
  expect(soonButtons()).not.toContain('À cuisiner bientôt : Recette no (recipes:no)');
});
test('on the home page, the compact featured card stays short and nothing is read until « Autres idées » opens',()=>{
  render(wrap(<PersonalizedRecipeSuggestions featured/>));
  expect(soonButtons()).toEqual([]);
  expect(mockLifecycleReads).toBe(0);
  fireEvent.click(screen.getByRole('button',{ name:'Autres idées' }));
  const dialog=screen.getByRole('dialog');
  expect(soonButtons(dialog)).toHaveLength(3);
  expect(soonButtons(dialog)).toContain('À cuisiner bientôt : Recette cat (recipes_catalog:cat)');
  expect(mockLifecycleReads).toBe(1);
});
test('on the home page, the closest recipes stay without the button and without reading the selection',()=>{
  mockResult=result({ cookable_now:[],recent_suggestions:[candidate('near')] });
  render(wrap(<PersonalizedRecipeSuggestions featured/>));
  expect(screen.getByRole('heading',{ name:'Recette near' })).toBeVisible();
  expect(soonButtons()).toEqual([]);
  expect(mockLifecycleReads).toBe(0);
});
