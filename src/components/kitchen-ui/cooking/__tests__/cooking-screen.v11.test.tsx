import type { ReactNode } from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import CookingSessionPage from '@/pages/kitchen/CookingSessionPage';
import { patchCookingSession, readCookingSessions, startCookingSession } from '@/services/cookingSessions';
import { executeStockCommand, getStockCommandResult, previewRecipeStock, undoStockCommand } from '@/services/stockCommands';
import { postRecipeFeedback } from '@/services/recommendationsApi';
import { ApiError } from '@/lib/api';
import { OPEN_TASK_HELP_EVENT, type OpenTaskHelpDetail } from '@/lib/taskHelp';
import { filledSteps, stepPosition, swipeStep } from '../cookingLook';
import { CONFIRMED, OWNER, PREVIEW, RECIPE, SESSION, TIMER } from './fixtures';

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
/** « Terminer » ignore un appui tout juste après son apparition (double appui) : le temps passe avant de le toucher. */
function finish() {
  const later = Date.now() + 1000;
  const clock = jest.spyOn(Date, 'now').mockReturnValue(later);
  try { fireEvent.click(screen.getByRole('button', { name: 'Terminer : vérifier les ingrédients' })); } finally { clock.mockRestore(); }
}
async function toSteps() { await show(); press('Commencer les étapes'); }
async function toReview() {
  await toSteps(); press('Étape suivante'); finish();
  await waitFor(() => expect(screen.getByRole('button', { name: 'Retirer du stock' })).toBeEnabled());
}

describe('la bascule de la page', () => {
  test('la nouvelle interface ouvre le mode cuisine plein écran ; l’actuelle garde son écran', async () => {
    await show();
    expect(screen.getByRole('button', { name: 'Aide' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Fermer : revenir à la recette' }).getAttribute('href')).toContain(RECIPE);
    mockUiV2 = false;
    const old = render(<MemoryRouter initialEntries={[`/kitchen/cooking/${SESSION}`]}><Routes><Route path="/kitchen/cooking/:sessionId" element={<CookingSessionPage />} /></Routes></MemoryRouter>);
    expect(within(old.container).getByRole('link', { name: 'Voir la recette' })).toBeTruthy();
    expect(within(old.container).queryByRole('button', { name: 'Aide' })).toBeNull();
  });

  test('une session absente de l’appareil : « Session indisponible », dite en alerte, et le retour à Aujourd’hui', async () => {
    await show('40000000-0000-4000-8000-000000000999');
    expect(screen.getByRole('heading', { name: 'Session indisponible' })).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toBe('Cette progression n’est pas accessible sur cet appareil et ce compte.');
    fireEvent.click(screen.getByRole('link', { name: 'Aujourd’hui' }));
    expect(screen.getByText('Écran Aujourd’hui')).toBeTruthy();
  });
});

describe('avant de commencer', () => {
  test('le nom, l’état, les ingrédients pour les portions, et rien ne quitte le stock', async () => {
    await show();
    expect(screen.getByRole('heading', { level: 1, name: 'Pain' })).toBeTruthy();
    expect(screen.getByText('Prête à commencer')).toHaveAttribute('role', 'status');
    expect(screen.getByText(/^2 étapes\. Progression conservée sur cet appareil\. Le stock change seulement après confirmation\.$/)).toBeTruthy();
    const list = within(screen.getByRole('region', { name: 'Ingrédients' })).getByRole('list');
    expect(within(list).getAllByRole('listitem').map(item => item.textContent)).toEqual(['Farine, 200 g']);
    expect(executeStockCommand).not.toHaveBeenCalled();
  });

  test('les portions vont de 1 à 100, changent les quantités et remettent à zéro choix et corrections', async () => {
    patchCookingSession(OWNER, SESSION, { adjustments: [{ ingredient_index: 0, quantity: 50, unit: 'g' }], outside_inventory: [0] });
    await show();
    press('Une portion de plus');
    expect(session()).toMatchObject({ servings: 5, adjustments: [], outside_inventory: [] });
    expect(within(screen.getByRole('region', { name: 'Ingrédients' })).getByRole('listitem').textContent).toBe('Farine, 250 g');
    act(() => { patchCookingSession(OWNER, SESSION, { servings: 1 }); });
    expect(screen.getByRole('button', { name: 'Une portion de moins' })).toBeDisabled();
    act(() => { patchCookingSession(OWNER, SESSION, { servings: 100 }); });
    expect(screen.getByRole('button', { name: 'Une portion de plus' })).toBeDisabled();
  });
});

describe('les étapes', () => {
  test('une étape à la fois : le focus va sur « Étape N sur M », la progression reste après un retour', async () => {
    const view = await show();
    press('Commencer les étapes');
    expect(screen.getByRole('heading', { name: 'Étape 1 sur 2' })).toHaveFocus();
    expect(screen.getByText('Mélanger')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Étape précédente' })).toBeDisabled();
    press('Étape suivante');
    expect(screen.getByRole('heading', { name: 'Étape 2 sur 2' })).toHaveFocus();
    expect(screen.queryByRole('button', { name: 'Étape suivante' })).toBeNull();
    view.unmount(); await show();
    expect(screen.getByRole('heading', { name: 'Étape 2 sur 2' })).toHaveFocus();
    press('Étape précédente');
    expect(screen.getByRole('heading', { name: 'Étape 1 sur 2' })).toHaveFocus();
  });

  test('un double appui sur « Étape suivante » ne saute pas la dernière étape : « Terminer » attend un vrai appui', async () => {
    await toSteps(); press('Étape suivante');
    press('Terminer : vérifier les ingrédients');
    expect(session().state).toBe('in_progress');
    expect(screen.getByRole('heading', { name: 'Étape 2 sur 2' })).toBeTruthy();
    finish();
    expect(session().state).toBe('review');
  });

  test('« Terminer » mène à la vérification des ingrédients, dont le titre prend le focus', async () => {
    await toSteps(); press('Étape suivante');
    finish();
    expect(session().state).toBe('review');
    expect(screen.getByRole('heading', { name: 'Ce que tu as utilisé' })).toHaveFocus();
  });

  test('une recette sans étapes en montre une, avec le texte de l’écran actuel', async () => {
    localStorage.clear(); await startCookingSession(OWNER, { id: RECIPE, source: 'recipes' }, []);
    await toSteps();
    expect(screen.getByRole('heading', { name: 'Étape 1 sur 1' })).toBeTruthy();
    expect(screen.getByText('Prépare le repas puis vérifie les ingrédients réellement utilisés.')).toBeTruthy();
  });

  test('les ingrédients que l’étape nomme, pour les portions choisies ; tous restent dans un volet avec les portions', async () => {
    localStorage.clear();
    jest.mocked(previewRecipeStock).mockResolvedValue({ ...PREVIEW, recipe: { ...PREVIEW.recipe, ingredients: [{ ingredient_name: 'Farine', quantity: 200, unit: 'g' }, { ingredient_name: 'Lait', quantity: 0.25, unit: 'l' }] } });
    await startCookingSession(OWNER, { id: RECIPE, source: 'recipes' }, ['Mélanger la farine et le lait.', 'Cuire.']);
    await toSteps();
    const used = screen.getByRole('list', { name: 'Dans cette étape' });
    expect(within(used).getAllByRole('listitem').map(item => item.textContent)).toEqual(['Farine, 200 g', 'Lait, 0,25 l']);
    expect(screen.getByText('Quantités pour toute la recette (4 portions).')).toBeTruthy();
    const all = screen.getByText('Tous les ingrédients (2)').closest('details')!;
    all.open = true; fireEvent(all, new Event('toggle'));
    press('Une portion de plus');
    expect(within(screen.getByRole('list', { name: 'Dans cette étape' })).getAllByRole('listitem')[0].textContent).toBe('Farine, 250 g');
    press('Étape suivante');
    // L'étape quittée glisse hors de l'écran avant de disparaître.
    await waitFor(() => expect(screen.queryByRole('list', { name: 'Dans cette étape' })).toBeNull());
  });

  test('le glissement change d’étape dans les bornes, sans jamais terminer ; la barre de progression suit l’état', () => {
    expect(swipeStep(-90, 0, 0, 3)).toBe(1);
    expect(swipeStep(-10, -800, 1, 3)).toBe(1);
    expect(swipeStep(-90, 0, 2, 3)).toBe(0);
    expect(swipeStep(90, 0, 0, 3)).toBe(0);
    expect(swipeStep(90, 0, 2, 3)).toBe(-1);
    expect(swipeStep(30, 100, 1, 3)).toBe(0);
    expect(stepPosition({ step: 0, steps: [] })).toEqual({ number: 1, total: 1 });
    expect(filledSteps({ state: 'prepared', step: 0, steps: ['a', 'b'] })).toBe(0);
    expect(filledSteps({ state: 'in_progress', step: 0, steps: ['a', 'b'] })).toBe(1);
    expect(filledSteps({ state: 'review', step: 0, steps: ['a', 'b'] })).toBe(2);
  });
});

describe('l’aide et l’abandon', () => {
  test('« Aide » ouvre l’aide de la barre de l’app, en lui confiant le bouton pour y rendre le focus', async () => {
    const opened = jest.fn();
    const listen = (event: Event) => opened((event as CustomEvent<OpenTaskHelpDetail>).detail.opener);
    window.addEventListener(OPEN_TASK_HELP_EVENT, listen);
    await toSteps();
    press('Aide');
    expect(opened).toHaveBeenCalledWith(screen.getByRole('button', { name: 'Aide' }));
    window.removeEventListener(OPEN_TASK_HELP_EVENT, listen);
  });

  test('l’abandon se confirme dans une feuille : « Continuer la cuisine » rend le focus, rien ne change', async () => {
    await toSteps();
    press('Abandonner cette cuisine');
    const sheet = screen.getByRole('dialog', { name: 'Abandonner cette cuisine ?' });
    expect(within(sheet).getByText('Aucun ingrédient ne sera déduit.')).toBeTruthy();
    fireEvent.click(within(sheet).getByRole('button', { name: 'Continuer la cuisine' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByRole('button', { name: 'Abandonner cette cuisine' })).toHaveFocus();
    expect(session().state).toBe('in_progress');
  });

  test('un abandon que l’appareil n’a pas pu enregistrer : la feuille se ferme, l’erreur est dite à l’écran', async () => {
    await toSteps();
    press('Abandonner cette cuisine');
    const write = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Stockage plein.'); });
    try { fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Confirmer l’abandon' })); } finally { write.mockRestore(); }
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByRole('alert').textContent).toBeTruthy();
    expect(session().state).toBe('in_progress');
  });

  test('« Confirmer l’abandon » : rien n’est déduit, la recette reste à un geste, plus d’abandon ni d’actions', async () => {
    await show();
    press('Abandonner cette cuisine');
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Confirmer l’abandon' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(session().state).toBe('abandoned');
    expect(screen.getByText('Cuisine abandonnée')).toHaveAttribute('role', 'status');
    expect(screen.getByRole('heading', { level: 1, name: 'Pain' })).toHaveFocus();
    expect(screen.getByRole('link', { name: 'Voir la recette' }).getAttribute('href')).toContain(RECIPE);
    expect(screen.queryByRole('button', { name: 'Abandonner cette cuisine' })).toBeNull();
    expect(executeStockCommand).not.toHaveBeenCalled();
  });
});

describe('la fin du repas', () => {
  test('confirmé : « Bon appétit ! » prend le focus, la carte du stock montre ce que la revue a retiré', async () => {
    jest.mocked(executeStockCommand).mockResolvedValue(CONFIRMED);
    await toReview();
    press('Retirer du stock');
    await screen.findByText('Le stock et le journal sont confirmés. Ce repas ne sera pas enregistré une deuxième fois.');
    expect(screen.getByRole('heading', { level: 1, name: /^Bon appétit !/ })).toHaveFocus();
    const card = screen.getByRole('region', { name: 'Retiré de ton stock' });
    expect(within(card).getByRole('listitem').textContent).toBe('Farine, 1 kg→il reste 0,8 kg');
    expect(within(card).getByText('D’après ta revue confirmée.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Voir mon stock' }).getAttribute('href')).toBe('/pantry/inventory');
    expect(screen.getByRole('link', { name: 'Mettre la recette en favori' }).getAttribute('href')).toContain(RECIPE);
    expect(screen.getByRole('link', { name: 'Terminer : revenir à Aujourd’hui' }).getAttribute('href')).toBe('/kitchen');
  });

  test('rouvert plus tard : pas de deuxième envoi, pas de carte inventée, rien à abandonner', async () => {
    jest.mocked(executeStockCommand).mockResolvedValue(CONFIRMED);
    await toReview();
    press('Retirer du stock');
    await screen.findByText('Bon appétit !');
    document.body.innerHTML = '';
    await show();
    expect(screen.getByText('Repas enregistré')).toHaveAttribute('role', 'status');
    expect(screen.queryByRole('region', { name: 'Retiré de ton stock' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Abandonner cette cuisine' })).toBeNull();
    expect(executeStockCommand).toHaveBeenCalledTimes(1);
  });

  test('« Annuler ce repas » défait la commande du stock puis abandonne la cuisine', async () => {
    jest.mocked(executeStockCommand).mockResolvedValue(CONFIRMED);
    jest.mocked(undoStockCommand).mockResolvedValue(undefined as never);
    await toReview();
    press('Retirer du stock');
    await screen.findByText('Bon appétit !');
    press('Annuler ce repas');
    await waitFor(() => expect(session().state).toBe('abandoned'));
    expect(undoStockCommand).toHaveBeenCalledWith(SESSION);
    expect(screen.getByText('Cuisine abandonnée')).toBeTruthy();
  });

  test('une annulation refusée est dite en alerte, le repas reste enregistré', async () => {
    jest.mocked(executeStockCommand).mockResolvedValue(CONFIRMED);
    jest.mocked(undoStockCommand).mockRejectedValue(new Error('Annulation refusée : le stock a changé.'));
    await toReview();
    press('Retirer du stock');
    await screen.findByText('Bon appétit !');
    press('Annuler ce repas');
    expect((await screen.findByRole('alert')).textContent).toBe('Annulation refusée : le stock a changé.');
    expect(session().state).toBe('done');
  });

  test('les trois retours de l’écran actuel, sans étoiles ; un retour perdu se vérifie avant un autre', async () => {
    jest.mocked(executeStockCommand).mockResolvedValue(CONFIRMED);
    jest.mocked(postRecipeFeedback).mockResolvedValue({ id: 'confirmé' } as never);
    await toReview();
    press('Retirer du stock');
    await screen.findByText('Bon appétit !');
    const feedback = screen.getByRole('region', { name: 'Retour après la cuisine' });
    expect(within(feedback).getAllByRole('button').map(button => button.textContent)).toEqual(['À refaire', 'Trop long', 'Je n’aime pas']);
    fireEvent.click(within(feedback).getByRole('button', { name: 'À refaire' }));
    expect(postRecipeFeedback).toHaveBeenCalledWith(OWNER, { recipe: { id: RECIPE, source: 'recipes' }, feedback: 'repeat', event_id: null });
    expect(await within(feedback).findByText('Ton retour est enregistré pour les prochaines idées.')).toHaveAttribute('role', 'status');
  });

  test('un retour en attente pour cette recette : seul celui-là reste possible, « Vérifier le retour conservé »', async () => {
    mockPendingFeedback = { command_id: TIMER, recipe: { id: RECIPE, source: 'recipes' }, feedback: 'too_long', event_id: null };
    patchCookingSession(OWNER, SESSION, { state: 'done' });
    await show();
    const feedback = screen.getByRole('region', { name: 'Retour après la cuisine' });
    expect(within(feedback).getByRole('button', { name: 'À refaire' })).toBeDisabled();
    expect(within(feedback).getByRole('button', { name: 'Trop long' })).toBeEnabled();
    expect(within(feedback).getByRole('button', { name: 'Vérifier le retour conservé' })).toBeTruthy();
  });
});

describe('une confirmation à vérifier', () => {
  test('sans reçu : l’état est dit, la même commande se vérifie puis se reprend', async () => {
    jest.mocked(executeStockCommand).mockRejectedValueOnce(new Error('Réseau coupé.'));
    await toReview();
    press('Retirer du stock');
    await waitFor(() => expect(session().state).toBe('pending'));
    expect(screen.getByText('Confirmation à vérifier')).toHaveAttribute('role', 'status');
    expect(screen.getByText(/^La saisie envoyée est conservée\./)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Abandonner cette cuisine' })).toBeNull();
    jest.mocked(getStockCommandResult).mockRejectedValue(new ApiError('Pas encore de reçu', { status: 404, code: 'COMMAND_NOT_FOUND' } as never));
    jest.mocked(executeStockCommand).mockResolvedValueOnce(CONFIRMED);
    press('Vérifier la confirmation');
    await screen.findByText('Bon appétit !');
    expect(jest.mocked(executeStockCommand).mock.calls[1][0].command_id).toBe(jest.mocked(executeStockCommand).mock.calls[0][0].command_id);
  });

  test('rouverte : le reçu est lu une fois ; absent, le message le dit', async () => {
    jest.mocked(executeStockCommand).mockRejectedValueOnce(new Error('Réseau coupé.'));
    await toReview();
    press('Retirer du stock');
    await waitFor(() => expect(session().state).toBe('pending'));
    document.body.innerHTML = '';
    jest.mocked(getStockCommandResult).mockRejectedValue(new ApiError('Pas encore de reçu', { status: 404, code: 'COMMAND_NOT_FOUND' } as never));
    await show();
    expect((await screen.findByText('Le serveur n’a pas encore confirmé ce repas. Réessaie la même confirmation.')).getAttribute('role')).toBe('alert');
  });

  test('un refus du stock revient à la revue, l’erreur en alerte', async () => {
    jest.mocked(executeStockCommand).mockRejectedValueOnce(new ApiError('Stock modifié', { status: 409, code: 'CONFLICT' } as never));
    await toReview();
    press('Retirer du stock');
    await waitFor(() => expect(session().state).toBe('error'));
    expect(screen.getByText('À corriger')).toHaveAttribute('role', 'status');
    expect(screen.getByRole('alert').textContent).toBe('Stock modifié');
    expect(screen.getByRole('heading', { name: 'Ce que tu as utilisé' })).toBeTruthy();
  });
});
