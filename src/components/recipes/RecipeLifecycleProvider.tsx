import {useContext,type ReactNode} from 'react';
import {RecipeLifecycleContext} from '@/contexts/RecipeLifecycleContext';
import {useRecipeLifecycleData} from '@/hooks/useRecipeLifecycle';
/** `eligibility`: also reads the profile constraints, which only « Pour toi » uses (V11-03 E1). */
export default function RecipeLifecycleProvider({children,eligibility=true}:{children:ReactNode;eligibility?:boolean}){
  const value=useRecipeLifecycleData({eligibility});return <RecipeLifecycleContext.Provider value={value}>{children}</RecipeLifecycleContext.Provider>;
}
/** Recipe fix 2026-12-06: reuses the page's selection when there is one, otherwise reads it once for this part of the screen. */
export function OptionalRecipeLifecycleProvider({children}:{children:ReactNode}){
  return useContext(RecipeLifecycleContext)?<>{children}</>:<RecipeLifecycleProvider>{children}</RecipeLifecycleProvider>;
}
