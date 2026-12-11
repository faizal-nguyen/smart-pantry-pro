import type { ReactNode } from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, MemoryRouter, Route, RouterProvider, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { EditableRecipe } from '@/services/recipeEdit';
import { readEditableRecipe, RecipeEditError, saveEditedRecipe } from '@/services/recipeEdit';
import RecipeEditScreen from '../RecipeEditScreen';

// L'édition d'une recette dans la nouvelle interface : lire, corriger, enregistrer d'un seul tenant, ou abandonner.
const OWNER = '00000000-0000-4000-8000-000000000001';
const ID = 'r1';
jest.mock('@/hooks/useAuthenticatedUser', () => ({ useAuthenticatedUser: () => ({ id: '00000000-0000-4000-8000-000000000001' }) }));
jest.mock('@/integrations/supabase/client', () => ({ supabase: {} }));
jest.mock('@/lib/recipeSource', () => ({ invalidateUnifiedRecipeCache: jest.fn() }));
jest.mock('@/services/recipeEdit', () => ({
  ...jest.requireActual('@/services/recipeEdit'),
  readEditableRecipe: jest.fn(),
  saveEditedRecipe: jest.fn(),
}));
jest.mock('sonner', () => ({ toast: jest.fn() }));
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

const RECIPE: EditableRecipe = {
  id: ID, updatedAt: '2026-12-11T10:00:00.123456+00:00', name: 'Sauce tomate', description: '', cuisineCategory: '',
  mealType: 'dinner', prepTime: 5, cookTime: 20, restTime: 0, servings: 4, difficulty: 1,
  steps: ['Chauffer l’huile.', 'Ajouter les tomates.'],
  ingredients: [
    { id: 'i1', name: 'Tomates concassées', quantity: 200, unit: 'g', essential: true, notes: null },
    { id: 'i2', name: 'Huile d’olive', quantity: 2, unit: 'c. à soupe', essential: true, notes: null },
  ],
};

function Where() {
  const location = useLocation();
  return <p>Arrivée sur {location.pathname}{location.search}</p>;
}
/** Ouvert depuis la fiche (`from: 'recipe'`, retour en arrière) ou par son adresse (retour par l'adresse de la fiche). */
let client: QueryClient;
const show = (fromRecipe = true) => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const entries = fromRecipe
    ? ['/kitchen/recipes/r1?source=recipes&servings=2', { pathname: '/kitchen/recipes/r1/edit', search: '?source=recipes', state: { from: 'recipe' } }]
    : ['/kitchen/recipes/r1/edit?source=recipes'];
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={entries} initialIndex={entries.length - 1}>
        <Routes>
          <Route path="/kitchen/recipes/:id/edit" element={<RecipeEditScreen />} />
          <Route path="*" element={<Where />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
};
const ready = async (fromRecipe = true) => {
  show(fromRecipe);
  return screen.findByRole('textbox', { name: 'Nom' });
};
const save = () => fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
// Un routeur de données construit une `Request` à chaque navigation ; jsdom n'en a pas. Le routeur ne lit que l'adresse et le signal.
if (typeof globalThis.Request === 'undefined') {
  class TestRequest {
    readonly url: string;
    readonly signal: AbortSignal;
    readonly method: string;
    constructor(url: string | URL, init: { signal: AbortSignal; method?: string }) {
      this.url = String(url);
      this.signal = init.signal;
      this.method = init.method ?? 'GET';
    }
  }
  Object.assign(globalThis, { Request: TestRequest });
}
/** Sous le routeur de données de l'application (createBrowserRouter) : le geste retour passe par la garde. */
const showInDataRouter = () => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter([
    { path: '/kitchen/recipes/:id/edit', element: <RecipeEditScreen /> },
    { path: '*', element: <Where /> },
  ], {
    // La bibliothèque avant la fiche : un second retour en arrière y mènerait, et se verrait.
    initialEntries: ['/kitchen/recipes', '/kitchen/recipes/r1?source=recipes', { pathname: '/kitchen/recipes/r1/edit', state: { from: 'recipe' } }],
    initialIndex: 2,
  });
  render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>);
  return router;
};

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(readEditableRecipe).mockResolvedValue(RECIPE);
  jest.mocked(saveEditedRecipe).mockResolvedValue('2026-12-11T11:00:00+00:00');
});

describe('la lecture', () => {
  test('pendant la lecture, un état de chargement ; ensuite, la recette telle qu’elle est', async () => {
    show();
    expect(screen.getByRole('status')).toHaveTextContent('Chargement de la recette…');
    expect(await screen.findByRole('textbox', { name: 'Nom' })).toHaveValue('Sauce tomate');
    expect(readEditableRecipe).toHaveBeenCalledWith(OWNER, ID, expect.anything());
    expect(screen.getByRole('textbox', { name: 'Ingrédient 1' })).toHaveValue('Tomates concassées');
    expect(screen.getByRole('textbox', { name: 'Étape 2' })).toHaveValue('Ajouter les tomates.');
    expect(screen.getByRole('combobox', { name: 'Type de repas' })).toHaveValue('dinner');
    // Difficulté 1 : rangée dans « Facile », comme sur la fiche.
    expect(screen.getByRole('button', { name: 'Facile' })).toHaveAttribute('aria-pressed', 'true');
  });

  test('une recette qui n’est pas à toi ne se modifie pas ici', async () => {
    jest.mocked(readEditableRecipe).mockRejectedValue(new RecipeEditError('missing', 'absente'));
    show();
    expect(await screen.findByRole('alert')).toHaveTextContent('Cette recette ne se modifie pas ici.');
    expect(screen.getByRole('link', { name: 'Mes recettes' })).toHaveAttribute('href', '/kitchen/recipes');
  });

  test('une lecture en échec se réessaie', async () => {
    jest.mocked(readEditableRecipe).mockRejectedValueOnce(new RecipeEditError('unavailable', 'coupure'));
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Réessayer' }));
    expect(await screen.findByRole('textbox', { name: 'Nom' })).toHaveValue('Sauce tomate');
  });
});

describe('les erreurs de saisie', () => {
  test('rien ne part ; le résumé compte les champs et le premier prend le focus', async () => {
    const name = await ready();
    fireEvent.change(name, { target: { value: ' ' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Quantité (ingrédient 1)' }), { target: { value: 'beaucoup' } });
    save();
    expect(saveEditedRecipe).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('2 champs à corriger avant d’enregistrer.');
    await waitFor(() => expect(name).toHaveFocus());
    expect(name).toHaveAttribute('aria-invalid', 'true');
    expect(name).toHaveAccessibleDescription('Donne un nom à la recette.');
    // Corrigé, le champ n'est plus signalé.
    fireEvent.change(name, { target: { value: 'Sauce' } });
    expect(name).not.toHaveAttribute('aria-invalid');
    expect(screen.getByRole('alert')).toHaveTextContent('Un champ à corriger avant d’enregistrer.');
  });
});

describe('l’enregistrement', () => {
  test('tout part d’un coup, avec la version lue ; puis retour à la fiche, en arrière', async () => {
    const name = await ready();
    fireEvent.change(name, { target: { value: 'Sauce tomate maison' } });
    fireEvent.click(screen.getByRole('button', { name: 'Une portion de moins' }));
    fireEvent.click(screen.getByRole('button', { name: 'Moyen' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Facultatif (ingrédient 2)' }));
    save();
    expect(await screen.findByText('Arrivée sur /kitchen/recipes/r1?source=recipes&servings=2')).toBeInTheDocument();
    expect(saveEditedRecipe).toHaveBeenCalledWith(ID, RECIPE.updatedAt, expect.objectContaining({
      name: 'Sauce tomate maison', servings: 3, difficulty: 3, mealType: 'dinner',
      steps: ['Chauffer l’huile.', 'Ajouter les tomates.'],
      ingredients: [
        { id: 'i1', name: 'Tomates concassées', quantity: 200, unit: 'g', essential: true, notes: null },
        { id: 'i2', name: 'Huile d’olive', quantity: 2, unit: 'c. à soupe', essential: false, notes: null },
      ],
    }));
    expect(toast).toHaveBeenCalledWith('Recette enregistrée.');
  });

  test('sans y toucher, la difficulté 1 reste 1', async () => {
    const name = await ready();
    fireEvent.change(name, { target: { value: 'Sauce' } });
    fireEvent.click(screen.getByRole('button', { name: 'Facile' }));
    save();
    await waitFor(() => expect(saveEditedRecipe).toHaveBeenCalled());
    expect(jest.mocked(saveEditedRecipe).mock.calls[0][2].difficulty).toBe(1);
  });

  test('ouverte par son adresse, l’édition laisse place à la fiche', async () => {
    const name = await ready(false);
    fireEvent.change(name, { target: { value: 'Sauce' } });
    save();
    expect(await screen.findByText('Arrivée sur /kitchen/recipes/r1?source=recipes')).toBeInTheDocument();
  });

  test('sans changement, « Enregistrer » revient sans rien réécrire', async () => {
    await ready();
    save();
    expect(await screen.findByText(/Arrivée sur \/kitchen\/recipes\/r1/)).toBeInTheDocument();
    expect(saveEditedRecipe).not.toHaveBeenCalled();
    expect(toast).not.toHaveBeenCalled();
  });

  test('pendant l’envoi, un second appui n’envoie rien de plus, et « Annuler » ne fait rien', async () => {
    let finish: (value: string) => void = () => undefined;
    jest.mocked(saveEditedRecipe).mockReturnValue(new Promise(resolve => { finish = resolve; }));
    const name = await ready();
    fireEvent.change(name, { target: { value: 'Sauce' } });
    save();
    const button = screen.getByRole('button', { name: 'Enregistrement…' });
    expect(button).toHaveAttribute('aria-busy', 'true');
    fireEvent.click(button);
    expect(saveEditedRecipe).toHaveBeenCalledTimes(1);
    const cancel = screen.getByRole('button', { name: 'Annuler' });
    expect(cancel).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(cancel);
    expect(screen.queryByRole('dialog')).toBeNull();
    finish('2026-12-11T11:00:00+00:00');
    expect(await screen.findByText(/Arrivée sur/)).toBeInTheDocument();
  });

  test('une recette changée ailleurs : rien n’est écrit, et l’on peut repartir de la dernière version', async () => {
    jest.mocked(saveEditedRecipe).mockRejectedValue(new RecipeEditError('changed', 'Cette recette a changé depuis que tu l’as ouverte. Rien n’a été enregistré cette fois.'));
    const name = await ready();
    fireEvent.change(name, { target: { value: 'Ma version' } });
    save();
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('a changé depuis que tu l’as ouverte');
    expect(name).toHaveValue('Ma version');
    jest.mocked(readEditableRecipe).mockResolvedValue({ ...RECIPE, name: 'Leur version', updatedAt: '2026-12-11T10:30:00+00:00' });
    fireEvent.click(within(alert).getByRole('button', { name: 'Repartir de la dernière version' }));
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Nom' })).toHaveValue('Leur version'));
    expect(screen.getByRole('heading', { level: 1, name: 'Modifier la recette' })).toHaveFocus();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  test('une coupure : le brouillon reste, avec un message', async () => {
    jest.mocked(saveEditedRecipe).mockRejectedValue(new TypeError('Failed to fetch'));
    const name = await ready();
    fireEvent.change(name, { target: { value: 'Ma version' } });
    save();
    expect(await screen.findByRole('alert')).toHaveTextContent('L’enregistrement n’a pas pu être confirmé. Vérifie ta connexion, puis réessaie.');
    expect(name).toHaveValue('Ma version');
    expect(screen.getByRole('button', { name: 'Enregistrer' })).not.toHaveAttribute('aria-busy');
  });
});

describe('Annuler', () => {
  test('sans changement, on revient tout de suite', async () => {
    await ready();
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(await screen.findByText(/Arrivée sur \/kitchen\/recipes\/r1/)).toBeInTheDocument();
  });

  test('avec des changements, on confirme d’abord ; « Continuer à modifier » rend le focus à « Annuler »', async () => {
    const name = await ready();
    fireEvent.change(name, { target: { value: 'Autre' } });
    const cancel = screen.getByRole('button', { name: 'Annuler' });
    fireEvent.click(cancel);
    const sheet = screen.getByRole('dialog', { name: 'Abandonner les modifications ?' });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Continuer à modifier' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(cancel).toHaveFocus();
    expect(name).toHaveValue('Autre');
    fireEvent.click(cancel);
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Abandonner' }));
    expect(await screen.findByText(/Arrivée sur \/kitchen\/recipes\/r1/)).toBeInTheDocument();
    expect(saveEditedRecipe).not.toHaveBeenCalled();
  });

  test('revenir à la valeur lue efface le changement : plus de confirmation', async () => {
    const name = await ready();
    fireEvent.change(name, { target: { value: 'Autre' } });
    fireEvent.change(name, { target: { value: 'Sauce tomate' } });
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(await screen.findByText(/Arrivée sur/)).toBeInTheDocument();
  });
});

describe('les lignes', () => {
  test('un ingrédient ajouté prend le focus ; retiré, le focus va au suivant, sinon au précédent', async () => {
    await ready();
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter un ingrédient' }));
    const third = screen.getByRole('textbox', { name: 'Ingrédient 3' });
    await waitFor(() => expect(third).toHaveFocus());
    fireEvent.click(screen.getByRole('button', { name: 'Retirer l’ingrédient Tomates concassées' }));
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Ingrédient 1' })).toHaveFocus());
    expect(screen.getByRole('textbox', { name: 'Ingrédient 1' })).toHaveValue('Huile d’olive');
    fireEvent.click(screen.getByRole('button', { name: 'Retirer l’ingrédient 2' }));
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Ingrédient 1' })).toHaveFocus());
    // La dernière ligne ne se retire pas : son bouton est désactivé.
    expect(screen.getByRole('button', { name: 'Retirer l’ingrédient Huile d’olive' })).toBeDisabled();
  });

  test('une étape ajoutée prend le focus ; une étape vide ne part pas', async () => {
    await ready();
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter une étape' }));
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Étape 3' })).toHaveFocus());
    save();
    await waitFor(() => expect(saveEditedRecipe).toHaveBeenCalled());
    expect(jest.mocked(saveEditedRecipe).mock.calls[0][2].steps).toEqual(['Chauffer l’huile.', 'Ajouter les tomates.']);
  });
});

describe('les relectures et les départs imprévus', () => {
  test('une relecture de fond (reconnexion, changement annoncé) ne remplace pas le brouillon', async () => {
    const name = await ready();
    fireEvent.change(name, { target: { value: 'Ma version' } });
    jest.mocked(readEditableRecipe).mockResolvedValue({ ...RECIPE, name: 'Leur version', updatedAt: '2026-12-11T10:30:00+00:00' });
    await act(async () => { await client.refetchQueries({ queryKey: ['recipe-edit'] }); });
    expect(readEditableRecipe).toHaveBeenCalledTimes(2);
    // Laisser React rendre ce que la relecture a apporté : le brouillon, lui, doit rester.
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });
    expect(screen.getByRole('textbox', { name: 'Nom' })).toHaveValue('Ma version');
  });

  test('le geste retour avec des changements demande d’abord ; sans changement, il part', async () => {
    const router = showInDataRouter();
    const name = await screen.findByRole('textbox', { name: 'Nom' });
    fireEvent.change(name, { target: { value: 'Autre' } });
    await act(async () => { await router.navigate(-1); });
    const sheet = await screen.findByRole('dialog', { name: 'Abandonner les modifications ?' });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Continuer à modifier' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(router.state.location.pathname).toBe('/kitchen/recipes/r1/edit');
    expect(screen.getByRole('textbox', { name: 'Nom' })).toHaveValue('Autre');
    await act(async () => { await router.navigate(-1); });
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Abandonner' }));
    expect(await screen.findByText('Arrivée sur /kitchen/recipes/r1?source=recipes')).toBeInTheDocument();
  });

  test('un enregistrement réussi passe la garde et ne revient qu’une fois en arrière', async () => {
    const router = showInDataRouter();
    fireEvent.change(await screen.findByRole('textbox', { name: 'Nom' }), { target: { value: 'Autre' } });
    save();
    expect(await screen.findByText('Arrivée sur /kitchen/recipes/r1?source=recipes')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(router.state.location.pathname).toBe('/kitchen/recipes/r1');
  });

  test('parti par le geste retour pendant l’envoi : la réponse ne fait pas repartir une seconde fois', async () => {
    let finish: (value: string) => void = () => undefined;
    jest.mocked(saveEditedRecipe).mockReturnValue(new Promise(resolve => { finish = resolve; }));
    const router = showInDataRouter();
    fireEvent.change(await screen.findByRole('textbox', { name: 'Nom' }), { target: { value: 'Autre' } });
    save();
    await act(async () => { await router.navigate(-1); });
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Abandonner' }));
    expect(await screen.findByText('Arrivée sur /kitchen/recipes/r1?source=recipes')).toBeInTheDocument();
    await act(async () => { finish('2026-12-11T11:00:00+00:00'); });
    // L'enregistrement était parti : il l'a été, et on le dit ; mais on reste sur la fiche.
    expect(toast).toHaveBeenCalledWith('Recette enregistrée.');
    expect(router.state.location.pathname).toBe('/kitchen/recipes/r1');
  });

  test('une erreur de temps se dit une fois, sous la rangée des trois temps', async () => {
    await ready();
    const cook = screen.getByRole('textbox', { name: 'Cuisson' });
    fireEvent.change(cook, { target: { value: '20000' } });
    save();
    await waitFor(() => expect(cook).toHaveFocus());
    expect(cook).toHaveAccessibleDescription('En minutes, de 0 à 10 080 (une semaine).');
    expect(screen.getAllByText('En minutes, de 0 à 10 080 (une semaine).')).toHaveLength(1);
  });
});
