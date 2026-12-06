import { fireEvent,render,screen,within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient,QueryClientProvider } from '@tanstack/react-query';
import PersonalizedRecipeSuggestions from '../PersonalizedRecipeSuggestions';
import AssistantRecipeProposals from '@/components/assistant/AssistantRecipeProposals';
import type { RecommendationResultView,RecommendedRecipeView } from '@/services/recommendationsApi';
let mockResult:RecommendationResultView;
let mockProfileVersion=1;
const mockPostFeedback=jest.fn();
jest.mock('@/services/recommendationsApi',()=>({ ...jest.requireActual('@/services/recommendationsApi'),postRecipeFeedback:(...args:unknown[])=>mockPostFeedback(...args) }));
const owner='00000000-0000-4000-8000-000000000001';
jest.mock('@/hooks/useRoutineMealIdeas',()=>({ useRoutineMealIdeas:()=>({ owner,data:mockResult,isLoading:false,isError:false,refetch:jest.fn() }) }));
// The full cards carry « À cuisiner bientôt » (recipe fix 2026-12-06): a session and an empty selection.
jest.mock('@/hooks/useAuthenticatedUser',()=>({ useAuthenticatedUser:()=>({ id:owner }) }));
jest.mock('@/hooks/useRecipeLifecycle',()=>({ ...jest.requireActual('@/hooks/useRecipeLifecycle'),useRecipeLifecycleData:()=>({ data:{ recipes:[] },isLoading:false,isError:false,stateFor:()=>undefined,save:jest.fn(),refetch:jest.fn() }) }));
jest.mock('@/hooks/useNutritionProfile',()=>({ useNutritionProfile:()=>({ data:{ profile:{ version:mockProfileVersion } },isLoading:false,error:null }) }));
jest.mock('@/lib/api',()=>({ apiPost:jest.fn(),apiGet:jest.fn(),apiPatch:jest.fn(),ApiError:class extends Error {} }));
jest.mock('@/integrations/supabase/client',()=>({ supabase:{ auth:{ getSession:jest.fn() } } }));
function candidate(id:string):RecommendedRecipeView { return { id,name:`Recette ${id}`,image_url:`/${id}.jpg`,servings:2,score_total:70,reasons:['Durée enregistrée 15 min.'],reference:{ id,source:'recipes' },duration_minutes:15,profile_version:1,stock_version:'fixture',calculated_at:'2026-10-09T12:00:00Z',
  constraints:{ status:'compatible',findings:[],registry_version:'fixture',limitations:[] },
  availability:{ status:'available',missing:[],allocations:[],uncertainties:[],excluded_lots:[] },
  nutrition:{ status:'unavailable',coverage:0,known_ingredients:0,total_ingredients:1,per_serving:{ energyKcal:null,proteinG:null,fiberG:null },sources:[],limitations:['Données absentes, aucune estimation inventée.'] },
  reason_codes:[{ code:'TIME_FITS',text:'Durée enregistrée 15 min.' }],unavailable_criteria:['nutrition','variety'] }; }
beforeEach(()=>{ jest.restoreAllMocks();localStorage.clear();mockProfileVersion=1;mockResult={ cookable_now:[candidate('a'),candidate('b'),candidate('c'),candidate('d')],almost_cookable:[],recent_suggestions:[],verify_suggestions:[],excluded_suggestions:[],total_user_recipes:4,pipeline_version:3,profile_version:1,calculated_at:'2026-10-09T12:00:00Z',has_constraints:false }; });
function wrap(element:React.ReactNode) { return <QueryClientProvider client={new QueryClient()}><MemoryRouter>{element}</MemoryRouter></QueryClientProvider>; }
test('at most three ideas show calculated reasons, unavailable nutrition and an editable profile link',()=>{
  render(wrap(<PersonalizedRecipeSuggestions/>));
  expect(screen.getAllByRole('heading',{ level:3 })).toHaveLength(3);
  fireEvent.click(screen.getAllByText('Pourquoi cette recette ?')[0]);
  expect(screen.getAllByText('Durée enregistrée 15 min.')).toHaveLength(3);
  expect(screen.getAllByText(/Estimation nutritionnelle : indisponible/)).toHaveLength(3);
  expect(screen.getByRole('link',{ name:'Modifier mon profil alimentaire' })).toHaveAttribute('href','/settings?section=cooking');
});
test('assistant history preserves the same evidence and distinct verification/exclusion groups',()=>{
  const verify={ ...candidate('unknown'),constraints:{ ...candidate('unknown').constraints,status:'verify',findings:[{ code:'INGREDIENT_UNRESOLVED',ingredient:'Sauce',message:'Composition à vérifier.' }] } };
  render(wrap(<AssistantRecipeProposals metadata={{ recipe_proposals:{ ...mockResult,cookable_now:[candidate('a')],verify_suggestions:[verify],excluded_suggestions:[{ ...candidate('excluded'),constraints:{ ...verify.constraints,status:'incompatible' } }] } }}/>));
  expect(screen.getByText('À vérifier')).toBeInTheDocument();expect(screen.getByText('Écartées : raisons')).toBeInTheDocument();
  expect(screen.getAllByText(/Estimation nutritionnelle : indisponible/)).toHaveLength(3);
  expect(screen.getByRole('link',{ name:'Vérifier mon profil' })).toBeVisible();
  expect(screen.getByRole('link',{ name:'Ouvrir la recette Recette excluded',hidden:true })).not.toBeVisible();
});
test('assistant card separates purchases from uncertain amounts, with the right recipe source and servings',()=>{
  const recipe=candidate('brocoli');
  recipe.name='Brocolis rôtis chipotle, citron vert et tahini';
  recipe.meal_type='accompagnement';
  recipe.reference={ id:recipe.id,source:'user_recipes' };
  recipe.availability={ ...recipe.availability,status:'missing',missing:[
    { ingredient_index:0,ingredient_name:'Tahini',quantity:30,unit:'g',reason:'NOT_IN_STOCK',is_essential:true },
    { ingredient_index:1,ingredient_name:'Brocoli',quantity:null,unit:'g',reason:'QUANTITY_UNKNOWN',is_essential:true },
  ] };
  render(wrap(<AssistantRecipeProposals metadata={{recipe_proposals:{almost_cookable:[recipe]}}}/>));
  const link=screen.getByRole('link',{name:`Ouvrir la recette ${recipe.name}`});
  expect(link).toHaveAttribute('href','/kitchen/recipes/brocoli?source=user_recipes&servings=2');
  expect(within(link).getByRole('heading',{name:recipe.name})).toBeVisible();
  expect(within(link).getByText('Accompagnement')).toBeVisible();
  expect(link).toHaveTextContent('À prévoir : Tahini');
  expect(link).toHaveTextContent('Quantité ou unité à vérifier : Brocoli');
});
test('an older profile or historical card without evidence cannot offer personalized quick actions or a stock guarantee',()=>{
  mockProfileVersion=2;
  render(wrap(<AssistantRecipeProposals metadata={{ recipe_proposals:{ ...mockResult,cookable_now:[candidate('a'),{ id:'legacy',name:'Ancienne recette',missing_count:0 }] } }}/>));
  expect(screen.getByText(/Le profil a changé/)).toBeInTheDocument();
  expect(screen.queryByText('Tout en stock')).not.toBeInTheDocument();
  expect(screen.queryByRole('group',{ name:/Actions pour/ })).not.toBeInTheDocument();
});
test('photos remain available for ideas, verification and exclusions with the source and chosen portions',()=>{
  mockResult={ ...mockResult,cookable_now:[candidate('a')],verify_suggestions:[{ ...candidate('b'),reference:{ id:'b',source:'user_recipes' } }],excluded_suggestions:[{ ...candidate('c'),reference:{ id:'c',source:'recipes_catalog' } }] };
  const { container }=render(wrap(<PersonalizedRecipeSuggestions/>));
  for (const [id,source] of [['a','recipes'],['b','user_recipes'],['c','recipes_catalog']]) {
    const image=container.querySelector(`img[src="/${id}.jpg"]`)!;
    expect(image).toBeInTheDocument();
    expect(image.closest('a')).toHaveAttribute('href',`/kitchen/recipes/${id}?source=${source}&servings=2`);
  }
});
test('before choosing, dismissal is temporary and durable feedback requires opening its dedicated entry',async()=>{
  const post=mockPostFeedback.mockResolvedValue({ id:'confirmed' });
  render(wrap(<PersonalizedRecipeSuggestions/>));
  for (const control of screen.getAllByRole('button',{ name:'À refaire',hidden:true })) expect(control).not.toBeVisible();
  fireEvent.click(screen.getAllByRole('button',{ name:'Pas ce soir' })[0]);
  await screen.findByText(/Ce choix concerne seulement ce repas/);
  expect(post).toHaveBeenCalledWith(owner,expect.objectContaining({ recipe:{ id:'a',source:'recipes' },feedback:'not_today' }));
  fireEvent.click(screen.getAllByText('Donner un retour sur cette recette')[0]);
  expect(screen.getAllByRole('button',{ name:'À refaire',hidden:true })[0]).toBeVisible();
});

test('featured layout keeps dietary warnings visible and alternatives accessible without changing recipe identities',()=>{
  const first=candidate('a');
  first.constraints={ ...first.constraints,findings:[{ code:'INGREDIENT_UNRESOLVED',ingredient:'Sauce',message:'Composition à vérifier.' }] };
  mockResult={ ...mockResult,cookable_now:[first,candidate('b')] };
  // The recipe of the day changes with the day: on this one, it is « a ».
  const { container }=render(wrap(<PersonalizedRecipeSuggestions featured now={new Date('2026-12-06T11:00:00Z')}/>));
  expect(screen.getByText('Sauce : Composition à vérifier.')).toBeVisible();
  expect(within(container.querySelector('.culinary-featured-list') as HTMLElement).getByRole('link',{name:'Voir la recette'})).toHaveAttribute('href','/kitchen/recipes/a?source=recipes&servings=2');
  expect(screen.queryByRole('heading',{name:'Recette b'})).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:'Autres idées'}));
  expect(screen.getByRole('dialog',{name:'D’autres idées pour ton repas'})).toBeVisible();
  expect(screen.getByRole('heading',{name:'Recette b'})).toBeVisible();
  expect(screen.getByRole('link',{name:'Voir Recette b'})).toHaveAttribute('href','/kitchen/recipes/b?source=recipes&servings=2');
});

test('feedback from the compact presentation is confirmed inside its open dialog',async()=>{
  mockPostFeedback.mockResolvedValue({id:'confirmed'});
  render(wrap(<PersonalizedRecipeSuggestions featured/>));
  fireEvent.click(screen.getByRole('button',{name:'Autres idées'}));
  const dialog=screen.getByRole('dialog');
  fireEvent.click(within(dialog).getAllByRole('button',{name:'Pas ce soir'})[0]);
  expect(await within(dialog).findByText(/Ce choix concerne seulement ce repas/)).toBeVisible();
});

// iPhone 2026-11-08: « Aucune idée vérifiée » left the home page with nothing to cook.
test('nothing complete in stock: the closest recipes show, with what is missing', () => {
  const close = (id: string, missing: string[]) => ({ ...candidate(id), missing_count: missing.length, missing_ingredients: missing,
    availability: { ...candidate(id).availability, status: 'missing' as const } });
  mockResult = { ...mockResult, cookable_now: [], almost_cookable: [],
    recent_suggestions: [close('biryani', ['Agneau', 'Yaourt', 'Coriandre', 'Cardamome', 'Safran']), close('curry', ['Lait de coco', 'Pâte de curry', 'Citronnelle', 'Basilic'])] };
  render(wrap(<PersonalizedRecipeSuggestions featured />));
  expect(screen.getByText('Rien de complet dans ton stock pour ce repas : voici les recettes les plus proches.')).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 3, name: 'Recette biryani' })).toBeInTheDocument();
  expect(screen.getByText('Il te manque : Agneau, Yaourt, Coriandre et 2 autres.')).toBeInTheDocument();
  expect(screen.queryByText(/Aucune idée vérifiée/)).not.toBeInTheDocument();
});
test('nothing at all: the empty state stays, without a closest list', () => {
  mockResult = { ...mockResult, cookable_now: [], almost_cookable: [], recent_suggestions: [] };
  render(wrap(<PersonalizedRecipeSuggestions featured />));
  expect(screen.getByText(/Aucune idée pour ce repas/)).toBeInTheDocument();
});

test('a featured idea says what is missing, and at most one doubt', () => {
  const almost = { ...candidate('rasam'), name: 'Rasam', missing_count: 2, missing_ingredients: ['Tamarin', 'Coriandre'],
    availability: { ...candidate('rasam').availability, status: 'missing' as const,
      uncertainties: ['À vérifier dans ton stock (dates ou quantités) : Ail, Tomates.', 'Une autre remarque.'] } };
  mockResult = { ...mockResult, cookable_now: [], almost_cookable: [almost] };
  render(wrap(<PersonalizedRecipeSuggestions featured />));
  expect(screen.getByText('Il te manque : Tamarin et Coriandre.')).toBeInTheDocument();
  expect(screen.getByText('À vérifier dans ton stock (dates ou quantités) : Ail, Tomates.')).toBeInTheDocument();
  expect(screen.queryByText('Une autre remarque.')).not.toBeInTheDocument();
  expect(screen.queryByText('Des ingrédients restent à acheter ou à vérifier.')).not.toBeInTheDocument();
});

// Home fix 2026-12-06 (iPhone): the home always offered Rasam. The featured recipe changes each day among
// the recipes ready to cook, stays the same all day, and gives way to the best score once a search or a
// craving is typed. « Autres idées » lists it first.
describe('the featured recipe of the day',()=>{
  const day=(iso:string)=>new Date(iso);
  const scored=(id:string,score:number)=>({ ...candidate(id),score_total:score });
  const featuredName=(container:HTMLElement)=>within(container.querySelector('.culinary-featured-list') as HTMLElement).getByRole('heading',{ level:3 }).textContent;
  const show=(now:Date,input?:Parameters<typeof PersonalizedRecipeSuggestions>[0]['input'])=>{
    const page=render(wrap(<PersonalizedRecipeSuggestions featured now={now} input={input}/>));
    const name=featuredName(page.container);page.unmount();return name;
  };
  test('another recipe ready to cook each day, the same all day long',()=>{
    mockResult={ ...mockResult,cookable_now:[scored('a',90),scored('b',70),scored('c',60)] };
    const days=['2026-12-06','2026-12-07','2026-12-08'].map(date=>show(day(`${date}T11:00:00Z`)));
    expect(new Set(days).size).toBe(3);
    expect(show(day('2026-12-06T22:30:00Z'))).toBe(days[0]);
  });
  test('two recipes ready to cook or more: an almost ready one is never the recipe of the day',()=>{
    mockResult={ ...mockResult,cookable_now:[scored('a',60),scored('b',50)],almost_cookable:[scored('c',95)] };
    const days=['2026-12-06','2026-12-07','2026-12-08','2026-12-09'].map(date=>show(day(`${date}T11:00:00Z`)));
    expect(days).not.toContain('Recette c');
    expect(new Set(days)).toEqual(new Set(['Recette a','Recette b']));
  });
  test('fewer than two ready: the day picks among the three best ideas',()=>{
    mockResult={ ...mockResult,cookable_now:[scored('a',60)],almost_cookable:[scored('b',50),scored('c',40)] };
    const days=['2026-12-06','2026-12-07','2026-12-08'].map(date=>show(day(`${date}T11:00:00Z`)));
    expect(new Set(days).size).toBe(3);
  });
  test('a search or a craving keeps the best score first, whatever the day',()=>{
    mockResult={ ...mockResult,cookable_now:[scored('b',70),scored('a',90),scored('c',60)] };
    for (const date of ['2026-12-06','2026-12-07','2026-12-08']) {
      expect(show(day(`${date}T11:00:00Z`),{ goal:'tonight',query:'curry' })).toBe('Recette a');
      expect(show(day(`${date}T11:00:00Z`),{ goal:'tonight',craving:'warm' })).toBe('Recette a');
    }
  });
  // Review 2026-12-06: a change of the ideas during the day (stock, scores, a refetch) keeps the recipe of
  // the day while it is still a candidate.
  test('the recipe of the day stays when the other ideas change during the day, and is replaced only once gone',()=>{
    const all=[scored('a',90),scored('b',70),scored('c',60)];
    for (const date of ['2026-12-06','2026-12-07','2026-12-08']) {
      for (const leaving of ['a','b','c']) {
        localStorage.clear();
        mockResult={ ...mockResult,cookable_now:all };
        const now=day(`${date}T11:00:00Z`);
        const page=render(wrap(<PersonalizedRecipeSuggestions featured now={now}/>));
        const featured=featuredName(page.container);
        mockResult={ ...mockResult,cookable_now:all.filter(recipe=>recipe.id!==leaving) };
        page.rerender(wrap(<PersonalizedRecipeSuggestions featured now={new Date(now.getTime()+3_600_000)}/>));
        const after=featuredName(page.container);
        if (featured===`Recette ${leaving}`) expect(after).not.toBe(featured);
        else expect(after).toBe(featured);
        page.unmount();
      }
    }
  });
  test('« Autres idées » shows the recipe of the day first, then the others by score',()=>{
    mockResult={ ...mockResult,cookable_now:[scored('a',90),scored('b',70),scored('c',60)] };
    for (const date of ['2026-12-06','2026-12-07','2026-12-08']) {
      const page=render(wrap(<PersonalizedRecipeSuggestions featured now={day(`${date}T11:00:00Z`)}/>));
      const featured=featuredName(page.container);
      fireEvent.click(screen.getByRole('button',{ name:'Autres idées' }));
      const names=within(screen.getByRole('dialog')).getAllByRole('heading',{ level:3 }).map(heading=>heading.textContent);
      expect(names[0]).toBe(featured);
      expect(names.slice(1)).toEqual(['Recette a','Recette b','Recette c'].filter(name=>name!==featured));
      page.unmount();
    }
  });
});

// The full list (under a planned meal, « Idées avec mon stock ») keeps the order by score, whatever the day.
test('without the featured layout, the ideas keep their order by score every day',()=>{
  mockResult={ ...mockResult,cookable_now:[{ ...candidate('b'),score_total:70 },{ ...candidate('a'),score_total:90 },{ ...candidate('c'),score_total:60 }] };
  for (const date of ['2026-12-06','2026-12-07']) {
    const page=render(wrap(<PersonalizedRecipeSuggestions now={new Date(`${date}T11:00:00Z`)}/>));
    expect(screen.getAllByRole('heading',{ level:3 }).map(heading=>heading.textContent)).toEqual(['Recette a','Recette b','Recette c']);
    page.unmount();
  }
});
