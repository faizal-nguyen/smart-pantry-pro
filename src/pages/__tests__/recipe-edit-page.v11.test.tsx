import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import RecipeEdit from '../RecipeEdit';

// `/kitchen/recipes/:id/edit` : la page monte l'écran d'édition.
jest.mock('@/components/kitchen-ui/recipe-edit/RecipeEditScreen', () => ({ __esModule: true, default: () => <p>Édition de la recette</p> }));

test('la page monte l’écran d’édition', () => {
  render(
    <MemoryRouter initialEntries={['/kitchen/recipes/r1/edit']}>
      <Routes><Route path="/kitchen/recipes/:id/edit" element={<RecipeEdit />} /></Routes>
    </MemoryRouter>,
  );
  expect(screen.getByText('Édition de la recette')).toBeInTheDocument();
});
