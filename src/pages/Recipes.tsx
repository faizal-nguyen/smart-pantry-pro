/**
 * Page Recettes — bibliothèque, découverte et import.
 *
 * PRP-232 PR2 — split du composant monolithique 854L. Recipes.tsx ne porte
 * plus que :
 *  - le contrat d'URL state (`tab`, `filter`, etc. via `useSearchParams`) ;
 *  - la commande d’ajout depuis le catalogue (la bibliothèque lit ses pages elle-même, V11-03 E1) ;
 *  - les dialogues d’écriture et de vérification canonique ;
 *  - le layout Tabs.
 * Le contenu de chaque onglet vit dans `src/components/recipes/tabs/`.
 */
import { lazy, Suspense, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BookOpen, Compass, Plus, Bookmark, Sparkles } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';

import { useAddCatalogRecipe } from '@/hooks/useAddCatalogRecipe';
import { useSocialRecipeImports } from '@/hooks/useSocialRecipeImports';
import { useAuthenticatedUser } from '@/hooks/useAuthenticatedUser';
import { useUiV2 } from '@/hooks/useUiVersion';

// PRP-238 PR3 — Lazy-split des surfaces lourdes :
//   - RecipeImportTab (177L) : seulement quand l'user ouvre l'onglet Ajouter
//   - AddRecipeDialog (1043L) : seulement a la 1ere ouverture du dialog
//   - DiscoveryDraftEditor : vérification des imports, depuis les deux onglets
//   - RecipeOnboarding (494L) : flow first-time-user seulement
// RecipeLibraryTab reste eager — c'est le default tab.
import RoutineRecipeLibrary from '@/components/recipes/RoutineRecipeLibrary';
import RecipeInspiration from '@/components/recipes/RecipeInspiration';
import RecipeSoon from '@/components/recipes/RecipeSoon';
import RecipePendingChoice from '@/components/recipes/RecipePendingChoice';
import RecipeLifecycleProvider from '@/components/recipes/RecipeLifecycleProvider';
import KitchenPageHeader from '@/components/layout/KitchenPageHeader';
import RecipesMenusSwitch from '@/components/recipes/RecipesMenusSwitch';
const RecipeImportTab = lazy(() => import('@/components/recipes/tabs/RecipeImportTab'));
const RecipeDiscovery = lazy(() => import('@/components/recipes/discovery/RecipeDiscovery'));
const CanonicalDraftEditor = lazy(() => import('@/components/recipes/discovery/DiscoveryDraftEditor'));
const AddRecipeDialog = lazy(() => import('@/components/recipes/AddRecipeDialog'));
const RecipeOnboarding = lazy(() => import('@/components/onboarding/RecipeOnboarding'));
// Refonte 2026-12-09 (phase 2) : la nouvelle interface, chargée seulement quand elle est active.
const RecipesScreen = lazy(() => import('@/components/kitchen-ui/recipes/RecipesScreen'));

import type { PreparedCanonicalImport } from '@/components/recipes/discovery/DiscoveryDraftEditor';

// PRP-232 PR1 — URL state contract.
// PRP-237 PR4 §10 (2026-05-17) — reduced to 2 active tabs after audit
// showed `feed` and `inbox` were quasi-empty in practice. Legacy values
// (`feed`, `explore`, `inbox`) redirect to `library`, which now hosts
// the Tendances and Découvrir-catalogue sections inline.
const TAB_VALUES = ['for-you','soon','library', 'discover', 'import'] as const;
type RecipeTab = (typeof TAB_VALUES)[number];

const LEGACY_TAB_REDIRECTS: Record<string, RecipeTab> = {
  feed: 'library',
  explore: 'library',
  inbox: 'import',
};

const normalizeTab = (raw: string | null): RecipeTab => {
  if (!raw) return 'for-you';
  if (raw in LEGACY_TAB_REDIRECTS) return LEGACY_TAB_REDIRECTS[raw];
  return (TAB_VALUES as readonly string[]).includes(raw) ? (raw as RecipeTab) : 'library';
};

// Library links without a tab (search, filter, cuisine, ingredient, and the E2 filters) keep opening the library.
const LIBRARY_LINK_KEYS = ['search', 'filter', 'cuisine', 'ingredient', 'time', 'meal', 'difficulty', 'diet', 'protein', 'unknown'];
const tabFromParams = (params: URLSearchParams): RecipeTab =>
  normalizeTab(params.get('tab') ?? (LIBRARY_LINK_KEYS.some(key => params.get(key)) ? 'library' : null));

/** V11-03 E1: only « Pour toi » uses the profile constraints, the other tabs skip that computation. */
export default function Recipes() {
  const [searchParams] = useSearchParams();
  const isUiV2 = useUiV2();
  const tab = tabFromParams(searchParams);
  // La nouvelle page montre « À redécouvrir » dès l'ouverture : elle lit les contraintes du profil hors import et découverte.
  if (isUiV2) return <RecipeLifecycleProvider eligibility={tab !== 'import' && tab !== 'discover'}>
    <Suspense fallback={<p role="status" className="px-4 pt-6 text-sm">Chargement…</p>}><RecipesScreen /></Suspense>
  </RecipeLifecycleProvider>;
  return <RecipeLifecycleProvider eligibility={tab === 'for-you'}><RecipesContent/></RecipeLifecycleProvider>;
}
function RecipesContent() {
  const user = useAuthenticatedUser();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = useMemo(() => tabFromParams(searchParams), [searchParams]);
  const setActiveTab = (value: string) => {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev);
      next.set('tab', value);
      return next;
    }, { replace: true });
  };

  const [showOnboarding, setShowOnboarding] = useState(false);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [canonicalReview, setCanonicalReview] = useState<{ owner: string; prepared: PreparedCanonicalImport } | null>(null);

  // The library reads its own pages from the server: the page keeps only the add command.
  const addFromCatalog = useAddCatalogRecipe();
  const { pendingCount: inboxPendingCount } = useSocialRecipeImports();

  const handleAddToLibrary = (recipeId: string, recipeName: string) => {
    addFromCatalog.mutate({ catalogRecipeId: recipeId }, {
      onSuccess: () => toast('Recette ajoutée !', {
        description: `« ${recipeName} » est dans tes recettes.`,
      }),
      onError: error => toast.error('Erreur', { description: error.message }),
    });
  };

  return (
    <div className="culinary-page kitchen-page kitchen-recipes-page">
      <div className="kitchen-recipes-content">
        <RecipesMenusSwitch />
        <KitchenPageHeader title="Recettes" description={activeTab==='for-you'?'Des idées pour aujourd’hui et des recettes à redécouvrir.':activeTab==='soon'?'Garde tes envies à portée de main.':activeTab==='library' ? 'Les plats que tu aimes, et ceux qu’il te reste à découvrir.' : activeTab==='discover' ? 'De nouvelles inspirations, à choisir et à cuisiner.' : 'Garde une recette pour plus tard.'} actions={<Button className="min-h-11" onClick={()=>setShowAddDialog(true)}><Plus className="h-4 w-4" aria-hidden="true"/>Écrire une recette</Button>} />

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <RecipePendingChoice/>
          <div className="mb-4 flex flex-wrap gap-2" aria-label="Ajouter et découvrir des recettes">
            <Button variant="ghost" className="min-h-11" onClick={()=>setActiveTab('discover')}><Compass className="mr-2 h-4 w-4" aria-hidden="true"/>Découvrir des sources</Button>
            <Button variant="outline" className="min-h-11" onClick={()=>setActiveTab('import')}><Plus className="mr-2 h-4 w-4" aria-hidden="true"/>Importer{inboxPendingCount>0&&<Badge className="ml-2">{inboxPendingCount}</Badge>}</Button>
          </div>
          <TabsList className="kitchen-recipe-tabs" aria-label="Mes recettes">
            <TabsTrigger value="for-you" className="gap-1 min-h-11 text-sm"><Sparkles className="h-4 w-4" aria-hidden="true"/>Pour toi</TabsTrigger>
            <TabsTrigger value="soon" className="gap-1 min-h-11 text-sm"><Bookmark className="h-4 w-4" aria-hidden="true"/>À cuisiner bientôt</TabsTrigger>
            <TabsTrigger value="library" className="gap-2 min-h-11 text-sm">
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              Bibliothèque
            </TabsTrigger>

          </TabsList>

          <TabsContent value="for-you" className="space-y-6"><RecipeInspiration/></TabsContent>
          <TabsContent value="soon" className="space-y-6"><RecipeSoon/></TabsContent>
          <TabsContent value="library" className="space-y-6">
            <RoutineRecipeLibrary onAdd={handleAddToLibrary} isAdding={addFromCatalog.isPending} />
          </TabsContent>

          {activeTab==='discover'&&<section aria-label="Découvrir des sources" className="space-y-6">
            <Suspense fallback={<p role="status" className="text-sm py-6">Chargement de la découverte…</p>}>
              <RecipeDiscovery />
            </Suspense>
          </section>}

          {activeTab==='import'&&<section aria-label="Importer des recettes" className="space-y-6">
            {/* Radix Tabs ne mount TabsContent que quand activeTab match.
                Wrap dans Suspense pour gerer le chunk fetch au premier
                switch sur l'onglet. Fallback minimal pour eviter le flash. */}
            <Suspense
              fallback={
                <div className="flex items-center justify-center py-12">
                  <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                </div>
              }
            >
              <RecipeImportTab
                onOpenAddDialog={() => setShowAddDialog(true)}
                pendingCount={inboxPendingCount}
                onVerifyDraft={({ import: socialImport, draft }) => {
                  if (!draft || socialImport.user_id !== user.id || draft.user_id !== user.id || draft.import_id !== socialImport.id) {
                    toast.error('Brouillon indisponible', { description: 'Relis cet import depuis le compte qui l’a gardé.' });
                    return;
                  }
                  setCanonicalReview({ owner: user.id, prepared: { import: socialImport, draft } });
                }}
              />
            </Suspense>
          </section>}
        </Tabs>

        {/* Dialogs/modals lazy — fetch du chunk a la 1ere ouverture
            seulement. Suspense fallback=null parce que les dialogs
            apparaissent en overlay, le spinner inline serait visible
            sous l'overlay et n'apporterait rien. */}
        {canonicalReview?.owner === user.id && (
          <Suspense fallback={null}>
            <CanonicalDraftEditor key={`${user.id}:${canonicalReview.prepared.import.id}`} owner={user.id} prepared={canonicalReview.prepared}
              onClose={() => setCanonicalReview(null)} onAdded={() => { /* The editor announces the new recipe; the library reloads on that event. */ }} />
          </Suspense>
        )}
        {showOnboarding && (
          <Suspense fallback={null}>
            <RecipeOnboarding
              isOpen={showOnboarding}
              onComplete={() => {
                setShowOnboarding(false);
                setActiveTab('library');
                toast('Recettes enregistrées', {
                  description: 'Ta bibliothèque est prête à être parcourue.',
                });
              }}
              onSkip={() => {
                setShowOnboarding(false);
                setActiveTab('feed');
              }}
            />
          </Suspense>
        )}

        {showAddDialog && (
          <Suspense fallback={null}>
            <AddRecipeDialog
              open={showAddDialog}
              allowLinkImport={false}
              onOpenChange={setShowAddDialog}
              onRecipeAdded={() => {
                setShowAddDialog(false);
                setActiveTab('library');
              }}
            />
          </Suspense>
        )}

      </div>
    </div>
  );
}
