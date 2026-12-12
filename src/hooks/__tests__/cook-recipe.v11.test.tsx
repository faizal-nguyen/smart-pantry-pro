// Retrait de l'ancienne interface (2026-12-12) : « Cuisinée » et son annulation n'étaient vérifiées qu'à travers
// l'ancienne carte des menus (menu-week.v10) ; les menus de la nouvelle simulent le crochet. On le teste seul.
import { act, renderHook } from '@testing-library/react';
import { toast } from 'sonner';
import { ApiError } from '@/lib/apiError';
import { cookRecipeWithStock, forgetMealCooking } from '@/lib/recipeActions';
import { undoStockCommand } from '@/services/stockCommands';
import { useCookRecipe, type CookedMealLink } from '../useCookRecipe';

jest.mock('sonner', () => ({ toast: Object.assign(jest.fn(), { error: jest.fn() }) }));
jest.mock('@/lib/recipeActions', () => ({ cookRecipeWithStock: jest.fn(), forgetMealCooking: jest.fn() }));
jest.mock('@/services/stockCommands', () => ({ undoStockCommand: jest.fn() }));
const cookCommand = jest.mocked(cookRecipeWithStock);
const forget = jest.mocked(forgetMealCooking);
const undoCommand = jest.mocked(undoStockCommand);
const toastError = jest.mocked(toast.error);

const RECIPE = { id: 'r1', name: 'Soupe de saison' };
const OUTCOME = { commandId: 'cmd-1', title: 'Repas enregistré', details: ['2 lots utilisés.'] };
const meal = (cookedCommandId: string | null, refresh = jest.fn().mockResolvedValue(undefined)): CookedMealLink => ({ id: 'm1', version: 3, cookedCommandId, refresh });

beforeEach(() => {
  jest.clearAllMocks();
  cookCommand.mockResolvedValue(OUTCOME as Awaited<ReturnType<typeof cookRecipeWithStock>>);
  forget.mockResolvedValue(undefined);
  undoCommand.mockResolvedValue(undefined as never);
});
afterEach(() => jest.useRealTimers());

test('sans repas prévu : une seule cuisson, dite avec ce que le stock a donné, puis annulable', async () => {
  const { result } = renderHook(() => useCookRecipe(RECIPE));
  await act(async () => { await result.current.cook(); });
  expect(cookCommand).toHaveBeenCalledWith(RECIPE, null);
  expect(result.current.status).toBe('cooked');
  expect(toast).toHaveBeenCalledWith('Repas enregistré', { description: 'Recette : Soupe de saison 2 lots utilisés.' });
  await act(async () => { await result.current.cook(); });
  expect(cookCommand).toHaveBeenCalledTimes(1);
  await act(async () => { await result.current.undo(); });
  expect(undoCommand).toHaveBeenCalledWith('cmd-1');
  expect(result.current.status).toBe('idle');
});

test('une annulation refusée garde la cuisson et le dit', async () => {
  const { result } = renderHook(() => useCookRecipe(RECIPE));
  await act(async () => { await result.current.cook(); });
  undoCommand.mockRejectedValueOnce(new Error('Le stock a changé depuis.'));
  await act(async () => { await result.current.undo(); });
  expect(result.current.status).toBe('cooked');
  expect(toastError).toHaveBeenCalledWith('Annulation impossible', { description: 'Le stock a changé depuis.' });
});

test('un repas prévu reste occupé jusqu’à ce que le menu montre la cuisson', async () => {
  let link = meal(null);
  const { result, rerender } = renderHook(() => useCookRecipe(RECIPE, link));
  await act(async () => { await result.current.cook(); });
  expect(cookCommand).toHaveBeenCalledWith(RECIPE, { id: 'm1', version: 3 });
  expect(link.refresh).toHaveBeenCalled();
  // Le menu n'a pas encore été relu : jamais « cuisiner » une seconde fois.
  expect(result.current.status).toBe('cooking');
  link = meal('cmd-1');
  rerender();
  expect(result.current.status).toBe('cooked');
});

test('passé le délai, un menu qui ne s’est pas relu montre ce qu’il a lu en dernier', async () => {
  jest.useFakeTimers();
  const link = meal(null);
  const { result } = renderHook(() => useCookRecipe(RECIPE, link));
  await act(async () => { await result.current.cook(); });
  expect(result.current.status).toBe('cooking');
  act(() => { jest.advanceTimersByTime(3_000); });
  expect(result.current.status).toBe('idle');
});

test('un repas cuisiné ailleurs s’annule par sa commande enregistrée, puis attend que le menu le dise', async () => {
  let link = meal('cmd-ailleurs');
  const { result, rerender } = renderHook(() => useCookRecipe(RECIPE, link));
  expect(result.current.status).toBe('cooked');
  await act(async () => { await result.current.undo(); });
  expect(undoCommand).toHaveBeenCalledWith('cmd-ailleurs');
  expect(forget).toHaveBeenCalledWith('m1', 'cmd-ailleurs');
  expect(result.current.status).toBe('undoing');
  link = meal(null);
  rerender();
  expect(result.current.status).toBe('idle');
});

test('un refus parce que le menu a changé relit le menu et dit pourquoi', async () => {
  const link = meal(null);
  cookCommand.mockRejectedValueOnce(new ApiError('Ce repas a déjà été cuisiné.', { status: 409, code: 'ALREADY_COOKED' }));
  const { result } = renderHook(() => useCookRecipe(RECIPE, link));
  await act(async () => { await result.current.cook(); });
  expect(link.refresh).toHaveBeenCalled();
  expect(result.current.status).toBe('idle');
  expect(toastError).toHaveBeenCalledWith('Action impossible', { description: 'Ce repas a déjà été cuisiné.' });
});

test('un repas retiré du menu entre-temps le dit, après relecture', async () => {
  const link = meal(null);
  cookCommand.mockRejectedValueOnce(new ApiError('not found', { status: 404, code: 'ITEM_NOT_FOUND' }));
  const { result } = renderHook(() => useCookRecipe(RECIPE, link));
  await act(async () => { await result.current.cook(); });
  expect(link.refresh).toHaveBeenCalled();
  expect(toastError).toHaveBeenCalledWith('Action impossible', { description: 'Ce repas n’est plus au menu : le menu a été relu.' });
});

test('sans recette, rien ne se cuisine', async () => {
  const { result } = renderHook(() => useCookRecipe(null));
  await act(async () => { await result.current.cook(); });
  expect(cookCommand).not.toHaveBeenCalled();
});
