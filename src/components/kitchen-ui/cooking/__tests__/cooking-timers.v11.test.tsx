import type { ReactNode } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import CookingSessionPage from '@/pages/kitchen/CookingSessionPage';
import { patchCookingSession, readCookingSessions, startCookingSession } from '@/services/cookingSessions';
import { getStockCommandResult, previewRecipeStock } from '@/services/stockCommands';
import { kitchenAlarm } from '@/lib/kitchenAlarm';
import { OWNER, PREVIEW, RECIPE, SESSION, TIMER } from './fixtures';

jest.mock('motion-plus/react', () => ({ AnimateNumber: ({ children }: { children: ReactNode }) => <span>{children}</span> }));
jest.mock('sonner', () => ({ toast: Object.assign(jest.fn(), { error: jest.fn(), success: jest.fn() }) }));
// La feuille de vaul garde son animation dans jsdom : simulée, elle s'ouvre, se ferme à Échap et rend la main
// (onCloseAutoFocus) une fois refermée, comme la vraie.
jest.mock('../../KitchenSheet', () => {
  const { useEffect, useRef } = jest.requireActual<typeof import('react')>('react');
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
jest.mock('@/hooks/useAuthenticatedUser', () => ({ useAuthenticatedUser: () => ({ id: '00000000-0000-4000-8000-000000000001' }) }));
jest.mock('@/integrations/supabase/client', () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { user: { id: '00000000-0000-4000-8000-000000000001' } } } }) } } }));
jest.mock('@/lib/api', () => ({ ApiError: class extends Error { status: number; code: string; constructor(message: string, options: { status: number; code: string }) { super(message); this.status = options.status; this.code = options.code; } } }));
jest.mock('@/hooks/useProductSetting', () => ({ useProductSetting: () => ({ isLoading: false, isError: false, available: true, setting: null, save: jest.fn(), refetch: jest.fn() }) }));
jest.mock('@/services/stockCommands', () => ({ previewRecipeStock: jest.fn(), executeStockCommand: jest.fn(), getStockCommandResult: jest.fn(), pendingIntent: async () => null, finishIntent: jest.fn(), undoStockCommand: jest.fn() }));
let mockPendingFeedback: unknown = null;
jest.mock('@/services/recommendationsApi', () => ({ postRecipeFeedback: jest.fn(), pendingRecipeFeedback: () => mockPendingFeedback }));
jest.mock('@/lib/recipeSource', () => ({ fetchUnifiedRecipe: jest.fn(async () => ({ image_url: null })) }));

// L'écran se charge à la demande (lazy) : on le charge une fois avant les tests, pour que le premier
// n'attende pas sa compilation, plus lente que le délai de findBy sur une machine de CI chargée.
beforeAll(() => import('@/components/kitchen-ui/cooking/CookingScreen'), 30_000);

beforeEach(async () => {
  localStorage.clear(); jest.clearAllMocks(); mockUiV2 = true; mockPendingFeedback = null;
  Object.defineProperty(crypto, 'randomUUID', { configurable: true, value: () => SESSION });
  jest.mocked(previewRecipeStock).mockResolvedValue(PREVIEW);
  await startCookingSession(OWNER, { id: RECIPE, source: 'recipes' }, ['Mélanger', 'Cuire']);
});

async function show(id = SESSION) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[`/kitchen/cooking/${id}`]}>
        <Routes>
          <Route path="/kitchen/cooking/:sessionId" element={<CookingSessionPage />} />
          <Route path="/kitchen" element={<p>Écran Aujourd’hui</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  // Le mode cuisine se charge à la demande.
  await screen.findAllByRole('heading', { level: 1 });
  return view;
}
const session = () => readCookingSessions(OWNER)[0];
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
async function toSteps() { await show(); press('Commencer les étapes'); }

describe('les minuteurs', () => {
  let start: jest.SpyInstance, stop: jest.SpyInstance;
  beforeEach(() => { start = jest.spyOn(kitchenAlarm, 'start').mockImplementation(() => undefined); stop = jest.spyOn(kitchenAlarm, 'stop').mockImplementation(() => undefined); });
  afterEach(() => { jest.useRealTimers(); start.mockRestore(); stop.mockRestore(); });

  test('une durée de l’étape se lance d’un geste, jamais seule ; une fourchette prend la plus courte', async () => {
    localStorage.clear();
    await startCookingSession(OWNER, { id: RECIPE, source: 'recipes' }, ['Mélanger.', 'Cuire 20 à 25 minutes.']);
    await toSteps();
    expect(screen.queryByRole('button', { name: /^Démarrer \d/ })).toBeNull();
    expect((screen.getByLabelText('Durée du minuteur en minutes') as HTMLInputElement).value).toBe('5');
    press('Étape suivante');
    const proposed = screen.getByRole('button', { name: 'Démarrer 20 min' });
    expect(proposed).toHaveAccessibleDescription('20 à 25 minutes : le minuteur prend la durée la plus courte.');
    expect(session().timers).toEqual([]);
    fireEvent.click(proposed);
    expect(session().timers[0]).toMatchObject({ step: 1, duration_ms: 1_200_000 });
    expect(screen.getByText(/^Étape 2 · Cuire 20 à 25 minutes/)).toBeTruthy();
  });

  test('une autre durée se tape ; pause, reprise et retrait sont enregistrés', async () => {
    await toSteps();
    fireEvent.change(screen.getByLabelText('Durée du minuteur en minutes'), { target: { value: '12' } });
    press('Démarrer le minuteur');
    expect(session().timers[0].duration_ms).toBe(720_000);
    expect(screen.getByText('Son indisponible sur cet appareil : garde un œil sur le minuteur.')).toBeTruthy();
    press('Pause');
    expect(screen.getByRole('timer').textContent).toMatch(/^En pause · /);
    expect(session().timers[0].ends_at).toBeNull();
    press('Reprendre');
    expect(session().timers[0].ends_at).toEqual(expect.any(Number));
    press('Retirer le minuteur');
    expect(session().timers).toEqual([]);
  });

  test('la fin vue en direct sonne une fois ; « J’ai vu » l’enregistre et le focus passe au titre des minuteurs', async () => {
    jest.useFakeTimers({ now: 1_000_000 });
    await toSteps();
    fireEvent.change(screen.getByLabelText('Durée du minuteur en minutes'), { target: { value: '0,05' } });
    press('Démarrer le minuteur');
    act(() => { jest.advanceTimersByTime(4000); });
    expect(start).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('alert').textContent).toContain('Minuteur terminé');
    expect(document.querySelector('[data-timer-alarm="true"]')).not.toBeNull();
    press('J’ai vu');
    expect(stop).toHaveBeenCalled();
    expect(session().timers[0].acknowledged_at).toEqual(expect.any(Number));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Minuteur de cette étape' })).toHaveFocus();
    expect(document.querySelector('[data-timer-alarm="true"]')).toBeNull();
  });

  test('une fin trouvée au retour se rattrape sans son : « Terminé depuis 3 min » et la bannière', async () => {
    jest.useFakeTimers({ now: 1_000_000 });
    patchCookingSession(OWNER, SESSION, { state: 'in_progress', timers: [{ id: TIMER, step: 0, duration_ms: 60000, remaining_ms: 60000, ends_at: 1_000_000 - 180_000, label: 'Cuire' }] });
    await show();
    act(() => { jest.advanceTimersByTime(2000); });
    expect(screen.getByRole('timer').textContent).toBe('Terminé depuis 3 min');
    expect(screen.getByRole('alert').textContent).toContain('Étape 1 · Cuire');
    expect(screen.queryByRole('button', { name: 'Pause' })).toBeNull();
    expect(start).not.toHaveBeenCalled();
  });

  test('un toucher n’importe où autorise le son tant qu’il y a des minuteurs', async () => {
    const prime = jest.spyOn(kitchenAlarm, 'prime').mockImplementation(() => undefined);
    patchCookingSession(OWNER, SESSION, { state: 'in_progress', timers: [{ id: TIMER, step: 0, duration_ms: 600000, remaining_ms: 600000, ends_at: Date.now() + 300_000 }] });
    await show();
    fireEvent.click(screen.getByText('Mélanger'));
    expect(prime).toHaveBeenCalled();
    prime.mockRestore();
  });

  test('« J’ai vu » s’enregistre pendant la vérification d’une confirmation ; une cuisine abandonnée n’en montre aucun', async () => {
    patchCookingSession(OWNER, SESSION, { state: 'pending', timers: [{ id: TIMER, step: 1, duration_ms: 60000, remaining_ms: 60000, ends_at: Date.now() - 1000 }] });
    jest.mocked(getStockCommandResult).mockReturnValue(new Promise(() => undefined));
    const view = await show();
    press('J’ai vu');
    expect(session().timers[0].acknowledged_at).toEqual(expect.any(Number));
    view.unmount();
    patchCookingSession(OWNER, SESSION, { state: 'abandoned', timers: [{ id: TIMER, step: 1, duration_ms: 60000, remaining_ms: 60000, ends_at: Date.now() - 1000 }] });
    await show();
    expect(screen.queryByRole('region', { name: 'Minuteurs' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'J’ai vu' })).toBeNull();
  });
});

describe('l’écran allumé', () => {
  const lock = () => ({ released: false, release: jest.fn(async () => undefined), addEventListener: jest.fn() });
  const install = (request: jest.Mock) => Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request } });
  afterEach(() => { delete (navigator as { wakeLock?: unknown }).wakeLock; });

  test('les étapes le gardent allumé et le disent ; rien n’est demandé avant', async () => {
    const request = jest.fn().mockResolvedValue(lock()); install(request);
    await show();
    expect(request).not.toHaveBeenCalled();
    press('Commencer les étapes');
    expect(await screen.findByText('Écran maintenu allumé.')).toBeTruthy();
    expect(request).toHaveBeenCalledWith('screen');
  });

  test('un appareil sans cette possibilité le dit sans alerte ; un refus se redemande', async () => {
    const view = await show(); press('Commencer les étapes');
    expect(screen.getByText('L’écran peut s’éteindre : cet appareil ne permet pas de le garder allumé.')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
    view.unmount();
    const request = jest.fn().mockRejectedValueOnce(new Error('refusé')).mockResolvedValueOnce(lock()); install(request);
    localStorage.clear(); await startCookingSession(OWNER, { id: RECIPE, source: 'recipes' }, ['Mélanger']);
    await toSteps();
    expect(await screen.findByText('L’écran peut s’éteindre : le téléphone ne l’a pas permis, par exemple en mode économie d’énergie.')).toBeTruthy();
    press('Garder l’écran allumé');
    expect(await screen.findByText('Écran maintenu allumé.')).toBeTruthy();
  });
});
