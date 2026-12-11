import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import RecipeEdit from '../RecipeEdit';

// `/kitchen/recipes/:id/edit` : l'édition de la nouvelle interface, ou l'écran actuel, selon l'interface choisie.
let mockV2 = true;
jest.mock('@/hooks/useUiVersion', () => ({ useUiV2: () => mockV2 }));
jest.mock('@/components/kitchen-ui/recipe-edit/RecipeEditScreen', () => ({ __esModule: true, default: () => <p>Nouvelle édition</p> }));
// Sans recette chargée, l'écran actuel le dit : assez pour le reconnaître.
jest.mock('@/hooks/useRecipes', () => ({ useRecipes: () => ({ recipes: [] }) }));
jest.mock('@/integrations/supabase/client', () => ({ supabase: {} }));
jest.mock('@/lib/photoUpload', () => ({ PhotoUploadError: class extends Error {}, uploadRecipePhoto: jest.fn() }));

const show = () => render(
  <MemoryRouter initialEntries={['/kitchen/recipes/r1/edit']}>
    <Routes><Route path="/kitchen/recipes/:id/edit" element={<RecipeEdit />} /></Routes>
  </MemoryRouter>,
);

test('dans la nouvelle interface, c’est la nouvelle édition', async () => {
  mockV2 = true;
  show();
  expect(await screen.findByText('Nouvelle édition')).toBeInTheDocument();
});

test('dans l’ancienne, l’écran actuel reste', () => {
  mockV2 = false;
  show();
  expect(screen.getByRole('heading', { name: 'Recette non trouvée' })).toBeInTheDocument();
  expect(screen.queryByText('Nouvelle édition')).toBeNull();
});
