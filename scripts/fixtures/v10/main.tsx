import { carnetScene } from './carnet';
/* eslint-disable react-refresh/only-export-components -- Isolated visual QA entrypoint, HMR disabled. */
import React, { useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MotionGlobalConfig } from 'framer-motion';
import { MemoryRouter, Routes, Route, Link, useLocation } from 'react-router-dom';
import { legacyRedirectRoutes } from '@/components/navigation/legacyRedirectRoutes';
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { AuthSessionProvider } from '@/contexts/AuthSessionContext';
import { ResponsiveProvider } from '@/contexts/ResponsiveContext';
import { ThemeProvider } from '@/components/ThemeProvider';
import { AuthenticatedLayout } from '@/components/layout/AuthenticatedLayout';
import RecipeDetail from '@/pages/RecipeDetail';
import SmartShoppingList from '@/pages/SmartShoppingList';
import AddRecipeDialog from '@/components/recipes/AddRecipeDialog';
import Settings from '@/pages/Settings';
import Inventory from '@/pages/Inventory';
import InventoryReviewPage from '@/pages/pantry/InventoryReviewPage';
import KitchenDashboard from '@/pages/kitchen/KitchenDashboard';
import MenusPage from '@/pages/kitchen/MenusPage';
import CookingSessionPage from '@/pages/kitchen/CookingSessionPage';
import WeekShoppingPage from '@/pages/shopping/WeekShoppingPage';
import WeekProposalPage from '@/pages/kitchen/WeekProposalPage';
import ReceiptScanPage from '@/pages/shopping/ReceiptScanPage';
import Recipes from '@/pages/Recipes';
import OnboardingPage from '@/pages/OnboardingPage';
import Auth from '@/pages/Auth';
import { NewPasswordScreen } from '@/components/kitchen-ui/auth/NewPasswordScreen';
import { ONBOARDING_KEY } from '@/components/kitchen-ui/onboarding/firstLaunchStorage';
import { Toaster } from '@/components/ui/sonner';
import { RECIPE, CATALOG, WRAPPER, OWNER, data, failures, persistFixtureData } from './supabase';
import { reviewSceneStock } from './inventoryReview';
import '@/index.css';
import { useTheme } from '@/hooks/useTheme';
import { useRouteArrival } from '@/hooks/useRouteArrival';
import { dispatchAgentDbChanged } from '@/lib/agentEvents';
import { CulinaryDesignContext } from '@/contexts/CulinaryDesignContext';
import AssistantDashboard from '@/pages/assistant/AssistantDashboard';
import InsightsPage from '@/pages/InsightsPage';
import RecipeEdit from '@/pages/RecipeEdit';

if(carnetScene) document.title='Kitchen OS — Démo · données fictives';
// `still=1` (visual captures): framer-motion ends its animations at once; it ignores the reduced-motion preference.
if(new URLSearchParams(location.search).get('still')==='1') MotionGlobalConfig.skipAnimations=true;

// This harness starts after onboarding and uses a dedicated local origin.
localStorage.setItem('skipOnboarding','1');

// A fixture must never contact external services, including nutrition providers.
// The carnet scene hides the controls: its refusals stay reachable from a QA script.
(window as unknown as { v10Failures?: typeof failures }).v10Failures = failures;
const originalFetch = window.fetch.bind(window);
window.fetch = (input,options) => {
  const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url,location.origin);
  if (url.origin !== location.origin) return Promise.reject(new Error('Réseau externe désactivé dans le jeu de test.'));
  return originalFetch(input,options);
};
function ManualRecipe() {
  const [open,setOpen] = useState(true);
  return <><button onClick={() => setOpen(true)}>Nouvelle recette de test</button><AddRecipeDialog open={open} onOpenChange={setOpen}/></>;
}
function Fixture() {
  const route = useLocation();
  // Comme la racine de l'application : chaque nouvel écran s'ouvre en haut, son titre reçoit le focus.
  useRouteArrival();
  const queries=useQueryClient();
  const loadMemory=()=>{
    data.assistant_memory_items=[
      {id:'80000000-0000-4000-8000-000000000001',kind:'preference',content:'Je préfère les plats épicés.',status:'active',version:1,destination:'memory',payload:{type:'taste',subject:'spiciness',value:'spicy'},source:'user_explicit',sensitivity:'normal',approved_at:'2026-10-11T10:00:00Z'},
      {id:'80000000-0000-4000-8000-000000000002',kind:'constraint',content:'Je suis allergique aux cacahuètes.',status:'candidate',version:1,destination:'profile',payload:{type:'profile',field:'allergies',operation:'add',value:['cacahuètes'],subject:'allergies'},source:'user_explicit',sensitivity:'health_sensitive'},
      {id:'80000000-0000-4000-8000-000000000003',kind:'response_style',content:'Réponds avec des étapes courtes.',status:'candidate',version:0,destination:null,payload:null,source:'assistant_inferred',sensitivity:'normal'},
    ].map(row=>({...row,user_id:OWNER,created_at:'2026-10-11T10:00:00Z',updated_at:'2026-10-11T10:00:00Z',expires_at:null,evidence:{channel:'text'},policy_revision:4,profile_version:null}));
    persistFixtureData();location.reload();
  };
  const { theme, toggleTheme } = useTheme();
  const [failure,setFailure] = useState(false);
  const [evaluationOffline,setEvaluationOffline]=useState(false);
  const [design,setDesign]=useState<'personal'|'notebook'>('personal');
  const originalStock=useRef({ inventory:structuredClone(data.inventory),products:structuredClone(data.products) });
  const scenario=(mode:'normal'|'empty'|'hundred'|'urgent'|'review')=>{
    data.products=structuredClone(originalStock.current.products);data.inventory=structuredClone(originalStock.current.inventory);
    if (mode==='empty') data.inventory=[];
    if (mode==='urgent' && data.inventory[0]) data.inventory[0].expiry_date=new Date().toLocaleDateString('en-CA');
    if (mode==='hundred') {
      data.products=Array.from({ length:100 },(_,index)=>({ ...originalStock.current.products[0],id:crypto.randomUUID(),name:`Ingrédient fictif ${index+1} — intitulé long pour vérifier les retours à la ligne`,normalized_name:`fictif-${index+1}` }));
      data.inventory=data.products.map(product=>({ ...originalStock.current.inventory[0],id:crypto.randomUUID(),user_id:OWNER,product_id:product.id,quantity:2,unit:'kg' }));
    }
    if (mode==='review') ({ products:data.products,inventory:data.inventory }=reviewSceneStock(originalStock.current.products[0],originalStock.current.inventory[0]));
    persistFixtureData();dispatchAgentDbChanged(['inventory','products']);
  };
  const controls = <details className="relative z-10 bg-muted px-3 py-2 text-xs" aria-label="Contrôles du test local"><summary className="flex min-h-11 cursor-pointer items-center">Test local — données fictives · contrôles</summary><div className="flex flex-wrap gap-3 py-2">
      <strong>Test local — données fictives</strong>
      <button onClick={loadMemory}>Charger les souvenirs fictifs</button>
      <button onClick={()=>{failures.memoryConflict=true;}}>Simuler un conflit mémoire</button>
      <button onClick={()=>{failures.memoryReplyLost=true;}}>Perdre la réponse mémoire</button>
      <button onClick={()=>{failures.memoryOffline=true;void queries.invalidateQueries({queryKey:['assistant-memories']});}}>Refuser la lecture mémoire</button>
      <button onClick={()=>{failures.modelsOffline=!failures.modelsOffline;void queries.invalidateQueries({queryKey:['assistant-models']});}}>Basculer le refus du catalogue de modèles</button>
      <Link to="/assistant?conversation=90000000-0000-4000-8000-000000000001">Réponse fictive avec coût incomplet</Link>
      <span>Écran : {route.pathname}</span>
      <Link to="/kitchen">Accueil</Link><Link to={`/kitchen/recipes/${RECIPE}`}>Fiche recette</Link><Link to="/shopping/list">Courses</Link><Link to="/shopping/week">Courses de la semaine</Link><Link to="/shopping/ticket">Scanner le ticket</Link><Link to="/insights">Analyses</Link><Link to="/insights#pertes">Pertes</Link><Link to="/settings">Paramètres</Link><Link to="/fixture/manual">Saisie</Link>
      <Link to="/kitchen/recipes">Bibliothèque</Link><Link to={`/kitchen/recipes/${CATALOG}?source=recipes_catalog`}>Fiche catalogue</Link><Link to={`/kitchen/recipes/${WRAPPER}?source=user_recipes`}>Fiche personnelle</Link>
      <button onClick={toggleTheme}>{theme === 'dark' ? 'Thème clair' : 'Thème sombre'}</button>
      <button aria-pressed={design==='personal'} onClick={()=>setDesign('personal')}>Cuisine personnelle</button><button aria-pressed={design==='notebook'} onClick={()=>setDesign('notebook')}>Carnet de cuisine</button>
      <button onClick={()=>scenario('normal')}>Stock de référence</button><button onClick={()=>scenario('empty')}>Stock vide</button><button onClick={()=>scenario('hundred')}>Cent ingrédients</button><button onClick={()=>scenario('urgent')}>Date proche</button><button onClick={()=>scenario('review')}>Stock en plusieurs emplacements</button><Link to="/pantry/inventory/review">Inventaire</Link>
      <button onClick={() => { failures.nextCommand = true; setFailure(true); }}>{failure ? 'Prochain refus activé' : 'Simuler une coupure'}</button>
      <button onClick={() => { failures.nextReplyLost=true;setFailure(true); }}>Perdre la prochaine réponse après écriture</button>
      <button onClick={() => { failures.receiptUnreadable=true; }}>Refuser la prochaine lecture de ticket</button>
      <button onClick={() => { failures.receiptDuplicate=true; }}>Signaler le prochain ticket comme doublon possible</button>
      <button onClick={() => { failures.menuChanged=true; }}>Refuser la prochaine modification du menu ou des courses (menu changé)</button>
      <button onClick={()=>{ failures.evaluationOffline=!evaluationOffline;setEvaluationOffline(!evaluationOffline);if (!evaluationOffline) dispatchAgentDbChanged(['inventory']); }}>{evaluationOffline ? 'Rétablir la vérification' : 'Refuser la vérification'}</button>
    </div></details>;
  return <CulinaryDesignContext.Provider value={design}>
    {!carnetScene && controls}
    <Routes><Route path="/onboarding" element={<OnboardingPage/>}/><Route path="/auth" element={<Auth/>}/><Route path="/auth/nouveau-mot-de-passe" element={<NewPasswordScreen/>}/><Route element={<AuthenticatedLayout/>}>
      <Route path="/kitchen" element={<KitchenDashboard/>}/><Route path="/kitchen/meal-planning" element={<MenusPage/>}/><Route path="/kitchen/meal-planning/proposition" element={<WeekProposalPage/>}/><Route path="/kitchen/cooking/:sessionId" element={<CookingSessionPage/>}/><Route path="/kitchen/recipes" element={<Recipes/>}/>
      <Route path="/kitchen/recipes/:id/edit" element={<RecipeEdit/>}/>
      <Route path="/kitchen/recipes/:id" element={<RecipeDetail/>}/><Route path="/shopping/list" element={<SmartShoppingList/>}/><Route path="/shopping/week" element={<WeekShoppingPage/>}/><Route path="/shopping/ticket" element={<ReceiptScanPage/>}/><Route path="/insights" element={<InsightsPage/>}/>
      <Route path="/settings" element={<Settings/>}/><Route path="/fixture/manual" element={<ManualRecipe/>}/>
      <Route path="/assistant" element={<AssistantDashboard/>}/>
      <Route path="/pantry/inventory" element={<Inventory/>}/>
      <Route path="/pantry/inventory/review" element={<InventoryReviewPage/>}/>
      {/* V11-06 E4b (R8): the router's alias routes, from the same table as App. */}
      {legacyRedirectRoutes().map(alias => <Route key={alias.path} path={alias.path} element={alias.element}/>)}
      <Route path="*" element={<RecipeDetail/>}/>
    </Route></Routes>
    {carnetScene && controls}
    <Toaster/>
  </CulinaryDesignContext.Provider>;
}
// Le compte fictif n'a pas de profil : sans réglage, chaque écran l'enverrait au premier lancement. Celui-ci
// ne s'ouvre que sur demande (`&firstLaunch=1`), et repart alors du début.
{
  const key = `v10-routine:${OWNER}:${ONBOARDING_KEY}`;
  if (new URLSearchParams(location.search).has('firstLaunch')) localStorage.removeItem(key);
  else localStorage.setItem(key, JSON.stringify({ status: 'completed', step: 'first-stock', answers: { people: 2, tastes: [], devices: [] } }));
}
createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <ResponsiveProvider><AuthSessionProvider><ThemeProvider>
      <MemoryRouter initialEntries={[new URLSearchParams(location.search).get('route') ?? '/kitchen']}><Fixture/></MemoryRouter>
    </ThemeProvider></AuthSessionProvider></ResponsiveProvider>
  </QueryClientProvider>,
);
