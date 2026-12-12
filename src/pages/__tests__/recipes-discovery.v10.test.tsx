const mockEligibility: (boolean | undefined)[] = [];
jest.mock('@/components/recipes/RecipeLifecycleProvider',()=>({__esModule:true,default:({children,eligibility}:{children:React.ReactNode;eligibility?:boolean})=>{mockEligibility.push(eligibility);return <>{children}</>;}}));
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
// La page Recettes, sous `?tab=import` et `?tab=discover` (l'accueil a ses propres tests : recipes-screen.v11).
import Recipes from '../Recipes';
import { OWNER, OTHER } from '@/components/recipes/discovery/__tests__/fixtures';

let mockOwner = OWNER;
const mockAddRecipe = jest.fn();
const mockToastError = jest.fn();
jest.mock('@/hooks/useAuthenticatedUser', () => ({ useAuthenticatedUser: () => ({ id: mockOwner }) }));
jest.mock('@/integrations/supabase/client', () => ({ supabase: { auth: {} } }));
jest.mock('@/lib/api', () => ({ apiGet: jest.fn(), apiPost: jest.fn(), ApiError: class extends Error {} }));
jest.mock('motion-plus/react', () => ({ AnimateNumber: () => null, Carousel: () => null }));
jest.mock('sonner', () => ({ toast: Object.assign(jest.fn(), { error: (...args: unknown[]) => mockToastError(...args), success: jest.fn() }) }));
// L'import et la découverte ne lisent ni toute la bibliothèque ni les copies enregistrées.
jest.mock('@/hooks/useUserRecipes', () => ({ useUserRecipes: () => { throw new Error('the recipes page must not read the saved copies'); } }));
jest.mock('@/hooks/useRecipes', () => ({ useRecipes: () => { mockAddRecipe(); throw new Error('the recipes page must not read every recipe'); } }));
jest.mock('@/hooks/useSocialRecipeImports', () => ({ useSocialRecipeImports: () => ({ pendingCount: 0 }) }));
jest.mock('@/components/kitchen-ui/recipes/RecipesHome', () => ({ RecipesHome: () => <div>Accueil Recettes</div> }));
jest.mock('@/components/recipes/discovery/RecipeDiscovery', () => ({ __esModule: true, default: () => <div>Découverte montée</div> }));
jest.mock('@/components/recipes/discovery/DiscoveryDraftEditor', () => ({ __esModule: true, default: ({ owner, prepared }: { owner: string; prepared: { import: { id: string }; draft: { version: number } } }) => <div>Éditeur canonique {owner} {prepared.import.id} révision {prepared.draft.version}</div> }));
jest.mock('@/components/recipes/tabs/RecipeImportTab', () => ({ __esModule: true, default: ({ onVerifyDraft }: { onVerifyDraft: (payload: unknown) => void }) => {
  const fixture = jest.requireActual('@/components/recipes/discovery/__tests__/fixtures');
  return <button onClick={() => onVerifyDraft({ import: fixture.socialImport, draft: fixture.draftRow })}>Vérifier l’import du test</button>;
} }));
function show(route: string) { return render(<MemoryRouter initialEntries={[route]}><Recipes /></MemoryRouter>); }
beforeEach(() => { mockOwner = OWNER; mockEligibility.length = 0; jest.clearAllMocks(); });

test('the discover URL opens the mounted discovery surface, with its title and the way back to the recipes', async () => {
  show('/kitchen/recipes?tab=discover');
  expect(await screen.findByText('Découverte montée')).toBeVisible();
  expect(screen.getByRole('heading', { name: 'Découvrir', level: 1 })).toBeVisible();
  expect(screen.getByRole('link', { name: 'Recettes' })).toHaveAttribute('href', '/kitchen/recipes');
});
test('historical import verification keeps import identity and revision instead of calling legacy direct persistence', async () => {
  show('/kitchen/recipes?tab=import');
  fireEvent.click(await screen.findByRole('button', { name: 'Vérifier l’import du test' }));
  expect(await screen.findByText(/Éditeur canonique.*révision 3/)).toBeVisible();
  expect(mockAddRecipe).not.toHaveBeenCalled();
});
test('an import belonging to the previous account cannot open its editor under a different account', async () => {
  mockOwner = OTHER;
  show('/kitchen/recipes?tab=import');
  fireEvent.click(await screen.findByRole('button', { name: 'Vérifier l’import du test' }));
  expect(screen.queryByText(/Éditeur canonique/)).not.toBeInTheDocument();
  expect(mockToastError).toHaveBeenCalledWith('Brouillon indisponible', expect.anything());
  expect(mockAddRecipe).not.toHaveBeenCalled();
});
test('the home asks for the profile constraints; the import and the discovery skip that computation', () => {
  const view = show('/kitchen/recipes');
  expect(screen.getByText('Accueil Recettes')).toBeVisible();
  expect(mockEligibility[mockEligibility.length - 1]).toBe(true);
  view.unmount();
  for (const route of ['/kitchen/recipes?tab=import', '/kitchen/recipes?tab=discover']) {
    const other = show(route);
    expect([route, mockEligibility[mockEligibility.length - 1]]).toEqual([route, false]);
    other.unmount();
  }
  // Une ancienne adresse (?tab=inbox, avant la refonte « import ») ouvre l'accueil : l'éligibilité suit ce qui s'affiche.
  const legacy = show('/kitchen/recipes?tab=inbox');
  expect(screen.getByText('Accueil Recettes')).toBeVisible();
  expect(mockEligibility[mockEligibility.length - 1]).toBe(true);
  legacy.unmount();
});
