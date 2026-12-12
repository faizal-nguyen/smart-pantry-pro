import { useParams, useSearchParams } from 'react-router-dom';
import RecipeLifecycleProvider from '@/components/recipes/RecipeLifecycleProvider';
import RecipeScreen from '@/components/kitchen-ui/recipe/RecipeScreen';
import { useAuthenticatedUser } from '@/hooks/useAuthenticatedUser';

/** La fiche d'une recette. Tout repart de zéro quand le compte ou la recette exacte change. */
export default function RecipeDetail() {
  const { id } = useParams<{ id: string }>();
  const [params] = useSearchParams();
  const user = useAuthenticatedUser();
  const key = user.id + ':' + id + ':' + (params.get('source') ?? 'auto');
  // La fiche montre l'état propre de la recette, jamais les contraintes de « Pour toi » (V11-03 E1).
  return <RecipeLifecycleProvider eligibility={false}><RecipeScreen key={key} id={id} /></RecipeLifecycleProvider>;
}
