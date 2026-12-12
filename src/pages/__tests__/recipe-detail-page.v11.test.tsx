// Retrait de l'ancienne interface (2026-12-12) : la page de la fiche n'était rendue que par recipe-detail.v10,
// supprimé avec l'ancienne fiche. Elle monte la fiche de la refonte, sans les contraintes de « Pour toi », et la
// remet à zéro quand le compte ou la recette exacte (identifiant, source) change.
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import RecipeDetail from '../RecipeDetail';

const mounts: string[] = [];
const user = { id: 'compte-1' };
let goTo: (to: string) => void = () => undefined;

jest.mock('@/hooks/useAuthenticatedUser', () => ({ useAuthenticatedUser: () => user }));
jest.mock('@/components/recipes/RecipeLifecycleProvider', () => ({
  __esModule: true,
  default: ({ eligibility, children }: { eligibility: boolean; children: React.ReactNode }) => <div data-testid="lifecycle" data-eligibility={String(eligibility)}>{children}</div>,
}));
jest.mock('@/components/kitchen-ui/recipe/RecipeScreen', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  function RecipeScreenMock({ id }: { id?: string }) {
    useEffect(() => { mounts.push(id ?? ''); }, []);
    return <p>fiche {id}</p>;
  }
  return { __esModule: true, default: RecipeScreenMock };
});

function Navigator() {
  const navigate = useNavigate();
  goTo = navigate;
  return null;
}

const tree = (path: string) => <MemoryRouter initialEntries={[path]}><Navigator /><Routes><Route path="/kitchen/recipes/:id" element={<RecipeDetail />} /></Routes></MemoryRouter>;
const renderAt = (path: string) => render(tree(path));

beforeEach(() => { mounts.length = 0; user.id = 'compte-1'; });

test('la fiche de la refonte, sans les contraintes de « Pour toi »', () => {
  renderAt('/kitchen/recipes/r1?source=recipes');
  expect(screen.getByText('fiche r1')).toBeInTheDocument();
  expect(screen.getByTestId('lifecycle')).toHaveAttribute('data-eligibility', 'false');
});

test('une autre recette, la même recette d’une autre source ou un autre compte repartent de zéro', () => {
  const view = renderAt('/kitchen/recipes/r1?source=recipes');
  expect(mounts).toEqual(['r1']);
  act(() => goTo('/kitchen/recipes/r1?source=recipes&from=menu'));
  expect(mounts).toEqual(['r1']);
  act(() => goTo('/kitchen/recipes/r2?source=recipes'));
  expect(mounts).toEqual(['r1', 'r2']);
  act(() => goTo('/kitchen/recipes/r2?source=catalog'));
  expect(mounts).toEqual(['r1', 'r2', 'r2']);
  // Même adresse, autre compte : la fiche repart de zéro.
  user.id = 'compte-2';
  view.rerender(tree('/kitchen/recipes/r2?source=catalog'));
  expect(mounts).toEqual(['r1', 'r2', 'r2', 'r2']);
  view.rerender(tree('/kitchen/recipes/r2?source=catalog'));
  expect(mounts).toEqual(['r1', 'r2', 'r2', 'r2']);
});
