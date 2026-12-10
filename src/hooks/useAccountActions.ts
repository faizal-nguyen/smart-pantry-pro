import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { User } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { usePersonalization } from '@/hooks/usePersonalization';
import { forgetFirstLaunch } from '@/components/kitchen-ui/onboarding/firstLaunchStorage';

export const LOGOUT_ERROR = 'Impossible de se déconnecter. Réessaie.';
export const RESET_ERROR = 'Impossible de réinitialiser les préférences sur cet appareil. Réessaie.';

/**
 * Déconnexion et reprise de l'accueil, partagées par la rubrique Compte des deux interfaces.
 * Chaque action rend `true` quand elle a abouti (la navigation est alors lancée).
 */
export function useAccountActions(user: Pick<User, 'id'>) {
  const navigate = useNavigate();
  const { clearPersonalizationData } = usePersonalization();
  const [logoutPending, setLogoutPending] = useState(false);
  // Verrou synchrone : deux appuis dans le même instant, avant le nouveau rendu, n'envoient qu'une déconnexion.
  const logoutLock = useRef(false);
  const [accountError, setAccountError] = useState<string | null>(null);

  /**
   * Efface les réponses du premier lancement et les préférences gardées sur cet appareil, puis relance
   * l'accueil. Le profil serveur ne change pas.
   */
  const resetOnboarding = (): boolean => {
    try {
      setAccountError(null);
      clearPersonalizationData();
      localStorage.removeItem(`v10-draft:${user.id}:onboarding`);
      forgetFirstLaunch(user.id);
      localStorage.removeItem('skipOnboarding');
      navigate('/onboarding');
      return true;
    } catch {
      setAccountError(RESET_ERROR);
      return false;
    }
  };

  const signOut = async (): Promise<boolean> => {
    if (logoutLock.current) return false;
    logoutLock.current = true;
    setLogoutPending(true);
    setAccountError(null);
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      // AuthSessionProvider clears private views. Same-account drafts and
      // uncertain commands survive; another sign-in purges their working keys.
      navigate('/auth');
      return true;
    } catch {
      setAccountError(LOGOUT_ERROR);
      return false;
    } finally {
      logoutLock.current = false;
      setLogoutPending(false);
    }
  };

  return { logoutPending, accountError, setAccountError, resetOnboarding, signOut };
}
