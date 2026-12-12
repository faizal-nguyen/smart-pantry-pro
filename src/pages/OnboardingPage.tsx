import { Navigate } from 'react-router-dom';
import { PageLoader } from '@/components/layout/PageLoader';
import { OnboardingScreen } from '@/components/kitchen-ui/onboarding/OnboardingScreen';
import { useAuthSessionOptional } from '@/hooks/useAuthenticatedUser';

/** Le premier lancement : il enregistre dans le profil, il demande donc un compte connecté. */
export default function OnboardingPage() {
  const { user, isLoading } = useAuthSessionOptional();
  if (isLoading) return <PageLoader />;
  if (!user) return <Navigate to={`/auth?returnTo=${encodeURIComponent('/onboarding')}`} replace />;
  return <OnboardingScreen key={user.id} owner={user.id} />;
}
