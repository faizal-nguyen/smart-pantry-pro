import {useContext,type ReactNode} from 'react';
import {RecipeLifecycleContext} from '@/contexts/RecipeLifecycleContext';
import {useRecipeLifecycleData} from '@/hooks/useRecipeLifecycle';
export default function RecipeLifecycleProvider({children}:{children:ReactNode}){
  const value=useRecipeLifecycleData();return <RecipeLifecycleContext.Provider value={value}>{children}</RecipeLifecycleContext.Provider>;
}
/** Recipe fix 2026-12-06: reuses the page's selection when there is one, otherwise reads it once for this part of the screen. */
export function OptionalRecipeLifecycleProvider({children}:{children:ReactNode}){
  return useContext(RecipeLifecycleContext)?<>{children}</>:<RecipeLifecycleProvider>{children}</RecipeLifecycleProvider>;
}
