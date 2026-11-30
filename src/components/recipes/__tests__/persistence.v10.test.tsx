import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import AddRecipeDialog from '../AddRecipeDialog';
import { saveRecipeWithIngredients } from '@/services/recipePersistence';
import { pendingIntent } from '@/services/stockCommands';
import { scanRecipePage } from '@/services/recipeScan';
import { toast } from 'sonner';

jest.mock('@/services/recipePersistence', () => ({ saveRecipeWithIngredients: jest.fn() }));
jest.mock('@/services/stockCommands', () => ({ pendingIntent: jest.fn(async () => null) }));
jest.mock('@/hooks/useAuthenticatedUser', () => ({ useAuthSessionOptional: () => ({ user: { id: 'account-A' }, isLoading: false }) }));
jest.mock('@/hooks/useRecipeParser', () => ({ useRecipeParser: () => ({ loading: false, error: null, extractRecipeFromURL: jest.fn() }) }));
const capture = jest.fn();
const extract = jest.fn();
jest.mock('@/hooks/useSocialRecipeImports', () => ({ useSocialRecipeImports: () => ({ capture, extract, getCurrentDraft: jest.fn() }) }));
jest.mock('../RecipeVoiceInput', () => ({ __esModule: true, default: () => null }));
jest.mock('@/lib/photoResize', () => ({ RECIPE_PAGE_PHOTO_SIDE: 2048, resizePhoto: jest.fn(async () => new Blob(['jpeg'], { type: 'image/jpeg' })) }));
jest.mock('@/services/recipeScan', () => ({ scanRecipePage: jest.fn() }));
jest.mock('sonner', () => ({ toast: Object.assign(jest.fn(), { error: jest.fn(), success: jest.fn() }) }));

const save = jest.mocked(saveRecipeWithIngredients);
beforeEach(() => { localStorage.clear(); jest.clearAllMocks(); jest.mocked(pendingIntent).mockResolvedValue(null); });
function fill() {
  fireEvent.change(screen.getByLabelText(/Nom de la recette/),{ target: { value: 'Mon pain' } });
  fireEvent.change(screen.getByPlaceholderText('Nom ingrédient'),{ target: { value: 'Farine' } });
  fireEvent.change(screen.getByPlaceholderText('Qté'),{ target: { value: '200' } });
  fireEvent.change(screen.getByLabelText(/Instructions/),{ target: { value: 'Cuire le pain.' } });
}
describe('manual recipe persistence', () => {
  test('write refusal leaves the form and draft available, including after remount', async () => {
    const close = jest.fn(); save.mockRejectedValueOnce(new Error('Écriture refusée'));
    const view = render(<AddRecipeDialog open onOpenChange={close} />); fill();
    fireEvent.click(screen.getByRole('button',{ name: 'Ajouter la recette' }));
    await screen.findByRole('alert');
    expect(close).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/Nom de la recette/)).toHaveValue('Mon pain');
    expect(JSON.parse(localStorage.getItem('v10-draft:account-A:manual-recipe')!)).toMatchObject({ name: 'Mon pain' });
    view.unmount(); render(<AddRecipeDialog open onOpenChange={close} />);
    await waitFor(() => expect(screen.getByLabelText(/Nom de la recette/)).toHaveValue('Mon pain'));
  });
  test('closes only after confirmed persistence and sends recipe plus ingredients together', async () => {
    const close = jest.fn(); let confirm!: (value: Awaited<ReturnType<typeof saveRecipeWithIngredients>>) => void;
    save.mockImplementationOnce(() => new Promise(resolve => { confirm = resolve; }));
    render(<AddRecipeDialog open onOpenChange={close} />); fill();
    fireEvent.click(screen.getByRole('button',{ name: 'Ajouter la recette' }));
    expect(close).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/Nom de la recette/)).toBeDisabled();
    expect(save).toHaveBeenCalledWith(expect.objectContaining({
      recipe: expect.objectContaining({ name: 'Mon pain', is_public: false }),
      ingredients: [expect.objectContaining({ ingredient_name: 'Farine', quantity: 200, unit: 'g' })],
    }));
    confirm({ id: 'saved' } as Awaited<ReturnType<typeof saveRecipeWithIngredients>>);
    await waitFor(() => expect(close).toHaveBeenCalledWith(false));
    expect(localStorage.getItem('v10-draft:account-A:manual-recipe')).toBeNull();
  });
  test('uncertain response locks the saved draft and exposes a retry of the same save', async () => {
    const close = jest.fn();
    save.mockImplementationOnce(async payload => {
      jest.mocked(pendingIntent).mockResolvedValue({ command_id: '40000000-0000-4000-8000-000000000001', command_type: 'save_recipe', payload_version: 1, payload });
      throw new Error('Réponse perdue');
    });
    render(<AddRecipeDialog open onOpenChange={close}/>); fill();
    fireEvent.click(screen.getByRole('button',{ name: 'Ajouter la recette' }));
    const retry = await screen.findByRole('button',{ name: 'Vérifier la sauvegarde' });
    expect(screen.getByLabelText(/Nom de la recette/)).toBeDisabled();
    expect(screen.getByLabelText(/Nom de la recette/)).toHaveValue('Mon pain');
    expect(close).not.toHaveBeenCalled();
    save.mockResolvedValueOnce({ id: 'saved', name: 'Mon pain' } as Awaited<ReturnType<typeof saveRecipeWithIngredients>>);
    fireEvent.click(retry);
    await waitFor(() => expect(close).toHaveBeenCalledWith(false));
    expect(save).toHaveBeenCalledTimes(2);
    expect(save.mock.calls[0][0]).toEqual(save.mock.calls[1][0]);
  });
});

describe('add modes', () => {
  test('a recipe page can be read from a photo (V11-06 S3), next to the other modes', () => {
    render(<AddRecipeDialog open onOpenChange={jest.fn()} />);
    expect(screen.getAllByRole('tab').map(tab => tab.textContent?.trim())).toEqual(['Manuel', 'URL', 'Vocal', 'Photo', 'Social']);
  });
  test('without link import, the manual, voice and photo modes remain', () => {
    render(<AddRecipeDialog open onOpenChange={jest.fn()} allowLinkImport={false} />);
    expect(screen.getAllByRole('tab').map(tab => tab.textContent?.trim())).toEqual(['Manuel', 'Vocal', 'Photo']);
  });
});

describe('Photo tab', () => {
  const draft = {
    title: 'Tarte aux poireaux', description: 'Une tarte de saison.', prepTimeMinutes: 20, cookTimeMinutes: 30, servings: 6, tags: [],
    ingredients: [{ name: 'beef bacon en des', quantity: 80, unit: 'g' }, { name: 'Poireaux', quantity: 3 }],
    instructions: [{ step: 1, description: 'Émincer les poireaux.' }, { step: 2, description: 'Cuire 30 minutes.' }],
    source: { platform: 'manual', importedAt: '2026-11-30T10:00:00.000Z', extractionMethod: 'screenshot_ocr' }, confidence: 0.9, extractionWarnings: [],
  };
  test('a page read from a photo fills the manual form for verification, and the adapted ingredients are named', async () => {
    jest.mocked(scanRecipePage).mockResolvedValueOnce({ draft, adaptations: [{ path: 'ingredients.0.name', from: 'lardons', to: 'beef bacon en des' }] } as never);
    render(<AddRecipeDialog open onOpenChange={jest.fn()} allowLinkImport={false} />);
    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Photo' }), { button: 0 });
    fireEvent.change(await screen.findByLabelText('Image de la page'), { target: { files: [new File(['jpeg'], 'page.jpg', { type: 'image/jpeg' })] } });
    await waitFor(() => expect(screen.getByLabelText(/Nom de la recette/)).toHaveValue('Tarte aux poireaux'));
    expect(scanRecipePage).toHaveBeenCalledWith('account-A', expect.any(Blob), expect.any(AbortSignal));
    expect(screen.getByRole('tab', { name: 'Manuel' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getAllByPlaceholderText('Nom ingrédient').map(input => (input as HTMLInputElement).value)).toEqual(['beef bacon en des', 'Poireaux']);
    expect(screen.getByLabelText(/Instructions/)).toHaveValue('1. Émincer les poireaux.\n2. Cuire 30 minutes.');
    expect(toast).toHaveBeenCalledWith('Recette lue', { description: expect.stringContaining('lardons → beef bacon en des') });
    expect(jest.mocked(toast).mock.calls[0][1]?.description).not.toMatch(/par défaut/);
    expect(save).not.toHaveBeenCalled();
  });

  // Review of S3: a page read never silently replaces a recipe being typed.
  test('a page read over a form being filled asks before replacing it', async () => {
    jest.mocked(scanRecipePage).mockResolvedValue({ draft, adaptations: [] } as never);
    render(<AddRecipeDialog open onOpenChange={jest.fn()} allowLinkImport={false} />);
    fill();
    const read = async () => {
      fireEvent.mouseDown(screen.getByRole('tab', { name: 'Photo' }), { button: 0 });
      fireEvent.change(await screen.findByLabelText('Image de la page'), { target: { files: [new File(['jpeg'], 'page.jpg', { type: 'image/jpeg' })] } });
      return screen.findByText(/remplacera ta saisie en cours/);
    };
    await read();
    fireEvent.click(screen.getByRole('button', { name: 'Garder ma saisie' }));
    expect(screen.queryByText(/remplacera ta saisie en cours/)).toBeNull();
    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Manuel' }), { button: 0 });
    expect(screen.getByLabelText(/Nom de la recette/)).toHaveValue('Mon pain');
    await read();
    fireEvent.click(screen.getByRole('button', { name: 'Remplacer par la recette lue' }));
    await waitFor(() => expect(screen.getByLabelText(/Nom de la recette/)).toHaveValue('Tarte aux poireaux'));
    expect(screen.getByRole('tab', { name: 'Manuel' })).toHaveAttribute('aria-selected', 'true');
  });

  test('times or servings the page does not print are said to be the form defaults, to check', async () => {
    const { prepTimeMinutes: _prep, cookTimeMinutes: _cook, servings: _servings, ...untimed } = draft;
    jest.mocked(scanRecipePage).mockResolvedValueOnce({ draft: untimed, adaptations: [] } as never);
    render(<AddRecipeDialog open onOpenChange={jest.fn()} allowLinkImport={false} />);
    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Photo' }), { button: 0 });
    fireEvent.change(await screen.findByLabelText('Image de la page'), { target: { files: [new File(['jpeg'], 'page.jpg', { type: 'image/jpeg' })] } });
    await waitFor(() => expect(toast).toHaveBeenCalledWith('Recette lue', { description: expect.stringMatching(/Temps ou portions absents de la page : valeurs par défaut à vérifier/) }));
  });
});

describe('Social tab', () => {
  test('a link read through the imports API fills the manual form for verification', async () => {
    capture.mockResolvedValue({ import: { id: 'import-1' }, duplicate: false });
    extract.mockResolvedValue({ import: { id: 'import-1' }, draft: { draft_json: {
      title: 'Pâtes au citron', description: null, prepTimeMinutes: 10, cookTimeMinutes: 12, servings: 2, difficulty: 1, tags: [],
      source: { thumbnailUrl: null }, ingredients: [{ name: 'Pâtes', quantity: 200, unit: 'g' }], instructions: [{ step: 1, description: 'Cuire les pâtes.' }],
    } } });
    render(<AddRecipeDialog open onOpenChange={jest.fn()} />);
    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Social' }), { button: 0 });
    fireEvent.change(await screen.findByLabelText(/URL à capturer/), { target: { value: 'https://www.instagram.com/reel/abc/' } });
    fireEvent.click(screen.getByRole('button', { name: /Capturer/ }));
    await waitFor(() => expect(screen.getByLabelText(/Nom de la recette/)).toHaveValue('Pâtes au citron'));
    expect(capture).toHaveBeenCalledWith('https://www.instagram.com/reel/abc/');
    expect(screen.getByPlaceholderText('Nom ingrédient')).toHaveValue('Pâtes');
    expect(screen.getByLabelText(/Instructions/)).toHaveValue('1. Cuire les pâtes.');
  });
});
