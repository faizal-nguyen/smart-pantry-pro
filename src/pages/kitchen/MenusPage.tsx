/**
 * PRP-234 PR2 — MenusPage.
 *
 * Page V1 servie sur `/kitchen/meal-planning` (re-export depuis
 * `src/pages/MealPlanningPage.tsx`). Remplace `CipherMealPlanningPage`
 * et toute la layer Cipher/famille/security par un layout simple :
 * header + week nav + grille 7×4 + dialog ajouter + CTA assistant.
 *
 * Source de vérité = `weekly_meal_plans + meal_plan_entries` via
 * `useWeeklyMenu`. L'assistant peut écrire via
 * `add_recipe_to_meal_plan` ; `useAgentDbInvalidation` rafraîchit
 * automatiquement.
 */
import { lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import { CalendarPlus, ChevronLeft, ChevronRight, Copy, MessageSquarePlus, Loader2, ShoppingBasket, Sparkles, X } from 'lucide-react';
import KitchenPageHeader from '@/components/layout/KitchenPageHeader';
import { currentMenuWeek, menuWeekLabel } from '@/lib/menuWeek';

import { useAuthenticatedUser } from '@/hooks/useAuthenticatedUser';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useMenusPage } from '@/hooks/useMenusPage';
import MenuWeekGrid from '@/components/meal-planning/MenuWeekGrid';
import MoveMealDialog from '@/components/meal-planning/MoveMealDialog';
import LeftoverDialog from '@/components/meal-planning/LeftoverDialog';
import CopyWeekDialog from '@/components/meal-planning/CopyWeekDialog';
import AddRecipeToMenuDialog from '@/components/meal-planning/AddRecipeToMenuDialog';
import RecipesMenusSwitch from '@/components/recipes/RecipesMenusSwitch';
import { useUiV2 } from '@/hooks/useUiVersion';

const MenusScreen = lazy(() => import('@/components/kitchen-ui/menus/MenusScreen'));

/** Refonte 2026-12-10 : la nouvelle interface a son écran ; l'actuelle garde le sien, intact. */
export default function MenusPage() {
  const isUiV2 = useUiV2();
  if (isUiV2) return <Suspense fallback={<p role="status" className="px-4 pt-6 text-k15 text-ink-3">Chargement…</p>}><MenusScreen /></Suspense>;
  return <MenusContent />;
}

function MenusContent() {
  // PRP-238 PR2 — AuthenticatedLayout garantit l'auth.
  const user = useAuthenticatedUser();
  void user;
  // The page's logic is shared with the new interface (useMenusPage); this is its current presentation.
  const {
    now, weekStart, openDay, recipeName, setWeekStart, shiftWeek, isThisWeek, menu, entries, edit, actions,
    openDialog, setOpenDialog, slot, handleAddSlot, handleSelectRecipe,
    movingEntry, setMoving, leftoverEntry, setLeftoverOf, copyOpen, openCopy, closeCopy, copyTo,
    afterDialog, confirmed, undoButton, closeButton, askAssistant, exportCalendar, note, noteRef, canPropose, proposalPath,
  } = useMenusPage();

  return (
    <div className="culinary-page kitchen-page kitchen-menus-page" data-notice={!!(edit.error || edit.lastChange)}>
        <RecipesMenusSwitch />
{recipeName&&<p className="rounded-lg border p-3 text-sm">Choisis un créneau pour « {recipeName} », puis confirme la recette.</p>}
        <KitchenPageHeader title="Menus" description="Une semaine de repas, à ton rythme." actions={<>
          <Button asChild className="min-h-11 gap-2 self-start md:self-auto">
            <Link to={`/shopping/week?week=${weekStart}`}>
              <ShoppingBasket className="h-4 w-4" aria-hidden="true" />
              Courses de la semaine
            </Link>
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={askAssistant}
            className="min-h-11 gap-2 self-start md:self-auto"
          >
            <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
            Demander à l&apos;assistant
          </Button>
        </>}/>


        {/* Week navigator */}
        <div className="kitchen-week-navigation">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => shiftWeek(-1)}
            aria-label="Semaine précédente"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </Button>
          <div className="flex flex-col items-center text-center">
            <p className="text-sm font-medium">{menuWeekLabel(weekStart)}</p>
            {!isThisWeek && (
              <button
                type="button"
                onClick={() => setWeekStart(currentMenuWeek(now))}
                className="text-xs text-muted-foreground underline-offset-2 hover:underline"
              >
                Revenir à cette semaine
              </button>
            )}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => shiftWeek(1)}
            aria-label="Semaine suivante"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        {(entries.length > 0 || canPropose) && <div className="kitchen-week-tools">
          {canPropose && <Button asChild variant="outline" className="min-h-11 gap-2">
            <Link to={proposalPath}><Sparkles className="h-4 w-4" aria-hidden="true" />Proposer la semaine</Link>
          </Button>}
          {entries.length > 0 && <>
          <Button type="button" variant="outline" className="min-h-11 gap-2" aria-disabled={!!edit.busyId}
            onClick={openCopy}>
            <Copy className="h-4 w-4" aria-hidden="true" />Copier vers…
          </Button>
          <Button type="button" variant="outline" className="min-h-11 gap-2" onClick={exportCalendar}>
            <CalendarPlus className="h-4 w-4" aria-hidden="true" />Ajouter au calendrier
          </Button>
          </>}
          {/* Always mounted, so that the file's note is announced. */}
          <p ref={noteRef} role="status" className={note ? 'kitchen-week-tools-note' : 'sr-only'}>{note}</p>
        </div>}

        {/* Grid + empty / loading / error states */}
        {menu.isLoading ? (
          <Card>
            <CardContent className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Chargement du menu…
            </CardContent>
          </Card>
        ) : menu.isError ? (
          <Card>
            <CardContent className="flex flex-col items-center gap-3 py-12 text-sm text-muted-foreground">
              <p>Impossible de charger le menu pour cette semaine.</p>
              <Button type="button" variant="outline" onClick={() => menu.refetch()}>
                Réessayer
              </Button>
            </CardContent>
          </Card>
        ) : (
          <>
            <MenuWeekGrid
              weekStart={weekStart}
              entries={entries}
              openDay={openDay}
              onAddSlot={handleAddSlot}
              actions={actions}
            />
            {entries.length === 0 && (
              <p className="text-center text-sm text-muted-foreground">
                Aucun repas planifié cette semaine — clique sur un créneau pour
                ajouter une recette{canPropose ? <>, ou <Link className="underline underline-offset-2" to={proposalPath}>Proposer la semaine</Link></> : null}.
              </p>
            )}
          </>
        )}

        {movingEntry && <MoveMealDialog key={movingEntry.id} entry={movingEntry} entries={entries} busy={!!edit.busyId} error={edit.error}
          onClose={() => setMoving(null)} onCloseAutoFocus={afterDialog} onConfirm={(target, occupant) => confirmed(edit.move(movingEntry, weekStart, target, occupant))} />}
        {copyOpen && <CopyWeekDialog key={weekStart} sourceWeek={weekStart} entries={entries} busy={!!edit.busyId} error={edit.error}
          onClose={closeCopy} onCloseAutoFocus={afterDialog} onConfirm={copyTo} />}
        {leftoverEntry && <LeftoverDialog key={leftoverEntry.id} entry={leftoverEntry} entries={entries} busy={!!edit.busyId} error={edit.error}
          onClose={() => setLeftoverOf(null)} onCloseAutoFocus={afterDialog} onConfirm={(target, servings) => confirmed(edit.addLeftover(leftoverEntry, weekStart, target, servings))} />}

        {/* Fixed at the bottom: the week is long on a phone, and the edit is often far below the title. */}
        <div className="kitchen-menu-notices">
          {edit.error && <p role="alert" className="kitchen-menu-notice" data-tone="error">{edit.error}</p>}
          {/* Always mounted, so that a confirmed edit written into it is announced. */}
          <div role="status" className={edit.lastChange ? 'kitchen-menu-notice' : 'sr-only'}>
            {edit.lastChange && <>
              <p className="min-w-0 flex-[1_1_12rem]">{edit.lastChange.message}</p>
              {/* Once undone, this button leaves: focus goes to « Fermer » rather than being lost. */}
              {!edit.lastChange.undone && <Button ref={undoButton} variant="outline" className="min-h-11" aria-disabled={!!edit.busyId}
                aria-label={`Annuler : ${edit.lastChange.message}`}
                onClick={() => { if (!edit.busyId) void edit.undoLast().then(() => closeButton.current?.focus()); }}>Annuler</Button>}
            </>}
          </div>
          {(edit.error || edit.lastChange) && <Button ref={closeButton} type="button" variant="ghost" size="icon" className="kitchen-menu-notice-close h-11 w-11"
            aria-label="Fermer le message" onClick={edit.dismiss}><X className="h-4 w-4" aria-hidden="true" /></Button>}
        </div>

        <AddRecipeToMenuDialog
          open={openDialog}
          onOpenChange={setOpenDialog}
          slot={slot}
          initialQuery={recipeName}
          isAdding={menu.addEntry.isPending}
          onSelect={handleSelectRecipe}
        />
      </div>
  );
}
