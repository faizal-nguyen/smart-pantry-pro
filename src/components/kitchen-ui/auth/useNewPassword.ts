import { useCallback, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuthSessionOptional } from '@/hooks/useAuthenticatedUser';
import { authErrorMessage, LINK_EXPIRED_ERROR, linkProblem, passwordFieldError, type LinkProblem } from './authModel';
import { clearRecovery, hasAccessToken, isRecoveryPending } from './recoveryFlag';

/** `offline` : le lien n'a pas pu être lu ; `elsewhere` : une session ordinaire, sans lien de réinitialisation. */
export type NewPasswordStep = 'loading' | LinkProblem | 'offline' | 'form' | 'done' | 'elsewhere';

/**
 * Le nouveau mot de passe, après le lien reçu par e-mail : le client Supabase a ouvert une session de récupération
 * en lisant l'adresse. Un lien expiré ou déjà servi le dit dans l'adresse, ou n'ouvre aucune session. Le formulaire
 * n'est proposé qu'à un onglet ouvert par un lien (`recoveryFlag`), jamais à une session ordinaire.
 */
export function useNewPassword() {
  const navigate = useNavigate();
  const { user, isLoading } = useAuthSessionOptional();
  // L'adresse telle qu'à l'affichage de la page : le client la nettoie après un lien valide.
  const [arrival] = useState(() => ({
    problem: linkProblem(window.location.hash, window.location.search),
    unread: hasAccessToken(window.location.hash),
  }));
  // Lu à l'affichage : l'effacer ensuite (mot de passe enregistré, annulation) ne fait pas passer cette page pour
  // une session ordinaire. Un retour arrière remonte la page, qui le relit alors effacé.
  const [fromLink] = useState(isRecoveryPending);
  const [password, setPasswordState] = useState('');
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  /** La session de récupération a expiré pendant que la page était ouverte. */
  const [lost, setLost] = useState(false);
  const sending = useRef(false);

  const step: NewPasswordStep = arrival.problem
    ?? (isLoading ? 'loading'
      : !user ? (arrival.unread ? 'offline' : 'invalid')
        : lost ? 'expired'
          : done ? 'done'
            : fromLink ? 'form' : 'elsewhere');

  const setPassword = useCallback((value: string) => {
    setPasswordState(value);
    setFieldError(undefined);
  }, []);

  /** Rend l'erreur du champ, pour que l'écran y mette le focus. */
  const submit = useCallback(async (): Promise<string | undefined> => {
    if (sending.current) return undefined;
    const invalid = passwordFieldError(password);
    setFieldError(invalid);
    setError(null);
    if (invalid) return invalid;
    sending.current = true;
    setBusy(true);
    try {
      const { error: refused } = await supabase.auth.updateUser({ password });
      if (!refused) {
        setDone(true);
        setPasswordState('');
        clearRecovery();
      } else if (authErrorMessage(refused) === LINK_EXPIRED_ERROR) setLost(true);
      else setError(authErrorMessage(refused));
    } catch (failure) {
      if (authErrorMessage(failure) === LINK_EXPIRED_ERROR) setLost(true);
      else setError(authErrorMessage(failure));
    } finally {
      sending.current = false;
      setBusy(false);
    }
    return undefined;
  }, [password]);

  /** Pas de nouveau mot de passe : la session ouverte par le lien est fermée sur cet appareil. */
  const cancel = useCallback(async () => {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setError(null);
    try {
      // Hors ligne, le client garde la session et rend une erreur : rien n'est effacé, l'erreur est affichée.
      const { error: refused } = await supabase.auth.signOut({ scope: 'local' });
      if (refused) setError(authErrorMessage(refused));
      else {
        clearRecovery();
        navigate('/auth', { replace: true });
      }
    } catch (failure) {
      setError(authErrorMessage(failure));
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }, [navigate]);

  return { step, email: user?.email ?? '', password, setPassword, fieldError, error, busy, submit, cancel };
}
