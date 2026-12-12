import { Navigate, useLocation } from 'react-router-dom';
import { useNutritionProfile } from '@/hooks/useNutritionProfile';
import { firstLaunchNeeded } from './onboardingModel';
import { readFirstLaunch } from './firstLaunchStorage';

/**
 * Envoie un compte neuf au premier lancement, une fois son profil lu (jamais pendant le chargement ni sur une
 * erreur), en gardant l'adresse demandée pour y revenir ensuite. Il ne bloque pas l'affichage : un compte déjà
 * installé ne l'attend jamais.
 */
export function FirstLaunchGate({ owner }: { owner: string }) {
  const location = useLocation();
  const profile = useNutritionProfile({ live: false });
  const read = profile.data?.profile;
  if (!read || read.user_id !== owner || !firstLaunchNeeded(read.origin, readFirstLaunch(owner).status)) return null;
  return <Navigate to="/onboarding" replace state={{ from: location.pathname + location.search + location.hash }} />;
}
