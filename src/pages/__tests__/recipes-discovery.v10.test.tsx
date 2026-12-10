const mockEligibility: (boolean | undefined)[] = [];
jest.mock('@/components/recipes/RecipeLifecycleProvider',()=>({__esModule:true,default:({children,eligibility}:{children:React.ReactNode;eligibility?:boolean})=>{mockEligibility.push(eligibility);return <>{children}</>;}}));
jest.mock('@/components/recipes/RecipePendingChoice',()=>({__esModule:true,default:()=>null}));
jest.mock('@/components/recipes/RecipeInspiration',()=>({__esModule:true,default:()=> <div>Idées du test</div>}));
jest.mock('@/components/recipes/RecipeSoon',()=>({__esModule:true,default:()=> <div>Envies du test</div>}));
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
// L'interface actuelle : la nouvelle (par défaut) a ses propres tests (recipes-screen.v11).
jest.mock('@/hooks/useUiVersion', () => ({ useUiV2: () => false }));
import Recipes from '../Recipes';
import { OWNER, OTHER } from '@/components/recipes/discovery/__tests__/fixtures';

let mockOwner = OWNER;
const mockAddRecipe = jest.fn();
jest.mock('@/hooks/useAuthenticatedUser', () => ({ useAuthenticatedUser: () => ({ id: mockOwner }) }));
const mockAddCatalog = jest.fn();
// V11-03 E1: the page reads neither the whole library nor the saved copies; the server pages do.
jest.mock('@/hooks/useUserRecipes', () => ({ useUserRecipes: () => { throw new Error('the recipes page must not read the saved copies'); } }));
jest.mock('@/hooks/useRecipes', () => ({ useRecipes: () => { mockAddRecipe(); throw new Error('the recipes page must not read every recipe'); } }));
jest.mock('@/hooks/useAddCatalogRecipe', () => ({ useAddCatalogRecipe: () => ({ mutate: mockAddCatalog, isPending: false }) }));
jest.mock('@/hooks/useSocialRecipeImports', () => ({ useSocialRecipeImports: () => ({ pendingCount: 0 }) }));
jest.mock('@/components/recipes/RoutineRecipeLibrary', () => ({ __esModule: true, default: ({ onAdd }: { onAdd: (id: string, name: string) => void }) => <div>Bibliothèque du test<button onClick={() => onAdd('catalog-1', 'Soupe')}>Enregistrer la soupe</button></div> }));
jest.mock('@/components/recipes/discovery/RecipeDiscovery', () => ({ __esModule: true, default: () => <div>Découverte montée</div> }));
jest.mock('@/components/recipes/discovery/DiscoveryDraftEditor', () => ({ __esModule: true, default: ({ owner, prepared }: { owner: string; prepared: { import: { id: string }; draft: { version: number } } }) => <div>Éditeur canonique {owner} {prepared.import.id} révision {prepared.draft.version}</div> }));
jest.mock('@/components/recipes/tabs/RecipeImportTab', () => ({ __esModule: true, default: ({ onVerifyDraft }: { onVerifyDraft: (payload: unknown) => void }) => {
  const fixture = jest.requireActual('@/components/recipes/discovery/__tests__/fixtures');
  return <button onClick={() => onVerifyDraft({ import: fixture.socialImport, draft: fixture.draftRow })}>Vérifier l’import du test</button>;
} }));
function show(route: string) { return render(<MemoryRouter initialEntries={[route]}><Recipes /></MemoryRouter>); }
beforeEach(() => { mockOwner = OWNER; mockEligibility.length = 0; jest.clearAllMocks(); });

test('the discover URL opens the mounted discovery surface while preserving library and import navigation', async () => {
  show('/kitchen/recipes?tab=discover');
  expect(await screen.findByText('Découverte montée')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Découvrir des sources' })).toBeVisible();
  expect(screen.getByRole('tab', { name: 'Bibliothèque' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Importer' })).toBeVisible();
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
  expect(mockAddRecipe).not.toHaveBeenCalled();
});

test('the default opens personal inspiration while existing search links still open the full library',()=>{
 const view=show('/kitchen/recipes');expect(screen.getByText('Idées du test')).toBeVisible();view.unmount();
 show('/kitchen/recipes?search=soupe');expect(screen.getByText('Bibliothèque du test')).toBeVisible();
 fireEvent.mouseDown(screen.getByRole('tab',{name:'À cuisiner bientôt'}),{button:0,ctrlKey:false});expect(screen.getByText('Envies du test')).toBeVisible();
});

test('a link carrying only a library filter opens the library (V11-03 E2)', () => {
  for (const route of ['/kitchen/recipes?meal=main', '/kitchen/recipes?diet=vegan', '/kitchen/recipes?time=30', '/kitchen/recipes?protein=tofu', '/kitchen/recipes?difficulty=easy']) {
    const view = show(route);
    expect([route, screen.queryByText('Bibliothèque du test')]).toEqual([route, expect.anything()]);
    view.unmount();
  }
});
test('only « Pour toi » asks for the profile constraints; the library and the other tabs skip that computation', () => {
  const view = show('/kitchen/recipes');
  expect(mockEligibility[mockEligibility.length - 1]).toBe(true);
  fireEvent.mouseDown(screen.getByRole('tab', { name: 'Bibliothèque' }), { button: 0, ctrlKey: false });
  expect(screen.getByText('Bibliothèque du test')).toBeVisible();
  expect(mockEligibility[mockEligibility.length - 1]).toBe(false);
  view.unmount();
  show('/kitchen/recipes?tab=soon');
  expect(mockEligibility[mockEligibility.length - 1]).toBe(false);
});

test('saving a catalogue recipe from the library uses the add command alone', () => {
  show('/kitchen/recipes?tab=library');
  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer la soupe' }));
  expect(mockAddCatalog).toHaveBeenCalledWith({ catalogRecipeId: 'catalog-1' }, expect.objectContaining({ onSuccess: expect.any(Function), onError: expect.any(Function) }));
  expect(mockAddRecipe).not.toHaveBeenCalled();
});
