import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuthSessionOptional } from '@/hooks/useAuthenticatedUser';
import { RESET_PATH } from './authModel';
import { clearRecovery, isRecoveryPending } from './recoveryFlag';

/**
 * Un onglet ouvert par un lien de réinitialisation reste sur la page du nouveau mot de passe tant qu'il n'est pas
 * choisi (ou la récupération annulée) : même si le serveur a renvoyé vers l'adresse du site, et à chaque
 * navigation. Les autres onglets ne bougent pas. Sans session, l'indicateur n'a plus d'objet.
 */
export function useRecoveryRedirect() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { user, isLoading } = useAuthSessionOptional();
  useEffect(() => {
    if (isLoading) return;
    if (!user) { clearRecovery(); return; }
    if (isRecoveryPending() && pathname !== RESET_PATH) navigate(RESET_PATH, { replace: true });
  }, [user, isLoading, pathname, navigate]);
}
