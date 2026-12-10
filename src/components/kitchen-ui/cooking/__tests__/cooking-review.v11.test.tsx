import type { ReactNode } from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { RecipeStockPreview } from '@smart/shared';
import CookingSessionPage from '@/pages/kitchen/CookingSessionPage';
import { patchCookingSession, readCookingSessions, startCookingSession } from '@/services/cookingSessions';
import { executeStockCommand, previewRecipeStock } from '@/services/stockCommands';
import { CONFIRMED, LOT, OWNER, PREVIEW, RECIPE, REVIEW_KEY, SESSION, TIMER } from './fixtures';

jest.mock('motion-plus/react', () => ({ AnimateNumber: ({ children }: { children: ReactNode }) => <span>{children}</span> }));
jest.mock('sonner', () => ({ toast: Object.assign(jest.fn(), { error: jest.fn(), success: jest.fn() }) }));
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
jest.mock('@/hooks/useUiVersion', () => ({ useUiV2: () => true }));
jest.mock('@/hooks/useAuthenticatedUser', () => ({ useAuthenticatedUser: () => ({ id: '00000000-0000-4000-8000-000000000001' }) }));
jest.mock('@/integrations/supabase/client', () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { user: { id: '00000000-0000-4000-8000-000000000001' } } } }) } } }));
jest.mock('@/lib/api', () => ({ ApiError: class extends Error { status = 0; } }));
const mockSaveSetting = jest.fn(); let mockSettingAvailable = true;
jest.mock('@/hooks/useProductSetting', () => ({ useProductSetting: () => ({ isLoading: false, isError: false, available: mockSettingAvailable, setting: null, save: mockSaveSetting, refetch: jest.fn() }) }));
jest.mock('@/services/stockCommands', () => ({ previewRecipeStock: jest.fn(), executeStockCommand: jest.fn(), getStockCommandResult: jest.fn(), pendingIntent: async () => null, finishIntent: jest.fn(), undoStockCommand: jest.fn() }));
jest.mock('@/services/recommendationsApi', () => ({ postRecipeFeedback: jest.fn(), pendingRecipeFeedback: () => null }));
jest.mock('@/lib/recipeSource', () => ({ fetchUnifiedRecipe: jest.fn(async () => ({ image_url: null })) }));

// L'écran se charge à la demande (lazy) : on le charge une fois avant les tests, pour que le premier
// n'attende pas sa compilation, plus lente que le délai de findBy sur une machine de CI chargée.
beforeAll(() => import('@/components/kitchen-ui/cooking/CookingScreen'), 30_000);

beforeEach(() => {
  localStorage.clear(); jest.clearAllMocks(); mockSettingAvailable = true;
  Object.defineProperty(crypto, 'randomUUID', { configurable: true, value: () => SESSION });
  jest.mocked(executeStockCommand).mockResolvedValue(CONFIRMED);
});

async function show() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[`/kitchen/cooking/${SESSION}`]}>
        <Routes><Route path="/kitchen/cooking/:sessionId" element={<CookingSessionPage />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await screen.findAllByRole('heading', { level: 1 });
  return view;
}
/** Une cuisine d'une étape, amenée jusqu'à « Ce que tu as utilisé ». */
async function reviewOf(value: RecipeStockPreview) {
  jest.mocked(previewRecipeStock).mockResolvedValue(value);
  await startCookingSession(OWNER, { id: RECIPE, source: 'recipes' }, ['Mélanger']);
  const view = await show();
  fireEvent.click(screen.getByRole('button', { name: 'Commencer les étapes' }));
  finish();
  await waitFor(() => expect(screen.queryByText('Je vérifie ton stock…')).toBeNull());
  return view;
}
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
/** « Terminer » ignore un appui tout juste après son apparition (double appui) : le temps passe avant de le toucher. */
function finish() {
  const later = Date.now() + 1000;
  const clock = jest.spyOn(Date, 'now').mockReturnValue(later);
  try { fireEvent.click(screen.getByRole('button', { name: 'Terminer : vérifier les ingrédients' })); } finally { clock.mockRestore(); }
}
const taken = () => screen.getByRole('list', { name: 'Je retire de ton stock' });
const sent = () => { const calls = jest.mocked(executeStockCommand).mock.calls; return calls[calls.length - 1]?.[0].payload as Record<string, unknown>; };
const confirmed = () => screen.findByText('Le stock et le journal sont confirmés. Ce repas ne sera pas enregistré une deuxième fois.');

describe('ce que tu as utilisé', () => {
  test('déjà rempli comme la recette : un geste retire du stock, annulable juste après', async () => {
    await reviewOf(PREVIEW);
    expect(screen.getByText('À confirmer')).toHaveAttribute('role', 'status');
    expect(screen.getByText('Pour le repas entier, 4 portions. Corrige seulement ce qui diffère.')).toBeTruthy();
    const line = within(taken()).getByRole('listitem').textContent;
    expect(line).toContain('200 g, comme la recette');
    expect(line).toContain('1 kg → il restera 0,8 kg');
    expect(screen.getByText('Annulable juste après')).toBeTruthy();
    press('Retirer du stock');
    await confirmed();
    expect(sent()).toMatchObject({ adjustments: [], outside_inventory: [] });
  });

  test('une ligne corrigée dans la feuille : bornée par le stock, envoyée avec son lot, le focus revient', async () => {
    await reviewOf(PREVIEW);
    const edit = screen.getByRole('button', { name: 'Modifier Farine' });
    edit.focus(); fireEvent.click(edit);
    const sheet = screen.getByRole('dialog', { name: 'Farine' });
    expect(within(sheet).getByText('Dans ton stock : 1 kg')).toBeTruthy();
    const amount = within(sheet).getByRole('textbox', { name: 'Quantité utilisée de Farine' }) as HTMLInputElement;
    expect(amount.value).toBe('200');
    fireEvent.change(amount, { target: { value: '5000' } });
    expect(within(sheet).getByRole('status').textContent).toMatch(/^Ton stock n’en compte que 1.000 g\.$/);
    expect(within(sheet).getByRole('button', { name: 'Valider' })).toBeDisabled();
    fireEvent.change(amount, { target: { value: '250' } });
    expect(within(sheet).getByRole('status').textContent).toBe('Il te restera 0,75 kg.');
    fireEvent.click(within(sheet).getByRole('button', { name: 'Valider' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByRole('button', { name: 'Modifier Farine' })).toHaveFocus();
    expect(within(taken()).getByRole('listitem').textContent).toContain('Corrigé · la recette disait 200 g');
    press('Retirer du stock');
    await waitFor(() => expect(executeStockCommand).toHaveBeenCalled());
    expect(sent()).toMatchObject({ adjustments: [{ ingredient_index: 0, quantity: 250, unit: 'g', inventory_id: LOT, inventory_product_id: LOT }], outside_inventory: [] });
  });

  test('« Annuler » et Échap referment la feuille sans rien changer, le focus revient', async () => {
    await reviewOf(PREVIEW);
    press('Modifier Farine');
    fireEvent.change(within(screen.getByRole('dialog')).getByRole('textbox', { name: 'Quantité utilisée de Farine' }), { target: { value: '300' } });
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Annuler' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByRole('button', { name: 'Modifier Farine' })).toHaveFocus();
    press('Modifier Farine');
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByRole('button', { name: 'Modifier Farine' })).toHaveFocus();
    expect(JSON.parse(localStorage.getItem(REVIEW_KEY) ?? '{}')).toEqual({});
    expect(within(taken()).getByRole('listitem').textContent).toContain('200 g, comme la recette');
  });

  test('« Rien » laisse l’ingrédient : le bouton dit que le repas est seulement enregistré', async () => {
    await reviewOf(PREVIEW);
    press('Modifier Farine');
    const sheet = screen.getByRole('dialog', { name: 'Farine' });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Rien' }));
    expect(within(sheet).getByRole('button', { name: 'Rien' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(within(sheet).getByRole('button', { name: 'Valider' }));
    expect(JSON.parse(localStorage.getItem(REVIEW_KEY) ?? 'null')).toEqual({ 0: { kind: 'none' } });
    press('Enregistrer le repas');
    await confirmed();
    expect(sent()).toMatchObject({ adjustments: [], outside_inventory: [0] });
    // Le repas enregistré, les choix de cette cuisine sont oubliés ; la carte dit que rien n'a été retiré.
    expect(localStorage.getItem(REVIEW_KEY)).toBeNull();
    expect(within(screen.getByRole('region', { name: 'Retiré de ton stock' })).getByText('Rien n’a été retiré de ton stock.')).toBeTruthy();
  });

  test('rien ne bloque : un ingrédient absent du stock est dit, jamais en alerte, et le repas s’enregistre', async () => {
    await reviewOf({ ...PREVIEW, lots: [] });
    expect(screen.getByText('Rien à retirer · 1')).toBeTruthy();
    expect(screen.getByText('· pas dans ton stock')).toBeTruthy();
    expect(screen.getByText('Rien à retirer de ton stock.')).toBeTruthy();
    expect(screen.queryByRole('list', { name: 'Je retire de ton stock' })).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    press('Enregistrer le repas');
    await waitFor(() => expect(sent()).toMatchObject({ adjustments: [], outside_inventory: [0] }));
  });

  test('une substitution : un ingrédient absent pris dans un autre produit, le focus suit la ligne déplacée', async () => {
    const LOT2 = '20000000-0000-4000-8000-000000000002', P2 = '10000000-0000-4000-8000-000000000002';
    await reviewOf({ ...PREVIEW, recipe: { ...PREVIEW.recipe, ingredients: [{ ingredient_name: 'Farine', quantity: 200, unit: 'g' }, { ingredient_name: 'Sucre', quantity: 50, unit: 'g' }] },
      lots: [...PREVIEW.lots, { id: LOT2, product_id: P2, product_name: 'Cassonade', quantity: 500, unit: 'g', stock_version: 0 }] });
    press('J’en ai pris dans mon stock : Sucre');
    const sheet = screen.getByRole('dialog', { name: 'Sucre' });
    expect(within(sheet).getByRole('status').textContent).toBe('Choisis le produit pris dans ton stock.');
    fireEvent.change(within(sheet).getByRole('searchbox', { name: 'Chercher un produit du stock' }), { target: { value: 'cass' } });
    fireEvent.click(within(sheet).getByRole('radio', { name: 'Cassonade · 500 g' }));
    fireEvent.change(within(sheet).getByRole('textbox', { name: 'Quantité utilisée de Sucre' }), { target: { value: '50' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Valider' }));
    await waitFor(() => expect(within(taken()).getAllByRole('listitem')).toHaveLength(2));
    expect(screen.getByRole('button', { name: 'Modifier Sucre' })).toHaveFocus();
    press('Retirer du stock');
    await waitFor(() => expect(sent()).toMatchObject({ adjustments: [{ ingredient_index: 1, quantity: 50, unit: 'g', inventory_id: LOT2, inventory_product_id: P2 }] }));
  });

  test('« Revenir aux étapes » rouvre la dernière étape, son titre prend le focus', async () => {
    await reviewOf(PREVIEW);
    press('Revenir aux étapes');
    expect(readCookingSessions(OWNER)[0].state).toBe('in_progress');
    expect(screen.getByRole('heading', { name: 'Étape 1 sur 1' })).toHaveFocus();
  });

  test('un minuteur qui tourne suit la revue : pause et reprise y restent possibles', async () => {
    await reviewOf(PREVIEW);
    act(() => { patchCookingSession(OWNER, SESSION, { state: 'in_progress', timers: [{ id: TIMER, step: 0, duration_ms: 600000, remaining_ms: 600000, ends_at: Date.now() + 300_000 }] }); });
    finish();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Retirer du stock' })).toBeEnabled());
    expect(screen.getByRole('heading', { name: 'Minuteurs' })).toBeTruthy();
    press('Pause');
    expect(readCookingSessions(OWNER)[0].timers[0].ends_at).toBeNull();
    press('Reprendre');
    expect(readCookingSessions(OWNER)[0].timers[0].ends_at).toEqual(expect.any(Number));
  });
});

describe('la recette et le stock relus', () => {
  test('la recette a changé : c’est dit en alerte, la confirmation attend la relecture des ingrédients', async () => {
    await reviewOf(PREVIEW);
    jest.mocked(previewRecipeStock).mockResolvedValue({ ...PREVIEW, recipe: { ...PREVIEW.recipe, version: 'v2', ingredients: [{ ingredient_name: 'Farine', quantity: 300, unit: 'g' }] } });
    press('Revenir aux étapes'); finish();
    expect((await screen.findByText('La recette a changé depuis le début de cette cuisine.')).getAttribute('role')).toBe('alert');
    expect(screen.getByRole('button', { name: 'Retirer du stock' })).toBeDisabled();
    press('Relire les ingrédients actuels');
    expect(readCookingSessions(OWNER)[0]).toMatchObject({ recipe_version: 'v2', adjustments: [], outside_inventory: [] });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Retirer du stock' })).toBeEnabled());
    expect(within(taken()).getByRole('listitem').textContent).toContain('300 g, comme la recette');
  });

  test('le stock injoignable : l’erreur en alerte, puis « Réessayer la vérification du stock »', async () => {
    jest.mocked(previewRecipeStock).mockResolvedValueOnce(PREVIEW);
    await startCookingSession(OWNER, { id: RECIPE, source: 'recipes' }, ['Mélanger']);
    jest.mocked(previewRecipeStock).mockRejectedValueOnce(new Error('Le stock ne répond pas.'));
    await show();
    press('Commencer les étapes'); finish();
    expect((await screen.findByRole('alert')).textContent).toBe('Le stock ne répond pas.');
    expect(screen.getByRole('button', { name: 'Retirer du stock' })).toBeDisabled();
    jest.mocked(previewRecipeStock).mockResolvedValue(PREVIEW);
    press('Réessayer la vérification du stock');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Retirer du stock' })).toBeEnabled());
    expect(screen.queryByRole('alert')).toBeNull();
  });

  test('un nouvel essai lent ne remplace pas une vérification plus récente', async () => {
    jest.mocked(previewRecipeStock).mockResolvedValueOnce(PREVIEW);
    await startCookingSession(OWNER, { id: RECIPE, source: 'recipes' }, ['Mélanger']);
    jest.mocked(previewRecipeStock).mockRejectedValueOnce(new Error('Le stock ne répond pas.'));
    await show();
    press('Commencer les étapes'); finish();
    await screen.findByRole('alert');
    let answerLate: (value: RecipeStockPreview) => void = () => undefined;
    jest.mocked(previewRecipeStock).mockReturnValueOnce(new Promise(resolve => { answerLate = resolve; }));
    press('Réessayer la vérification du stock');
    // Les portions changent pendant ce temps : leur vérification, plus récente, répond la première.
    // Les lots se distinguent par leur quantité, montrée « avant → après » sur la ligne de la farine.
    const fresh = { ...PREVIEW, lots: [{ ...PREVIEW.lots[0], quantity: 3 }] } as RecipeStockPreview;
    jest.mocked(previewRecipeStock).mockResolvedValueOnce(fresh);
    press('Une portion de moins');
    await waitFor(() => expect(taken().textContent).toContain('3 kg'));
    await act(async () => { answerLate({ ...PREVIEW, lots: [{ ...PREVIEW.lots[0], quantity: 7 }] } as RecipeStockPreview); });
    expect(taken().textContent).toContain('3 kg');
    expect(taken().textContent).not.toContain('7 kg');
  });
});

// Le choix B du 4 décembre 2026 : un lot compté en emballages, une recette en cuillères.
describe('ce qu’il reste d’un lot compté en emballages', () => {
  const PRODUCT = '10000000-0000-4000-8000-000000000001';
  const oil = { ...PREVIEW, recipe: { ...PREVIEW.recipe, name: 'Vinaigrette', ingredients: [{ ingredient_name: 'Huile d’olive', quantity: 2, unit: 'c. à soupe' }] },
    lots: [{ id: LOT, product_id: PRODUCT, product_name: 'Huile d’olive', quantity: 1, unit: 'bouteille', stock_version: 0 }] } as RecipeStockPreview;
  const boxed = (packaging: boolean) => ({ ...PREVIEW, recipe: { ...PREVIEW.recipe, name: 'Sauce', ingredients: [{ ingredient_name: 'Tomates concassées', quantity: 200, unit: 'g' }] },
    lots: [{ id: LOT, product_id: PRODUCT, product_name: 'Tomates concassées', quantity: 2, unit: 'boîte', stock_version: 0,
      ...(packaging ? { packaging: { count_unit: 'boîte', quantity: 400, unit: 'g', settings_version: 3 } } : {}) }] }) as RecipeStockPreview;
  const gauge = (name: string) => screen.getByRole('group', { name: `Ce qu’il reste de ${name}` });

  test('¾ restant prend un quart de la bouteille, gardé au retour ; la carte de fin le montre', async () => {
    const view = await reviewOf(oil);
    expect(screen.getByText('À préciser')).toBeTruthy();
    expect(within(gauge('Huile d’olive')).getAllByRole('button').map(button => button.textContent)).toEqual(['Comme avant', '¾', '½', '¼', 'Vide']);
    expect(within(gauge('Huile d’olive')).getByRole('button', { name: 'Comme avant' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Je n’y touche pas.')).toHaveAttribute('role', 'status');
    expect(screen.getByRole('button', { name: 'Enregistrer le repas' })).toBeEnabled();
    fireEvent.click(within(gauge('Huile d’olive')).getByRole('button', { name: '¾' }));
    expect(screen.getByText('Je retire ¼ de bouteille.')).toBeTruthy();
    view.unmount(); await show();
    await waitFor(() => expect(within(gauge('Huile d’olive')).getByRole('button', { name: '¾' })).toHaveAttribute('aria-pressed', 'true'));
    press('Retirer du stock');
    await confirmed();
    expect(sent()).toMatchObject({ adjustments: [{ ingredient_index: 0, quantity: 0.25, unit: 'bouteille', inventory_id: LOT, inventory_product_id: PRODUCT }] });
    expect(within(screen.getByRole('region', { name: 'Retiré de ton stock' })).getByRole('listitem').textContent).toBe('Huile d’olive, 1 bouteille→il reste ¾ bouteille');
  });

  test('changer les portions recommence la revue', async () => {
    await reviewOf(oil);
    fireEvent.click(within(gauge('Huile d’olive')).getByRole('button', { name: '¾' }));
    press('Une portion de moins');
    await waitFor(() => expect(within(gauge('Huile d’olive')).getByRole('button', { name: 'Comme avant' })).toHaveAttribute('aria-pressed', 'true'));
    expect(readCookingSessions(OWNER)[0].servings).toBe(3);
  });

  test('un conditionnement déjà enregistré est dit sur la ligne, et déclaré avec sa version', async () => {
    await reviewOf(boxed(true));
    const line = within(taken()).getByRole('listitem').textContent;
    expect(line).toContain('1 boîte = 400 g, ton conditionnement');
    expect(line).toContain('2 boîtes → il restera 1 ½ boîte');
    press('Retirer du stock');
    await waitFor(() => expect(sent()).toMatchObject({ equivalences: [{ product_id: PRODUCT, settings_version: 3 }] }));
  });

  test('le conditionnement est facultatif : un toucher l’enregistre, le stock est relu, l’annonce prend le focus', async () => {
    mockSaveSetting.mockResolvedValue({ is_staple: false, min_quantity: null, min_unit: null, settings_version: 3, equivalence_count_unit: 'boîte', equivalence_quantity: 400, equivalence_unit: 'g' });
    await reviewOf(boxed(false));
    const question = screen.getByRole('group', { name: /^Facultatif : combien contient 1 boîte \?/ });
    expect(within(question).getAllByRole('button').map(button => button.textContent)).toEqual(['250 g', '400 g', '500 g', '1 kg', 'Autre…', 'Plus tard']);
    jest.mocked(previewRecipeStock).mockResolvedValue(boxed(true));
    const calls = jest.mocked(previewRecipeStock).mock.calls.length;
    fireEvent.click(within(question).getByRole('button', { name: '1 boîte = 400 g' }));
    await waitFor(() => expect(mockSaveSetting).toHaveBeenCalledWith({ isStaple: false, minimum: null, packaging: { countUnit: 'boîte', quantity: 400, unit: 'g' } }));
    await waitFor(() => expect(jest.mocked(previewRecipeStock).mock.calls.length).toBeGreaterThan(calls));
    const notice = await screen.findByText('Conditionnement enregistré : 1 boîte de Tomates concassées = 400 g.');
    expect(notice).toHaveAttribute('role', 'status');
    expect(notice).toHaveFocus();
    await waitFor(() => expect(within(taken()).getByRole('listitem').textContent).toContain('1 boîte = 400 g, ton conditionnement'));
  });

  test('« Autre… » ouvre le formulaire qui vérifie la saisie ; « Plus tard » replie la question, la jauge reste', async () => {
    await reviewOf(boxed(false));
    const question = screen.getByRole('group', { name: /^Facultatif/ });
    fireEvent.click(within(question).getByRole('button', { name: 'Autre…' }));
    expect(within(question).getByRole('button', { name: 'Autre…' })).toHaveAttribute('aria-expanded', 'true');
    press('Enregistrer le conditionnement');
    expect((await screen.findByText('Indique ce que contient un emballage : plus de 0, jusqu’à 100 000.')).getAttribute('role')).toBe('alert');
    expect(mockSaveSetting).not.toHaveBeenCalled();
    fireEvent.click(within(question).getByRole('button', { name: 'Plus tard' }));
    expect(screen.queryByRole('group', { name: /^Facultatif/ })).toBeNull();
    expect(gauge('Tomates concassées')).toBeTruthy();
  });

  test('un réglage du produit illisible retire la question, jamais la jauge', async () => {
    mockSettingAvailable = false;
    await reviewOf(boxed(false));
    expect(gauge('Tomates concassées')).toBeTruthy();
    expect(screen.queryByRole('group', { name: /^Facultatif/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'Enregistrer le repas' })).toBeEnabled();
  });
});
