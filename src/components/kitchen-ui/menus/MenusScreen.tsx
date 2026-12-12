import { useMemo, useRef, type RefObject } from 'react';
import { Link } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { AnimateNumber } from 'motion-plus/react';
import { CalendarPlus, ChevronLeft, ChevronRight, Copy, Loader2 } from 'lucide-react';
import { calendarDate } from '@smart/shared';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useMealPlanningRecipes } from '@/hooks/useMealPlanningRecipes';
import { useMenusPage } from '@/hooks/useMenusPage';
import type { MenuEntryView } from '@/hooks/useWeeklyMenu';
import type { MenuSlot as AddSlot } from '@/hooks/useMenuRecipeSearch';
import { currentMenuWeek, menuWeekLabel } from '@/lib/menuWeek';
import { slotDate } from '@/lib/menuEdit';
import { openSlots } from '@/lib/weekProposal';
import { cn } from '@/lib/utils';
import { Emoji } from '../Emoji';
import { LargeTitle } from '../LargeTitle';
import { Pressable } from '../Pressable';
import { RecipesMenusNav } from '../RecipesMenusNav';
import { StockRing } from '../StockRing';
import { AddRecipeSheet } from './AddRecipeSheet';
import { CopyWeekSheet } from './CopyWeekSheet';
import { LeftoverSheet } from './LeftoverSheet';
import { MenuDayTabs } from './MenuDayTabs';
import { MenusFooter } from './MenusFooter';
import { MenuWeekBoard } from './MenuWeekBoard';
import { MoveMealSheet } from './MoveMealSheet';
import { entryReference, mealPhoto, relativeWeek, slotId, useShownWhileClosing, weekDays, type MenuMealActions } from './menusLook';

/** Sur ordinateur, toute la semaine d'un coup ; en dessous, un jour à la fois. */
const BOARD_QUERY = '(min-width: 1024px)';

/**
 * Refonte 2026-12-10, phase 2 — Menus dans la nouvelle interface (prototype validé). La semaine dans
 * l'adresse, les jours en bande, les repas du jour en cartes avec photo ; sur ordinateur, toute la
 * semaine en grille avec le glisser-déposer. Même logique que l'ancien écran (useMenusPage) : seules la
 * présentation et la place des commandes changent.
 */
export default function MenusScreen() {
  const page = useMenusPage();
  const { now, weekStart, openDay, recipeName, setWeekStart, shiftWeek, isThisWeek, menu, entries, edit, actions } = page;
  const board = useMediaQuery(BOARD_QUERY);
  const source = useMealPlanningRecipes();
  const today = calendarDate(now);
  const days = useMemo(() => weekDays(weekStart), [weekStart]);
  const library = [...source.userRecipes, ...source.catalogRecipes];
  const photoOf = (entry: MenuEntryView) => {
    const origin = entry.leftover_of ? entries.find(item => item.id === entry.leftover_of) ?? null : null;
    return mealPhoto(entryReference(entry, origin), library);
  };
  const mealActions: MenuMealActions = { ...actions, error: edit.error, clearError: edit.clearError };

  // « Ajouter une recette » : annulée, le focus revient au bouton qui l'a ouverte ; confirmée, ce bouton
  // laisse la place au repas, et le focus va au créneau qui le porte.
  const addOpener = useRef<HTMLElement | null>(null);
  const addCancelled = useRef(false);
  const openAdd = (slot: AddSlot) => {
    addOpener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    addCancelled.current = false;
    page.handleAddSlot(slot);
  };
  const afterAdd = (event: Event) => {
    event.preventDefault();
    const opener = addOpener.current;
    addOpener.current = null;
    if (addCancelled.current && opener?.isConnected) opener.focus();
    else if (page.slot) document.getElementById(slotId(page.slot.day_of_week, page.slot.meal_type))?.focus();
  };

  // Une feuille garde son repas (ou sa semaine) pendant qu'elle se referme.
  const moving = useShownWhileClosing(page.movingEntry);
  const leftover = useShownWhileClosing(page.leftoverEntry);
  const copyWeek = useShownWhileClosing(page.copyOpen ? weekStart : null) ?? weekStart;
  const copyEntries = useShownWhileClosing(page.copyOpen ? entries : null) ?? entries;
  const busy = !!edit.busyId;

  // Le bilan des déjeuners et dîners d'ici dimanche ; une semaine passée n'en a plus.
  const ahead = today ? days.filter(day => slotDate(weekStart, day.index) >= today).length : 0;
  const total = ahead * 2;
  const loaded = !menu.isLoading && !menu.isError;
  const planned = loaded && today ? total - openSlots(weekStart, today, entries, ['lunch', 'dinner']).length : 0;
  const footerShown = page.canPropose || !!edit.error || !!edit.lastChange;

  return (
    <MotionConfig reducedMotion="user">
      <div className={cn('mx-auto w-full max-w-[880px] font-kitchen text-ink lg:max-w-[1240px]', footerShown ? 'pb-44' : 'pb-12')}>
        <RecipesMenusNav current="menus" />
        <LargeTitle title="Menus" kicker={relativeWeek(weekStart, currentMenuWeek(now))} />
        {recipeName && (
          <p className="mx-4 mb-4 rounded-[20px] bg-lemon px-4 py-3 text-k15 font-medium text-lemon-ink">
            Choisis un créneau pour « {recipeName} », puis confirme la recette.
          </p>
        )}
        {/* Sur ordinateur, la semaine et son bilan côte à côte, au-dessus de la grille. */}
        <div className="lg:grid lg:grid-cols-2 lg:items-center lg:gap-4 lg:px-4">
          <WeekNav label={menuWeekLabel(weekStart)} isThisWeek={isThisWeek} onShift={shiftWeek} onBack={() => setWeekStart(currentMenuWeek(now))} />
          {loaded && total > 0 && <WeekSummary planned={planned} total={total} isThisWeek={isThisWeek} />}
        </div>

        {menu.isLoading ? (
          <p role="status" className="flex items-center justify-center gap-2 py-16 text-k15 text-ink-3">
            <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />Chargement du menu…
          </p>
        ) : menu.isError ? (
          <div role="alert" className="mx-4 mt-4 flex flex-col items-center gap-3 rounded-[26px] bg-canvas px-6 py-10 text-center">
            <Emoji name="plate" size={56} />
            <p className="text-k16 font-semibold text-ink">Impossible de charger le menu pour cette semaine.</p>
            <Pressable onClick={() => void menu.refetch()} className="min-h-11 rounded-full bg-ink px-5 text-k15 font-semibold text-page">Réessayer</Pressable>
          </div>
        ) : (
          <>
            {board ? (
              <MenuWeekBoard key={weekStart} weekStart={weekStart} days={days} today={today} openDay={openDay}
                entries={entries} actions={mealActions} photoOf={photoOf} onAdd={openAdd} />
            ) : (
              <MenuDayTabs key={weekStart} days={days} today={today} openDay={openDay}
                entries={entries} actions={mealActions} photoOf={photoOf} onAdd={openAdd} />
            )}
            {entries.length === 0 && (
              <p className="mt-5 px-6 text-center text-k14 text-ink-3">
                Aucun repas prévu cette semaine : touche un créneau pour choisir une recette{page.canPropose ? ', ou laisse-toi proposer la semaine' : ''}.
              </p>
            )}
          </>
        )}

        <WeekTools weekStart={weekStart} hasMeals={loaded && entries.length > 0} busy={busy} onAsk={page.askAssistant}
          onCopy={page.openCopy} onCalendar={page.exportCalendar} note={page.note} noteRef={page.noteRef} />

        <MenusFooter edit={edit} undoButton={page.undoButton} closeButton={page.closeButton} proposalPath={page.canPropose ? page.proposalPath : null} />

        <AddRecipeSheet open={page.openDialog} onOpenChange={open => { if (!open) addCancelled.current = true; page.setOpenDialog(open); }}
          onCloseAutoFocus={afterAdd} slot={page.slot} initialQuery={recipeName} isAdding={menu.addEntry.isPending} onSelect={page.handleSelectRecipe} source={source} />
        <MoveMealSheet open={!!page.movingEntry} entry={page.movingEntry ?? moving} entries={entries} busy={busy} error={edit.error}
          onClose={() => page.setMoving(null)} onCloseAutoFocus={page.afterDialog}
          onConfirm={(target, occupant) => page.confirmed(edit.move(page.movingEntry ?? moving!, weekStart, target, occupant))} />
        <LeftoverSheet open={!!page.leftoverEntry} entry={page.leftoverEntry ?? leftover} entries={entries} busy={busy} error={edit.error}
          onClose={() => page.setLeftoverOf(null)} onCloseAutoFocus={page.afterDialog}
          onConfirm={(target, servings) => page.confirmed(edit.addLeftover(page.leftoverEntry ?? leftover!, weekStart, target, servings))} />
        <CopyWeekSheet open={page.copyOpen} sourceWeek={copyWeek} entries={copyEntries} busy={busy} error={edit.error}
          onClose={page.closeCopy} onCloseAutoFocus={page.afterDialog} onConfirm={page.copyTo} />
      </div>
    </MotionConfig>
  );
}

function WeekNav({ label, isThisWeek, onShift, onBack }: { label: string; isThisWeek: boolean; onShift: (weeks: number) => void; onBack: () => void }) {
  const side = 'grid size-11 shrink-0 place-items-center rounded-full bg-canvas text-ink outline-none hover:bg-line focus-visible:ring-2 focus-visible:ring-ink';
  return (
    <nav aria-label="Semaines" className="flex items-center gap-2 px-4 lg:px-0">
      <button type="button" onClick={() => onShift(-1)} aria-label="Semaine précédente" className={side}>
        <ChevronLeft className="size-5" strokeWidth={2.4} aria-hidden="true" />
      </button>
      <div className="flex min-w-0 flex-1 flex-col items-center text-center">
        <p className="text-k16 font-bold text-ink">{label}</p>
        {!isThisWeek && (
          <button type="button" onClick={onBack} className="-my-1 min-h-11 rounded-full px-2 text-k13 font-semibold text-peach-ink underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ink">
            Revenir à cette semaine
          </button>
        )}
      </div>
      <button type="button" onClick={() => onShift(1)} aria-label="Semaine suivante" className={side}>
        <ChevronRight className="size-5" strokeWidth={2.4} aria-hidden="true" />
      </button>
    </nav>
  );
}

/** Combien de déjeuners et dîners sont prévus d'ici dimanche (prototype : « 4 soirs sur 6 prévus »). */
function WeekSummary({ planned, total, isThisWeek }: { planned: number; total: number; isThisWeek: boolean }) {
  const text = `${planned} repas sur ${total} prévus`;
  return (
    <div className="mx-4 mt-5 flex items-center gap-4 rounded-[26px] bg-canvas p-4 lg:mx-0 lg:mt-0">
      <StockRing have={planned} total={total} size={58} stroke={6} trackClassName="stroke-ink/10" />
      <div className="min-w-0 flex-1">
        <p className="text-k17 font-bold text-ink">
          <span aria-hidden="true" className="inline-flex items-baseline gap-[0.3em]">
            <AnimateNumber className="tabular-nums">{planned}</AnimateNumber> repas sur {total} prévus
          </span>
          <span className="sr-only">{text}</span>
        </p>
        <p className="mt-0.5 text-k14 text-ink-3">{isThisWeek ? 'Déjeuners et dîners, d’aujourd’hui à dimanche' : 'Déjeuners et dîners de la semaine'}</p>
      </div>
    </div>
  );
}

interface WeekToolsProps {
  weekStart: string;
  hasMeals: boolean;
  busy: boolean;
  onAsk: () => void;
  onCopy: () => void;
  onCalendar: () => void;
  note: string;
  noteRef: RefObject<HTMLParagraphElement>;
}

/** Les outils de la semaine, plus rares : ses courses, l'assistant, la copie et le calendrier. */
function WeekTools({ weekStart, hasMeals, busy, onAsk, onCopy, onCalendar, note, noteRef }: WeekToolsProps) {
  const row = 'flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left text-k16 font-medium text-ink outline-none hover:bg-canvas focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ink aria-disabled:opacity-40';
  const chevron = <ChevronRight className="ml-auto size-4 shrink-0 text-ink-3" aria-hidden="true" />;
  return (
    <section aria-labelledby="menu-week-tools" className="mt-8 px-4 lg:max-w-[592px]">
      <h2 id="menu-week-tools" className="px-1 pb-3 text-k22 !font-bold leading-tight !tracking-[-0.02em] text-ink">Ta semaine</h2>
      <ul className="divide-y divide-line overflow-hidden rounded-[24px] bg-elevated shadow-card ring-1 ring-line">
        <li>
          <Link to={`/shopping/week?week=${weekStart}`} className={row}>
            <Emoji name="cart" size={26} /> Courses du menu {chevron}
          </Link>
        </li>
        <li>
          <button type="button" onClick={onAsk} className={row}>
            <Emoji name="sparkles" size={26} /> Demander à l’assistant {chevron}
          </button>
        </li>
        {hasMeals && (
          <>
            <li>
              <button type="button" onClick={onCopy} aria-disabled={busy || undefined} className={row}>
                <span className="grid size-[26px] place-items-center text-ink-2"><Copy className="size-5" aria-hidden="true" /></span>
                Copier vers une autre semaine {chevron}
              </button>
            </li>
            <li>
              <button type="button" onClick={onCalendar} className={row}>
                <span className="grid size-[26px] place-items-center text-ink-2"><CalendarPlus className="size-5" aria-hidden="true" /></span>
                Ajouter au calendrier {chevron}
              </button>
            </li>
          </>
        )}
      </ul>
      {/* Toujours là, pour que la note du fichier soit annoncée ; au-dessus des messages fixés en bas. */}
      <p ref={noteRef} role="status" className={note ? 'mt-3 scroll-mb-48 rounded-[18px] bg-mint px-4 py-3 text-k14 font-medium text-mint-ink' : 'sr-only'}>{note}</p>
    </section>
  );
}
