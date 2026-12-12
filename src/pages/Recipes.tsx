/** Page Recettes : la bibliothèque, et sous `?tab=import` ou `?tab=discover` l'ajout et la découverte. */
import { useSearchParams } from 'react-router-dom';
import RecipeLifecycleProvider from '@/components/recipes/RecipeLifecycleProvider';
import RecipesScreen from '@/components/kitchen-ui/recipes/RecipesScreen';

export default function Recipes() {
  const [searchParams] = useSearchParams();
  const tab = searchParams.get('tab');
  // La page montre « À redécouvrir » dès l'ouverture : elle lit les contraintes du profil, sauf pour l'import et la découverte.
  return <RecipeLifecycleProvider eligibility={tab !== 'import' && tab !== 'discover'}><RecipesScreen /></RecipeLifecycleProvider>;
}
