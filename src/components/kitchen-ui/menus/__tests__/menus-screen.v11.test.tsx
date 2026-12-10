import type { ReactNode } from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import MenusScreen from '../MenusScreen';
import MenusPage from '@/pages/kitchen/MenusPage';
import { useWeeklyMenu, type MenuEntryView } from '@/hooks/useWeeklyMenu';
import { useMenuEdit } from '@/hooks/useMenuEdit';
import { downloadTextFile } from '@/lib/downloadFile';

// Refonte 2026-12-10, phase 2 : Menus dans la nouvelle interface, sur la logique de la page actuelle
// (useMenusPage). Chaque comportement de l'écran actuel est vérifié ici sous sa nouvelle présentation.

jest.mock('motion-plus/react', () => ({ AnimateNumber: ({ children }: { children: ReactNode }) => <span>{children}</span> }));
jest.mock('sonner', () => ({ toast: Object.assign(jest.fn(), { error: jest.fn(), success: jest.fn() }) }));
// La feuille de vaul garde son animation dans jsdom : simulée, elle s'ouvre, se ferme à Échap et rend
// la main (onCloseAutoFocus) une fois refermée, comme Radix.
jest.mock('../../KitchenSheet', () => {
  const { useEffect, useRef } = jest.requireActual('react');
  return {
    KitchenSheet: ({ open, title, children, onOpenChange, onCloseAutoFocus }:
      { open: boolean; title: string; children: ReactNode; onOpenChange: (open: boolean) => void; onCloseAutoFocus?: (event: Event) => void }) => {
      const was = useRef(open);
      useEffect(() => {
        if (was.current && !open) onCloseAutoFocus?.(new Event('focus', { cancelable: true }));
        was.current = open;
      });
      return open ? <div role="dialog" aria-label={title} onKeyDown={event => { if (event.key === 'Escape') onOpenChange(false); }}>{children}</div> : null;
    },
  };
});
let mockUiV2 = true;
jest.mock('@/hooks/useUiVersion', () => ({ useUiV2: () => mockUiV2 }));
let mockBoard = false;
jest.mock('@/hooks/useMediaQuery', () => ({ useMediaQuery: () => mockBoard, FINE_POINTER_QUERY: '' }));
jest.mock('@/hooks/useAuthenticatedUser', () => ({ useAuthenticatedUser: () => ({ id: 'owner' }), useAuthSessionOptional: () => ({ user: { id: 'owner' } }) }));
// Mercredi 2 décembre 2026 : la semaine du 30 novembre est la semaine en cours.
jest.mock('@/hooks/useCalendarNow', () => ({ useCalendarNow: () => new Date('2026-12-02T12:00:00Z') }));
const ask = jest.fn();
jest.mock('@/hooks/useAskAssistant', () => ({ useAskAssistant: () => ask }));

const WEEK = '2026-11-30';
const meal: MenuEntryView = { id: 'meal', day_of_week: 2, meal_type: 'dinner', recipe_reference: { id: 'dish', source: 'recipes_catalog' }, recipe_id: null,
  recipe_name: 'Repas du mercredi', servings: 4, prep_time: 10, cook_time: 20, version: 1, cooked_command_id: null, leftover_of: null };
const rest: MenuEntryView = { ...meal, id: 'rest', day_of_week: 3, meal_type: 'lunch', recipe_name: 'Reste : Repas du mercredi', servings: 2, leftover_of: 'meal', prep_time: 0, cook_time: 0 };
const friday: MenuEntryView = { ...meal, id: 'friday', day_of_week: 4, recipe_name: 'Repas du vendredi', recipe_reference: { id: 'fish', source: 'recipes' }, version: 3 };

let weekEntries: Record<string, MenuEntryView[]> = {};
let menuState = { isLoading: false, isError: false };
const refetch = jest.fn();
const addEntry = { mutateAsync: jest.fn(async () => undefined), isPending: false };
jest.mock('@/hooks/useWeeklyMenu', () => ({
  useWeeklyMenu: jest.fn((week: string) => ({
    data: menuState.isLoading || menuState.isError ? undefined : { meal_plan_id: 'plan', week_start_date: week, entries: weekEntries[week] ?? [meal] },
    ...menuState, refetch, addEntry,
  })),
  useRefreshWeeklyMenu: () => jest.fn(),
}));
const edit = { busyId: null as string | null, lastChange: null as null | { commandId: string; message: string; undone: boolean }, error: null as string | null,
  setServings: jest.fn(async () => true), move: jest.fn(async () => true), addLeftover: jest.fn(async () => true), remove: jest.fn(async () => true),
  copyWeek: jest.fn(async () => true), undoLast: jest.fn(async () => true), dismiss: jest.fn(), clearError: jest.fn() };
jest.mock('@/hooks/useMenuEdit', () => ({ useMenuEdit: jest.fn(() => edit) }));
jest.mock('@/lib/downloadFile', () => ({ downloadTextFile: jest.fn() }));
const cookState = { status: 'idle' as 'idle' | 'cooking' | 'cooked' | 'undoing', cook: jest.fn(async () => undefined), undo: jest.fn(async () => undefined) };
jest.mock('@/hooks/useCookRecipe', () => ({ useCookRecipe: jest.fn((recipe: unknown) => (recipe ? cookState : { status: 'idle', cook: jest.fn(), undo: jest.fn() })) }));
const library = [
  { id: 'dish', name: 'Repas du mercredi', image_url: '/photos/dish.jpg', user_id: 'owner', prep_time: 10, cook_time: 20, servings: 4 },
  { id: 'soup', name: 'Soupe de saison', image_url: null, user_id: 'owner', prep_time: 5, cook_time: 0, servings: 2 },
];
const searchRecipes = jest.fn(async (query: string) => library.filter(recipe => recipe.name.toLowerCase().includes(query.toLowerCase())));
jest.mock('@/hooks/useMealPlanningRecipes', () => ({
  useMealPlanningRecipes: () => ({ userRecipes: library, catalogRecipes: [], isLoading: false, error: null, searchRecipes }),
}));

function Location() { const location = useLocation(); return <output aria-label="Adresse">{location.pathname}{location.search}</output>; }
type Entry = string | { pathname: string; search: string; state: unknown };
const tree = (entry: Entry = `/kitchen/meal-planning?week=${WEEK}`, element: ReactNode = <MenusScreen />) => (
  <MemoryRouter initialEntries={[entry]}><Routes><Route path="/kitchen/meal-planning" element={element} /></Routes><Location /></MemoryRouter>
);
const show = (entry?: Entry) => render(tree(entry));
const sheet = () => screen.getByRole('dialog');
const more = (name: string) => screen.getByRole('button', { name: `Autres actions pour ${name}` });
const tab = (name: RegExp) => screen.getByRole('tab', { name });

beforeEach(() => {
  jest.clearAllMocks();
  Object.assign(edit, { busyId: null, lastChange: null, error: null });
  Object.assign(cookState, { status: 'idle' });
  weekEntries = {};
  menuState = { isLoading: false, isError: false };
  mockBoard = false;
  mockUiV2 = true;
});

describe('la semaine dans l’adresse', () => {
  test('la semaine est lue dans l’adresse et mène à ses courses', () => {
    show(`/kitchen/meal-planning?week=2026-12-07`);
    expect(useWeeklyMenu).toHaveBeenLastCalledWith('2026-12-07');
    expect(screen.getByRole('link', { name: 'Courses du menu' })).toHaveAttribute('href', '/shopping/week?week=2026-12-07');
    expect(screen.getByText('Semaine du 7 → 13 déc.')).toBeInTheDocument();
    expect(screen.getByText('La semaine prochaine')).toBeInTheDocument();
  });

  test('sans semaine valable, la semaine en cours est montrée', () => {
    show('/kitchen/meal-planning?week=2026-12-02');
    expect(useWeeklyMenu).toHaveBeenLastCalledWith(WEEK);
    expect(screen.getByText('Cette semaine')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Revenir à cette semaine' })).not.toBeInTheDocument();
  });

  test('changer de semaine l’écrit dans l’adresse en gardant le reste, oublie le jour, et « Revenir à cette semaine » ramène', () => {
    show(`/kitchen/meal-planning?week=${WEEK}&day=2026-12-02&recipe_name=Curry`);
    fireEvent.click(screen.getByRole('button', { name: 'Semaine suivante' }));
    expect(screen.getByLabelText('Adresse')).toHaveTextContent(/^\/kitchen\/meal-planning\?week=2026-12-07&recipe_name=Curry$/);
    expect(useWeeklyMenu).toHaveBeenLastCalledWith('2026-12-07');
    fireEvent.click(screen.getByRole('button', { name: 'Semaine précédente' }));
    fireEvent.click(screen.getByRole('button', { name: 'Semaine précédente' }));
    expect(useWeeklyMenu).toHaveBeenLastCalledWith('2026-11-23');
    fireEvent.click(screen.getByRole('button', { name: 'Revenir à cette semaine' }));
    expect(useWeeklyMenu).toHaveBeenLastCalledWith(WEEK);
  });
});

describe('les jours sur téléphone', () => {
  test('la bande s’ouvre sur aujourd’hui, dit le nombre de repas de chaque jour, et les flèches passent d’un jour à l’autre', () => {
    weekEntries = { [WEEK]: [meal, rest] };
    show();
    const today = tab(/^Mercredi 2 décembre, aujourd’hui, 1 repas$/);
    expect(today).toHaveAttribute('aria-selected', 'true');
    expect(tab(/^Lundi 30 novembre, rien de prévu$/)).toHaveAttribute('aria-selected', 'false');
    expect(screen.getByRole('heading', { name: 'Mercredi 2 déc.', level: 2 })).toBeInTheDocument();
    fireEvent.keyDown(today, { key: 'ArrowRight' });
    const thursday = tab(/^Jeudi 3 décembre, 1 repas$/);
    expect(thursday).toHaveAttribute('aria-selected', 'true');
    expect(thursday).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Autres actions pour Reste : Repas du mercredi' })).toBeInTheDocument();
    fireEvent.keyDown(thursday, { key: 'Home' });
    expect(tab(/^Lundi/)).toHaveFocus();
    fireEvent.click(tab(/^Mercredi/));
    expect(tab(/^Mercredi/)).toHaveAttribute('aria-selected', 'true');
  });

  test('un jour venu de l’accueil (`?day=`) est ouvert, son titre reçoit le focus', () => {
    show(`/kitchen/meal-planning?week=${WEEK}&day=2026-12-04`);
    expect(tab(/^Vendredi 4 décembre/)).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('heading', { name: 'Vendredi 4 déc.' })).toHaveFocus();
  });

  test('un jour hors de la semaine n’ouvre rien : une autre semaine s’ouvre sur le lundi', () => {
    show('/kitchen/meal-planning?week=2026-12-07&day=2026-12-02');
    expect(tab(/^Lundi 7 décembre/)).toHaveAttribute('aria-selected', 'true');
  });

  test('chaque repas du jour a sa place ; un créneau vide propose d’y ajouter une recette', () => {
    show();
    for (const label of ['Petit-déjeuner', 'Déjeuner', 'Dîner', 'Collation']) expect(screen.getByRole('group', { name: `Mercredi — ${label}` })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ajouter une recette — Mercredi petit-déjeuner' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ajouter une recette — Mercredi dîner' })).not.toBeInTheDocument();
  });
});

describe('un repas', () => {
  test('ouvre sa recette avec ses portions et le repas, montre sa photo, son temps et ses portions', () => {
    show();
    const link = screen.getByRole('link', { name: /Repas du mercredi/ });
    expect(link).toHaveAttribute('href', '/kitchen/recipes/dish?source=recipes_catalog&servings=4&meal=meal');
    expect(link).toHaveTextContent('Dîner · 30 min');
    expect(link).toHaveTextContent('4 portions');
    expect(link.querySelector('img')).toHaveAttribute('src', '/photos/dish.jpg');
  });

  test('un reste ouvre la recette de son repas, sans le lier ; un reste d’une autre semaine n’ouvre rien', () => {
    const orphan: MenuEntryView = { ...rest, id: 'orphan', day_of_week: 3, meal_type: 'dinner', recipe_name: 'Reste lointain', leftover_of: 'elsewhere' };
    weekEntries = { [WEEK]: [meal, rest, orphan] };
    show(`/kitchen/meal-planning?week=${WEEK}&day=2026-12-03`);
    const link = screen.getByRole('link', { name: /Reste : Repas du mercredi/ });
    expect(link).toHaveAttribute('href', '/kitchen/recipes/dish?source=recipes_catalog&servings=2');
    expect(link).toHaveTextContent('Reste du mercredi · dîner');
    expect(screen.queryByRole('link', { name: /Reste lointain/ })).not.toBeInTheDocument();
    expect(screen.getByText('Reste d’un repas d’une autre semaine')).toBeInTheDocument();
  });

  test('sa feuille efface un refus ancien, change les portions dans leurs bornes et dit un refus en elle-même', () => {
    weekEntries = { [WEEK]: [meal, rest] };
    const { rerender } = show();
    fireEvent.click(more('Repas du mercredi'));
    expect(edit.clearError).toHaveBeenCalled();
    const dialog = sheet();
    expect(dialog).toHaveAttribute('aria-label', 'Repas du mercredi');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Une portion de plus pour Repas du mercredi' }));
    expect(edit.setServings).toHaveBeenCalledWith(meal, 5);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Une portion de moins pour Repas du mercredi' }));
    expect(edit.setServings).toHaveBeenLastCalledWith(meal, 3);
    // Deux portions sont prévues en restes : le repas ne descend pas en dessous.
    weekEntries = { [WEEK]: [{ ...meal, servings: 2 }, rest] };
    edit.error = 'Ce repas a changé entre-temps : le menu a été relu.';
    rerender(tree());
    const less = within(sheet()).getByRole('button', { name: 'Une portion de moins pour Repas du mercredi' });
    expect(less).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(less);
    expect(edit.setServings).toHaveBeenCalledTimes(2);
    expect(within(sheet()).getByRole('alert')).toHaveTextContent('Ce repas a changé entre-temps');
  });

  test('pendant une modification, les commandes de tous les repas attendent', () => {
    edit.busyId = 'other';
    show();
    const button = more('Repas du mercredi');
    expect(button).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(button);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('cuisinée une fois, puis annulée : le focus passe d’un bouton à l’autre', async () => {
    const { rerender } = show();
    fireEvent.click(more('Repas du mercredi'));
    cookState.cook.mockImplementationOnce(async () => { cookState.status = 'cooked'; });
    fireEvent.click(within(sheet()).getByRole('button', { name: 'Marquer Repas du mercredi comme cuisinée' }));
    expect(cookState.cook).toHaveBeenCalled();
    rerender(tree());
    const undo = within(sheet()).getByRole('button', { name: 'Annuler : Repas du mercredi n’est pas cuisinée' });
    await waitFor(() => expect(undo).toHaveFocus());
    expect(screen.getByRole('link', { name: /Repas du mercredi/ })).toHaveTextContent('Cuisinée');
    cookState.undo.mockImplementationOnce(async () => { cookState.status = 'idle'; });
    fireEvent.click(undo);
    expect(cookState.undo).toHaveBeenCalled();
    rerender(tree());
    await waitFor(() => expect(within(sheet()).getByRole('button', { name: 'Marquer Repas du mercredi comme cuisinée' })).toHaveFocus());
  });

  test('un reste ne se cuisine pas et ne prévoit pas d’autres restes', () => {
    weekEntries = { [WEEK]: [meal, rest] };
    show(`/kitchen/meal-planning?week=${WEEK}&day=2026-12-03`);
    fireEvent.click(more('Reste : Repas du mercredi'));
    expect(within(sheet()).queryByRole('button', { name: /comme cuisinée/ })).not.toBeInTheDocument();
    expect(within(sheet()).queryByRole('button', { name: 'Prévoir des restes…' })).not.toBeInTheDocument();
    expect(within(sheet()).getByRole('link', { name: 'Voir la recette' })).toHaveAttribute('href', '/kitchen/recipes/dish?source=recipes_catalog&servings=2');
  });
});

describe('déplacer, prévoir des restes, retirer', () => {
  test('« Déplacer… » ferme la feuille du repas, puis déplace au créneau choisi ; le focus va à « Annuler »', async () => {
    edit.move.mockImplementationOnce(async () => {
      edit.lastChange = { commandId: 'command-1', message: '« Repas du mercredi » déplacé à vendredi · dîner.', undone: false };
      return true;
    });
    show();
    fireEvent.click(more('Repas du mercredi'));
    fireEvent.click(within(sheet()).getByRole('button', { name: 'Déplacer…' }));
    expect(edit.clearError).toHaveBeenCalledTimes(2);
    expect(sheet()).toHaveAttribute('aria-label', 'Déplacer « Repas du mercredi »');
    expect(within(sheet()).getByRole('status')).toHaveTextContent('C’est sa place actuelle : choisis un autre créneau.');
    expect(within(sheet()).getByRole('button', { name: 'Déplacer' })).toBeDisabled();
    fireEvent.click(within(sheet()).getByRole('radio', { name: 'Vendredi' }));
    expect(within(sheet()).getByRole('status')).toHaveTextContent('Créneau libre.');
    fireEvent.click(within(sheet()).getByRole('button', { name: 'Déplacer' }));
    await waitFor(() => expect(edit.move).toHaveBeenCalledWith(meal, WEEK, { day_of_week: 4, meal_type: 'dinner' }, null));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(screen.getByRole('button', { name: 'Annuler : « Repas du mercredi » déplacé à vendredi · dîner.' })).toHaveFocus());
  });

  test('un créneau occupé échange les deux repas ; Échap rend le focus à « … »', async () => {
    weekEntries = { [WEEK]: [meal, friday] };
    show();
    fireEvent.click(more('Repas du mercredi'));
    fireEvent.click(within(sheet()).getByRole('button', { name: 'Déplacer…' }));
    fireEvent.click(within(sheet()).getByRole('radio', { name: 'Vendredi' }));
    expect(within(sheet()).getByRole('status')).toHaveTextContent('Créneau occupé par « Repas du vendredi » : les deux repas seront échangés.');
    expect(within(sheet()).getByRole('button', { name: 'Échanger avec « Repas du vendredi »' })).toBeEnabled();
    fireEvent.keyDown(sheet(), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(more('Repas du mercredi')).toHaveFocus();
    expect(edit.move).not.toHaveBeenCalled();
  });

  test('un refus se lit dans la feuille, puis la confirmation repart du repas relu', async () => {
    const { rerender } = show();
    fireEvent.click(more('Repas du mercredi'));
    fireEvent.click(within(sheet()).getByRole('button', { name: 'Déplacer…' }));
    edit.move.mockImplementationOnce(async () => { edit.error = 'Ce repas a changé entre-temps : le menu a été relu.'; return false; });
    fireEvent.click(within(sheet()).getByRole('radio', { name: 'Vendredi' }));
    fireEvent.click(within(sheet()).getByRole('button', { name: 'Déplacer' }));
    await waitFor(() => expect(edit.move).toHaveBeenCalledTimes(1));
    weekEntries = { [WEEK]: [{ ...meal, version: 2 }] };
    rerender(tree());
    expect(within(sheet()).getByRole('alert')).toHaveTextContent('Ce repas a changé entre-temps');
    fireEvent.click(within(sheet()).getByRole('button', { name: 'Déplacer' }));
    await waitFor(() => expect(edit.move).toHaveBeenLastCalledWith({ ...meal, version: 2 }, WEEK, { day_of_week: 4, meal_type: 'dinner' }, null));
  });

  test('la feuille se ferme quand son repas quitte la semaine affichée', async () => {
    weekEntries = { [WEEK]: [meal], '2026-12-07': [] };
    show();
    fireEvent.click(more('Repas du mercredi'));
    fireEvent.click(within(sheet()).getByRole('button', { name: 'Déplacer…' }));
    fireEvent.click(screen.getByRole('button', { name: 'Semaine suivante' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(edit.move).not.toHaveBeenCalled();
  });

  test('« Prévoir des restes… » : un créneau libre après le repas et des portions dans la limite de ce qu’il laisse', async () => {
    show();
    fireEvent.click(more('Repas du mercredi'));
    fireEvent.click(within(sheet()).getByRole('button', { name: 'Prévoir des restes…' }));
    expect(sheet()).toHaveAttribute('aria-label', 'Prévoir des restes de « Repas du mercredi »');
    const when = within(sheet()).getByRole('combobox', { name: 'Quand' });
    expect(when).toHaveDisplayValue('Mercredi · collation');
    fireEvent.change(when, { target: { value: within(sheet()).getByRole('option', { name: 'Jeudi · déjeuner' }).getAttribute('value') } });
    expect(within(sheet()).getByRole('group', { name: 'Portions du reste, au plus 4' })).toHaveTextContent('2 portions');
    fireEvent.click(within(sheet()).getByRole('button', { name: 'Une portion de plus' }));
    fireEvent.click(within(sheet()).getByRole('button', { name: 'Une portion de plus' }));
    expect(within(sheet()).getByRole('button', { name: 'Une portion de plus' })).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(within(sheet()).getByRole('button', { name: 'Prévoir ce reste' }));
    await waitFor(() => expect(edit.addLeftover).toHaveBeenCalledWith(meal, WEEK, { day_of_week: 3, meal_type: 'lunch' }, 4));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  test('toutes les portions déjà en restes : la feuille le dit et ne propose rien', () => {
    const second: MenuEntryView = { ...rest, id: 'rest-2', day_of_week: 4, servings: 2 };
    weekEntries = { [WEEK]: [{ ...meal, servings: 4 }, rest, second] };
    show();
    fireEvent.click(more('Repas du mercredi'));
    // Plus aucune portion : l'action n'est pas offerte depuis la carte.
    expect(within(sheet()).queryByRole('button', { name: 'Prévoir des restes…' })).not.toBeInTheDocument();
  });

  test('« Retirer du menu » retire le repas ; la carte partie, le focus va à « Annuler »', async () => {
    edit.remove.mockImplementationOnce(async () => {
      edit.lastChange = { commandId: 'command-3', message: '« Repas du mercredi » retiré du menu.', undone: false };
      return true;
    });
    show();
    fireEvent.click(more('Repas du mercredi'));
    fireEvent.click(within(sheet()).getByRole('button', { name: 'Retirer du menu' }));
    await waitFor(() => expect(edit.remove).toHaveBeenCalledWith(meal));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Annuler : « Repas du mercredi » retiré du menu.' })).toHaveFocus());
  });
});

describe('les messages fixés en bas', () => {
  test('une modification confirmée est annoncée avec « Annuler » ; après l’annulation, le focus va à « Fermer le message »', async () => {
    edit.lastChange = { commandId: 'command-1', message: '« Repas du mercredi » : 5 portions.', undone: false };
    const { rerender } = show();
    expect(screen.getByText('« Repas du mercredi » : 5 portions.').closest('[role="status"]')).not.toBeNull();
    edit.undoLast.mockImplementationOnce(async () => { edit.lastChange = { commandId: 'command-1', message: 'Modification annulée : le menu est revenu comme avant.', undone: true }; return true; });
    fireEvent.click(screen.getByRole('button', { name: 'Annuler : « Repas du mercredi » : 5 portions.' }));
    await waitFor(() => expect(edit.undoLast).toHaveBeenCalled());
    rerender(tree());
    await waitFor(() => expect(screen.getByRole('button', { name: 'Fermer le message' })).toHaveFocus());
    expect(screen.queryByRole('button', { name: /^Annuler/ })).not.toBeInTheDocument();
  });

  test('« Annuler » attend la fin d’une modification ; un refus est une alerte ; « Fermer le message » efface tout', () => {
    edit.lastChange = { commandId: 'command-1', message: '« Repas du mercredi » : 5 portions.', undone: false };
    edit.error = 'Ce repas a changé entre-temps : le menu a été relu.';
    edit.busyId = 'meal';
    show();
    const undo = screen.getByRole('button', { name: 'Annuler : « Repas du mercredi » : 5 portions.' });
    expect(undo).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(undo);
    expect(edit.undoLast).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('Ce repas a changé entre-temps');
    fireEvent.click(screen.getByRole('button', { name: 'Fermer le message' }));
    expect(edit.dismiss).toHaveBeenCalled();
  });

  test('les repas ajoutés par une proposition sont annoncés ici avec « Annuler », une seule fois', async () => {
    const notice = { commandId: 'command-7', message: '2 repas ajoutés au menu de la semaine du 30 nov. → 6 déc.', undone: false };
    show({ pathname: '/kitchen/meal-planning', search: `?week=${WEEK}`, state: { menuNotice: notice } });
    expect(useMenuEdit).toHaveBeenCalledWith(notice);
    await waitFor(() => expect(screen.getByLabelText('Adresse')).toHaveTextContent(`/kitchen/meal-planning?week=${WEEK}`));
  });
});

describe('ajouter une recette', () => {
  test('cherche dans la bibliothèque et ajoute au créneau ; la feuille fermée, le focus va au créneau', async () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter une recette — Mercredi petit-déjeuner' }));
    expect(sheet()).toHaveAttribute('aria-label', 'Ajouter une recette — Mercredi petit-déjeuner');
    const search = within(sheet()).getByRole('searchbox', { name: 'Rechercher une recette' });
    expect(search).toHaveFocus();
    fireEvent.change(search, { target: { value: 'soupe' } });
    // La recherche part après une pause dans la frappe : la liste se resserre alors sur la soupe.
    await waitFor(() => expect(within(sheet()).queryByRole('option', { name: /Repas du mercredi/ })).not.toBeInTheDocument(), { timeout: 2000 });
    const option = within(sheet()).getByRole('option', { name: /Soupe de saison/ });
    expect(option).toHaveTextContent('5 min · 2 parts');
    fireEvent.click(option);
    await waitFor(() => expect(addEntry.mutateAsync).toHaveBeenCalledWith({ recipe_id: 'soup', day_of_week: 2, meal_type: 'breakfast' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByRole('group', { name: 'Mercredi — Petit-déjeuner' })).toHaveFocus();
  });

  test('fermée sans choix, la feuille rend le focus au bouton qui l’a ouverte ; rien ne correspond, l’import est proposé', async () => {
    show();
    const opener = screen.getByRole('button', { name: 'Ajouter une recette — Mercredi déjeuner' });
    opener.focus();
    fireEvent.click(opener);
    fireEvent.change(within(sheet()).getByRole('searchbox'), { target: { value: 'introuvable' } });
    expect(await within(sheet()).findByText('Aucune recette ne correspond à ta recherche.', undefined, { timeout: 2000 })).toBeInTheDocument();
    expect(within(sheet()).getByRole('link', { name: 'Importer une recette' })).toHaveAttribute('href', '/kitchen/recipes?tab=import');
    fireEvent.keyDown(sheet(), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(opener).toHaveFocus();
    expect(addEntry.mutateAsync).not.toHaveBeenCalled();
  });

  test('venue d’une recette (`?recipe_name=`), la page le dit et la recherche part de son nom', async () => {
    show(`/kitchen/meal-planning?week=${WEEK}&recipe_name=Soupe`);
    expect(screen.getByText('Choisis un créneau pour « Soupe », puis confirme la recette.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter une recette — Mercredi collation' }));
    expect(within(sheet()).getByRole('searchbox')).toHaveValue('Soupe');
    expect(await within(sheet()).findByRole('option', { name: /Soupe de saison/ }, { timeout: 2000 })).toBeInTheDocument();
  });

  test('une recherche refusée le dit dans la feuille', async () => {
    searchRecipes.mockRejectedValueOnce(new Error('Recherche impossible. Réessaie.'));
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter une recette — Mercredi collation' }));
    expect(await within(sheet()).findByRole('alert')).toHaveTextContent('Recherche impossible. Réessaie.');
  });
});

describe('les outils de la semaine', () => {
  test('« Demander à l’assistant » lui confie la semaine affichée', () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Demander à l’assistant' }));
    expect(ask).toHaveBeenCalledWith('Aide-moi à planifier mes repas de la semaine du 30 nov. → 6 déc.. Tu peux ajouter des recettes à mon menu directement.');
  });

  test('copier et le calendrier n’apparaissent que si la semaine a des repas', () => {
    weekEntries = { [WEEK]: [] };
    show();
    expect(screen.queryByRole('button', { name: 'Copier vers une autre semaine' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ajouter au calendrier' })).not.toBeInTheDocument();
    expect(screen.getByText('Aucun repas prévu cette semaine : touche un créneau pour choisir une recette, ou laisse-toi proposer la semaine.')).toBeInTheDocument();
  });

  test('une copie confirmée ouvre la semaine où elle est allée, où « Annuler » la reprend', async () => {
    weekEntries = { [WEEK]: [meal], '2026-12-07': [] };
    edit.copyWeek.mockImplementationOnce(async () => {
      edit.lastChange = { commandId: 'command-5', message: '1 repas copié vers la semaine du 7 → 13 déc.', undone: false };
      return true;
    });
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Copier vers une autre semaine' }));
    expect(edit.clearError).toHaveBeenCalled();
    expect(within(sheet()).getByRole('combobox', { name: 'Vers' })).toHaveDisplayValue('Semaine du 7 → 13 déc. (semaine suivante)');
    expect(within(sheet()).getByRole('status')).toHaveTextContent(/1 repas/);
    fireEvent.click(within(sheet()).getByRole('button', { name: 'Copier 1 repas' }));
    await waitFor(() => expect(edit.copyWeek).toHaveBeenCalledWith('2026-12-07', expect.objectContaining({ copied: 1 })));
    await waitFor(() => expect(screen.getByLabelText('Adresse')).toHaveTextContent('week=2026-12-07'));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(screen.getByRole('button', { name: 'Annuler : 1 repas copié vers la semaine du 7 → 13 déc.' })).toHaveFocus());
  });

  test('les repas déjà prévus là-bas sont listés, gardés ou remplacés ; un refus reste sur la semaine, la feuille ouverte', async () => {
    weekEntries = { [WEEK]: [meal], '2026-12-07': [{ ...friday, id: 'there', day_of_week: 2, recipe_name: 'Déjà là' }] };
    edit.copyWeek.mockImplementationOnce(async () => { edit.error = 'La semaine choisie a changé entre-temps : la copie a été recalculée. Vérifie-la, puis recommence.'; return false; });
    const { rerender } = show();
    fireEvent.click(screen.getByRole('button', { name: 'Copier vers une autre semaine' }));
    expect(within(sheet()).getByRole('list', { name: 'Déjà prévu cette semaine-là' })).toHaveTextContent('Déjà là');
    expect(within(sheet()).getByRole('radio', { name: 'Garder les repas déjà prévus' })).toBeChecked();
    fireEvent.click(within(sheet()).getByRole('radio', { name: 'Les remplacer' }));
    expect(within(sheet()).getByText(/Un repas remplacé emporte ses restes/)).toBeInTheDocument();
    fireEvent.click(within(sheet()).getByRole('button', { name: /^Copier 1 repas/ }));
    await waitFor(() => expect(edit.copyWeek).toHaveBeenCalledWith('2026-12-07', expect.objectContaining({ copied: 1 })));
    rerender(tree());
    expect(within(sheet()).getByRole('alert')).toHaveTextContent('La semaine choisie a changé');
    expect(screen.getByLabelText('Adresse')).toHaveTextContent(`week=${WEEK}`);
  });

  test('pendant une modification, la copie attend', () => {
    edit.busyId = 'meal';
    show();
    const copy = screen.getByRole('button', { name: 'Copier vers une autre semaine' });
    expect(copy).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(copy);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('« Ajouter au calendrier » donne la semaine en fichier .ics, et chaque export est annoncé', () => {
    jest.useFakeTimers();
    try {
      show();
      fireEvent.click(screen.getByRole('button', { name: 'Ajouter au calendrier' }));
      expect(downloadTextFile).toHaveBeenCalledWith('menus-semaine-2026-11-30.ics', expect.stringContaining('SUMMARY:Dîner : Repas du mercredi'), 'text/calendar');
      act(() => { jest.runAllTimers(); });
      const note = screen.getByText('Fichier « menus-semaine-2026-11-30.ics » prêt : ouvre-le pour ajouter 1 repas à ton calendrier.');
      expect(note).toHaveAttribute('role', 'status');
      fireEvent.click(screen.getByRole('button', { name: 'Ajouter au calendrier' }));
      expect(screen.queryByText(/^Fichier « menus-semaine/)).not.toBeInTheDocument();
      act(() => { jest.runAllTimers(); });
      expect(screen.getByText(/^Fichier « menus-semaine/)).toBeInTheDocument();
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('compléter la semaine', () => {
  test('« Compléter ma semaine » mène à la proposition tant que des déjeuners ou dîners restent à prévoir, et le bilan les compte', async () => {
    weekEntries = { [WEEK]: [meal, rest], '2026-11-16': [] };
    show();
    expect(screen.getByRole('link', { name: 'Compléter ma semaine' })).toHaveAttribute('href', `/kitchen/meal-planning/proposition?week=${WEEK}`);
    // Mercredi à dimanche : 10 déjeuners et dîners, dont 2 prévus.
    expect(screen.getByText('2 repas sur 10 prévus', { selector: '.sr-only' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Semaine précédente' }));
    fireEvent.click(screen.getByRole('button', { name: 'Semaine précédente' }));
    // Une semaine passée : rien à proposer ni à compter.
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Compléter ma semaine' })).not.toBeInTheDocument());
    expect(screen.queryByText(/repas sur/)).not.toBeInTheDocument();
  });
});

describe('chargement et erreur', () => {
  test('le chargement est annoncé', () => {
    menuState = { isLoading: true, isError: false };
    show();
    expect(screen.getByText('Chargement du menu…')).toHaveAttribute('role', 'status');
    expect(screen.queryByRole('link', { name: 'Compléter ma semaine' })).not.toBeInTheDocument();
  });

  test('un menu illisible se relit, et ne propose rien', () => {
    menuState = { isLoading: false, isError: true };
    show();
    expect(screen.getByRole('alert')).toHaveTextContent('Impossible de charger le menu pour cette semaine.');
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(refetch).toHaveBeenCalled();
    expect(screen.queryByRole('link', { name: 'Compléter ma semaine' })).not.toBeInTheDocument();
  });
});

describe('sur ordinateur', () => {
  beforeEach(() => { mockBoard = true; });
  const dataTransfer = () => ({ dropEffect: 'none', setData: jest.fn(), effectAllowed: 'move' });

  test('toute la semaine en grille ; un repas déposé sur un autre créneau fait le même déplacement que « Déplacer… »', async () => {
    weekEntries = { [WEEK]: [meal, friday] };
    edit.move.mockImplementationOnce(async () => {
      edit.lastChange = { commandId: 'command-4', message: '« Repas du mercredi » et « Repas du vendredi » échangés.', undone: false };
      return true;
    });
    const { rerender } = show();
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
    const board = screen.getByRole('group', { name: 'Menus de la semaine' });
    expect(within(board).getAllByRole('heading', { level: 2 })).toHaveLength(7);
    const card = more('Repas du mercredi').closest('[data-menu-entry]')!;
    fireEvent.dragStart(card, { dataTransfer: dataTransfer() });
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });
    const target = screen.getByRole('group', { name: 'Vendredi — Dîner' });
    expect(fireEvent.dragOver(target, { dataTransfer: dataTransfer() })).toBe(false);
    expect(within(target).getByText('Échanger avec « Repas du vendredi »')).toBeInTheDocument();
    fireEvent.drop(target, { dataTransfer: dataTransfer() });
    await waitFor(() => expect(edit.move).toHaveBeenCalledWith(meal, WEEK, { day_of_week: 4, meal_type: 'dinner' }, weekEntries[WEEK][1]));
    rerender(tree());
    await waitFor(() => expect(screen.getByRole('button', { name: 'Annuler : « Repas du mercredi » et « Repas du vendredi » échangés.' })).toHaveFocus());
  });

  test('le jour venu de l’accueil reçoit le focus sur la grille', () => {
    show(`/kitchen/meal-planning?week=${WEEK}&day=2026-12-04`);
    expect(screen.getByRole('region', { name: 'Vendredi' })).toHaveFocus();
  });
});

describe('la page', () => {
  test('la nouvelle interface charge ce nouvel écran ; l’actuelle garde le sien', async () => {
    const { unmount } = render(tree(undefined, <MenusPage />));
    expect(await screen.findByRole('tablist', { name: 'Jours de la semaine' })).toBeInTheDocument();
    unmount();
    mockUiV2 = false;
    render(tree(undefined, <MenusPage />));
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Courses de la semaine' })).toBeInTheDocument();
  });
});
