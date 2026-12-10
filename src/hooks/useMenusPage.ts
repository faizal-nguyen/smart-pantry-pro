/**
 * The logic of Menus (`/kitchen/meal-planning`), shared by the current interface (`MenusPage`) and the
 * new one (`kitchen-ui/menus/MenusScreen`, refonte 2026-12-10): the week and the day in the address,
 * the edits confirmed by update_menu with « Annuler », the dialogs and where focus goes once they close,
 * the copy, the calendar file and the proposal. Moved from MenusPage as it was, without change.
 */
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { calendarDate } from '@smart/shared';
import { useCalendarNow } from '@/hooks/useCalendarNow';
import { currentMenuWeek, menuDayFromParam, menuWeekFromParam, menuWeekLabel, shiftMenuWeek } from '@/lib/menuWeek';
import { useWeeklyMenu, type MenuEntryView } from '@/hooks/useWeeklyMenu';
import { useMenuEdit, type MenuChangeNotice } from '@/hooks/useMenuEdit';
import { openSlots } from '@/lib/weekProposal';
import { menuCalendar, menuCalendarFileName } from '@/lib/menuCalendar';
import type { WeekCopyPlan } from '@/lib/menuCopy';
import { downloadTextFile } from '@/lib/downloadFile';
import type { MenuCardActions } from '@/components/meal-planning/MenuEntryCard';
import type { MenuSlot } from '@/components/meal-planning/AddRecipeToMenuDialog';
import { useAskAssistant } from '@/hooks/useAskAssistant';

export function useMenusPage() {
  const [params, setParams] = useSearchParams();
  const recipeName=(params.get('recipe_name')??'').slice(0,200);
  // D8 (V11-01): the week is in the address, so the week's shopping and the way back keep it.
  const now = useCalendarNow();
  const weekStart = menuWeekFromParam(params.get('week'), now);
  // A day tapped on the home (critique of 2026-12-07): opened here, and forgotten once the week changes.
  const openDay = menuDayFromParam(params.get('day'), weekStart);
  const setWeekStart = (week: string) => setParams(previous => {
    const copy = new URLSearchParams(previous);
    copy.set('week', week);
    copy.delete('day');
    return copy;
  }, { replace: true });
  const [openDialog, setOpenDialog] = useState(false);
  // V11-01 E4b: the meals a proposal added on its own page arrive with their notice, to undo them here.
  const location = useLocation();
  const navigate = useNavigate();
  const received = useRef((location.state as { menuNotice?: MenuChangeNotice } | null)?.menuNotice ?? null);
  const edit = useMenuEdit(received.current);
  const [moving, setMoving] = useState<MenuEntryView | null>(null);
  const [leftoverOf, setLeftoverOf] = useState<MenuEntryView | null>(null);
  // Focus: a dialog closed without change goes back to the card's menu; once an edit is confirmed, to
  // « Annuler », which says what was done (a removed or moved card leaves its place).
  const undoButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const [focusUndo, setFocusUndo] = useState(0);
  const focusUndoOnClose = useRef(false);
  const dialogOpener = useRef<HTMLElement | null>(null);
  useEffect(() => { if (focusUndo) undoButton.current?.focus(); }, [focusUndo]);
  useEffect(() => {
    if (!received.current) return;
    // Read once: the history entry forgets it, so a reload or a way back does not announce it again.
    navigate(`${location.pathname}${location.search}`, { replace: true, state: null });
    setFocusUndo(count => count + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on arrival
  }, []);
  const beforeDialog = () => {
    dialogOpener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    edit.clearError();
  };
  const fromCard = (open: (entry: MenuEntryView) => void) => (entry: MenuEntryView) => {
    beforeDialog();
    open(entry);
  };
  const afterDialog = (event: Event) => {
    event.preventDefault();
    if (focusUndoOnClose.current) setFocusUndo(count => count + 1);
    else if (dialogOpener.current?.isConnected) dialogOpener.current.focus();
    focusUndoOnClose.current = false;
    dialogOpener.current = null;
  };
  const confirmed = async (edited: Promise<boolean>) => {
    const done = await edited;
    focusUndoOnClose.current = done;
    return done;
  };
  const [slot, setSlot] = useState<MenuSlot | null>(null);
  const ask = useAskAssistant();

  const menu = useWeeklyMenu(weekStart);

  const handleAddSlot = (s: MenuSlot) => {
    setSlot(s);
    setOpenDialog(true);
  };

  const handleSelectRecipe = async (recipeId: string) => {
    if (!slot) return;
    try {
      await menu.addEntry.mutateAsync({
        recipe_id: recipeId,
        day_of_week: slot.day_of_week,
        meal_type: slot.meal_type,
      });
      setOpenDialog(false);
    } catch {
      // toast already fired by mutation onError
    }
  };


  const askAssistant = () =>
    ask(`Aide-moi à planifier mes repas de la ${menuWeekLabel(weekStart).toLowerCase()}. Tu peux ajouter des recettes à mon menu directement.`);

  const shiftWeek = (weeks: number) => setWeekStart(shiftMenuWeek(weekStart, weeks));

  const isThisWeek = weekStart === currentMenuWeek(now);
  const entries = menu.data?.entries ?? [];
  // A dialog works on the meal as last read (its version after a refusal), and closes once the meal is no
  // longer in the week shown: another week was opened, or it was removed elsewhere.
  const movingEntry = moving ? entries.find(item => item.id === moving.id) ?? null : null;
  const leftoverEntry = leftoverOf ? entries.find(item => item.id === leftoverOf.id) ?? null : null;
  useEffect(() => { if (moving && !movingEntry) setMoving(null); }, [moving, movingEntry]);
  useEffect(() => { if (leftoverOf && !leftoverEntry) setLeftoverOf(null); }, [leftoverOf, leftoverEntry]);
  // V11-01 E3c: the shown week copied to another; the dialog belongs to the week it was opened on.
  const [copyFrom, setCopyFrom] = useState<string | null>(null);
  useEffect(() => { if (copyFrom && copyFrom !== weekStart) setCopyFrom(null); }, [copyFrom, weekStart]);
  const copyTo = async (targetWeek: string, plan: WeekCopyPlan) => {
    const done = await edit.copyWeek(targetWeek, plan);
    focusUndoOnClose.current = done;
    // The copy is shown where it went, with « Annuler ».
    if (done) setWeekStart(targetWeek);
    return done;
  };
  // V11-01 E3c (D9): the week as an .ics file, made here; the note says what to do with it.
  const [calendarNote, setCalendarNote] = useState<{ week: string; text: string } | null>(null);
  const exportCalendar = () => {
    const fileName = menuCalendarFileName(weekStart);
    let text: string;
    try {
      downloadTextFile(fileName, menuCalendar(weekStart, entries, new Date()), 'text/calendar');
      text = `Fichier « ${fileName} » prêt : ouvre-le pour ajouter ${entries.length} repas à ton calendrier.`;
    } catch {
      text = 'Le fichier du calendrier n’a pas pu être préparé sur cet appareil.';
    }
    // Emptied, then written: the same words twice are announced twice.
    setCalendarNote(null);
    window.setTimeout(() => setCalendarNote({ week: weekStart, text }), 0);
  };
  const note = calendarNote?.week === weekStart ? calendarNote.text : '';
  // V11-01 E4b: a proposal while the week has empty lunches or dinners to come.
  const canPropose = !menu.isLoading && !menu.isError && openSlots(weekStart, calendarDate(now) ?? weekStart, entries, ['lunch', 'dinner']).length > 0;
  const proposalPath = `/kitchen/meal-planning/proposition?week=${weekStart}`;
  // On a phone the note can fall behind the fixed notice: brought into view, above it (scroll-margin).
  const noteRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => { if (calendarNote) noteRef.current?.scrollIntoView?.({ block: 'nearest' }); }, [calendarNote]);
  // V11-01 E3b: the card's edits, confirmed by update_menu and offered for undo.
  const actions: MenuCardActions = {
    entries, busyId: edit.busyId,
    onServings: (entry, servings) => void edit.setServings(entry, servings),
    onMove: fromCard(setMoving), onLeftover: fromCard(setLeftoverOf),
    onRemove: entry => void edit.remove(entry).then(done => { if (done) setFocusUndo(count => count + 1); }),
    // V11-01 E3d: a meal dropped on the computer grid moves or swaps as « Déplacer… » does, then « Annuler ».
    onDrop: (entry, slot, occupant) => void edit.move(entry, weekStart, slot, occupant).then(done => { if (done) setFocusUndo(count => count + 1); }),
  };
  /** « Copier vers… »: opened on the week shown, unless an edit runs. */
  const openCopy = () => { if (!edit.busyId) { beforeDialog(); setCopyFrom(weekStart); } };
  const copyOpen = copyFrom === weekStart;

  return {
    now, weekStart, openDay, recipeName, setWeekStart, shiftWeek, isThisWeek, menu, entries, edit, actions,
    // The dialogs and the focus they give back.
    openDialog, setOpenDialog, slot, handleAddSlot, handleSelectRecipe,
    movingEntry, setMoving, leftoverEntry, setLeftoverOf, copyOpen, openCopy, closeCopy: () => setCopyFrom(null), copyTo,
    afterDialog, confirmed, undoButton, closeButton,
    // The week's tools.
    askAssistant, exportCalendar, note, noteRef, canPropose, proposalPath,
  };
}

export type MenusPageState = ReturnType<typeof useMenusPage>;
