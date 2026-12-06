import {fireEvent,render,screen,waitFor} from '@testing-library/react';
import RecipeLibraryActions from '../RecipeLibraryActions';
const mockSave=jest.fn();let mockState:unknown;let mockStateFor:(recipe:{id:string;source:string})=>unknown=()=>mockState;
jest.mock('@/hooks/useAuthenticatedUser',()=>({useAuthenticatedUser:()=>({id:'owner'})}));
jest.mock('@/hooks/useRecipeLifecycle',()=>({useRecipeLifecycle:()=>({stateFor:(recipe:{id:string;source:string})=>mockStateFor(recipe),save:mockSave,isLoading:false,isError:false})}));
jest.mock('../AfterCookingFeedback',()=>({__esModule:true,default:()=> <button>À refaire</button>}));
const recipe={id:'00000000-0000-4000-8000-000000000001',source:'recipes' as const};
beforeEach(()=>{mockState=undefined;mockStateFor=()=>mockState;mockSave.mockReset().mockResolvedValue(undefined);});
test('saving an intention does not record cooking, and a queued recipe can be removed',async()=>{
 const view=render(<RecipeLibraryActions recipe={recipe} name="Lo Mein"/>);
 fireEvent.click(screen.getByRole('button'));await waitFor(()=>expect(mockSave).toHaveBeenCalledWith(recipe,'queue'));
 view.unmount();mockState={queued_at:'2026-11-13T12:00:00Z'};
 render(<RecipeLibraryActions recipe={recipe} name="Lo Mein"/>);fireEvent.click(screen.getByRole('button'));await waitFor(()=>expect(mockSave).toHaveBeenLastCalledWith(recipe,'unqueue'));
});
test('cooking needs explicit confirmation and then offers the existing repeat feedback',async()=>{
 render(<RecipeLibraryActions recipe={recipe} name="Lo Mein" detail/>);
 expect(screen.getByText('Aucune préparation enregistrée.')).toBeVisible();
 fireEvent.click(screen.getByRole('button',{name:'Je l’ai faite'}));expect(mockSave).not.toHaveBeenCalled();
 expect(screen.getByRole('dialog')).toHaveTextContent('La mise à jour du stock');
 fireEvent.click(screen.getByRole('button',{name:'Confirmer : je l’ai faite'}));
 await waitFor(()=>expect(mockSave).toHaveBeenCalledWith(recipe,'cooked'));
 expect(await screen.findByRole('button',{name:'À refaire'})).toBeVisible();
});
test('a saved catalogue recipe shows the envie put on its catalogue reference, and removing it clears that one',async()=>{
 // Recipe fix 2026-12-06: queued from the catalogue card, then saved: the saved card must not offer to queue it again.
 const saved={id:'00000000-0000-4000-8000-000000000002',source:'user_recipes' as const},catalogue={id:'00000000-0000-4000-8000-000000000003',source:'recipes_catalog' as const};
 mockStateFor=r=>r.source==='recipes_catalog'&&r.id===catalogue.id?{queued_at:'2026-12-06T10:00:00Z'}:undefined;
 render(<RecipeLibraryActions recipe={saved} queuedAs={catalogue} name="Riz simple"/>);
 const button=screen.getByRole('button',{name:'Retirer de À cuisiner bientôt : Riz simple'});
 expect(button).toHaveAttribute('aria-pressed','true');
 fireEvent.click(button);
 await waitFor(()=>expect(mockSave).toHaveBeenCalledWith(catalogue,'unqueue'));
 expect(mockSave).toHaveBeenCalledTimes(1);
});
test('a saved catalogue recipe queued on both references leaves the selection entirely',async()=>{
 const saved={id:'00000000-0000-4000-8000-000000000002',source:'user_recipes' as const},catalogue={id:'00000000-0000-4000-8000-000000000003',source:'recipes_catalog' as const};
 mockStateFor=()=>({queued_at:'2026-12-06T10:00:00Z'});
 render(<RecipeLibraryActions recipe={saved} queuedAs={catalogue} name="Riz simple"/>);
 fireEvent.click(screen.getByRole('button',{name:'Retirer de À cuisiner bientôt : Riz simple'}));
 await waitFor(()=>expect(mockSave).toHaveBeenCalledTimes(2));
 expect(mockSave).toHaveBeenCalledWith(saved,'unqueue');expect(mockSave).toHaveBeenCalledWith(catalogue,'unqueue');
});
test('without an envie on either reference, queuing targets the saved recipe',async()=>{
 const saved={id:'00000000-0000-4000-8000-000000000002',source:'user_recipes' as const},catalogue={id:'00000000-0000-4000-8000-000000000003',source:'recipes_catalog' as const};
 render(<RecipeLibraryActions recipe={saved} queuedAs={catalogue} name="Riz simple"/>);
 fireEvent.click(screen.getByRole('button',{name:'Ajouter à À cuisiner bientôt : Riz simple'}));
 await waitFor(()=>expect(mockSave).toHaveBeenCalledWith(saved,'queue'));
});
