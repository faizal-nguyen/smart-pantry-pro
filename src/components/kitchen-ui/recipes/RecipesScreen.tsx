import { lazy, Suspense, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { ChevronLeft } from 'lucide-react';
import { toast } from 'sonner';
import type { PreparedCanonicalImport } from '@/components/recipes/discovery/DiscoveryDraftEditor';
import { useAuthenticatedUser } from '@/hooks/useAuthenticatedUser';
import { useSocialRecipeImports } from '@/hooks/useSocialRecipeImports';
import { LargeTitle } from '../LargeTitle';
import { AddRecipeSheet, type AddRecipeChoice } from './AddRecipeSheet';
import { RecipesHome } from './RecipesHome';
import { ADD_BUTTON_ID } from './recipesLook';

const RecipeImportTab = lazy(() => import('@/components/recipes/tabs/RecipeImportTab'));
const RecipeDiscovery = lazy(() => import('@/components/recipes/discovery/RecipeDiscovery'));
const CanonicalDraftEditor = lazy(() => import('@/components/recipes/discovery/DiscoveryDraftEditor'));
const AddRecipeDialog = lazy(() => import('@/components/recipes/AddRecipeDialog'));

type Subpage = 'import' | 'discover';
const SUBPAGE_TITLE: Record<Subpage, string> = { import: 'Importer', discover: 'Découvrir' };

/**
 * Refonte 2026-12-09, phase 2 — Recettes dans la nouvelle interface (prototype validé). Une seule page
 * au lieu de cinq onglets : la recherche et les filtres de la bibliothèque, les idées avec le stock, les
 * envies gardées, les recettes à redécouvrir, puis toute la bibliothèque. Ajouter passe par un seul
 * « + ». L'import et la découverte (`?tab=import`, `?tab=discover`) gardent leurs écrans actuels sous
 * l'en-tête de la nouvelle interface, en attendant la phase 4.
 */
export default function RecipesScreen() {
  const user = useAuthenticatedUser();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab');
  const subpage: Subpage | null = tab === 'import' || tab === 'discover' ? tab : null;
  const [adding, setAdding] = useState(false);
  const chosen = useRef(false);
  const [writing, setWriting] = useState(false);
  const [review, setReview] = useState<{ owner: string; prepared: PreparedCanonicalImport } | null>(null);
  const { pendingCount } = useSocialRecipeImports();

  const openTab = (next: Subpage | null) => setParams(previous => {
    const url = new URLSearchParams(previous);
    if (next) url.set('tab', next); else url.delete('tab');
    return url;
  });
  // Le formulaire n'a pas de déclencheur : fermé, il rend le focus au « + » quand celui-ci est à l'écran.
  const closeWriting = (open: boolean) => {
    setWriting(open);
    if (!open) requestAnimationFrame(() => document.getElementById(ADD_BUTTON_ID)?.focus());
  };
  const choose = (choice: AddRecipeChoice) => {
    chosen.current = true;
    setAdding(false);
    if (choice === 'write') setWriting(true);
    else openTab(choice);
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="mx-auto w-full max-w-[880px] pb-12 font-kitchen text-ink">
        {subpage ? (
          <>
            <Link to="/kitchen/recipes" className="ml-2 mt-1 inline-flex min-h-11 items-center gap-0.5 rounded-full px-2 text-k15 font-semibold text-ink-2 outline-none hover:bg-canvas focus-visible:ring-2 focus-visible:ring-ink">
              <ChevronLeft className="size-5" strokeWidth={2.4} aria-hidden="true" /> Recettes
            </Link>
            <LargeTitle title={SUBPAGE_TITLE[subpage]} />
            <section aria-label={subpage === 'import' ? 'Importer des recettes' : 'Découvrir des sources'} className="space-y-6 px-4">
              <Suspense fallback={<p role="status" className="py-6 text-k15 text-ink-3">Chargement…</p>}>
                {subpage === 'import' ? (
                  <RecipeImportTab onOpenAddDialog={() => setWriting(true)} pendingCount={pendingCount}
                    onVerifyDraft={({ import: socialImport, draft }) => {
                      if (!draft || socialImport.user_id !== user.id || draft.user_id !== user.id || draft.import_id !== socialImport.id) {
                        toast.error('Brouillon indisponible', { description: 'Relis cet import depuis le compte qui l’a gardé.' });
                        return;
                      }
                      setReview({ owner: user.id, prepared: { import: socialImport, draft } });
                    }} />
                ) : <RecipeDiscovery />}
              </Suspense>
            </section>
          </>
        ) : (
          <RecipesHome pendingImports={pendingCount} onAdd={() => { chosen.current = false; setAdding(true); }} onImport={() => openTab('import')} />
        )}

        {/* Fermée sans choix, la feuille rend le focus au « + » ; un choix ouvre son propre écran. */}
        <AddRecipeSheet open={adding} onOpenChange={setAdding} pendingImports={pendingCount} onChoose={choose}
          onCloseAutoFocus={event => { event.preventDefault(); if (!chosen.current) document.getElementById(ADD_BUTTON_ID)?.focus(); chosen.current = false; }} />
        {writing && (
          <Suspense fallback={null}>
            <AddRecipeDialog open={writing} allowLinkImport={false} onOpenChange={closeWriting} onRecipeAdded={() => { setWriting(false); openTab(null); }} />
          </Suspense>
        )}
        {review?.owner === user.id && (
          <Suspense fallback={null}>
            {/* L'éditeur annonce la nouvelle recette ; la bibliothèque se recharge sur cet événement. */}
            <CanonicalDraftEditor key={`${user.id}:${review.prepared.import.id}`} owner={user.id} prepared={review.prepared}
              onClose={() => setReview(null)} onAdded={() => undefined} />
          </Suspense>
        )}
      </div>
    </MotionConfig>
  );
}
