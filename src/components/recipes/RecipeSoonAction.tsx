import {useContext} from 'react';
import type {RecipeEvaluationInput} from '@smart/shared';
import {RecipeLifecycleContext} from '@/contexts/RecipeLifecycleContext';
import RecipeLibraryActions from './RecipeLibraryActions';
/** « À cuisiner bientôt » where the selection is known; nothing where it is not read (the home page's first screen). */
export default function RecipeSoonAction({recipe,name}:{recipe:RecipeEvaluationInput['recipe'];name:string}){
  return useContext(RecipeLifecycleContext)?<RecipeLibraryActions recipe={recipe} name={name}/>:null;
}
