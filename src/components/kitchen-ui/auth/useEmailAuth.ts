import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { routineDestination } from '@/lib/routineRoutes';
import { useAuthSessionOptional } from '@/hooks/useAuthenticatedUser';
import { authErrorMessage, authFieldErrors, confirmationRedirect, type AuthFieldErrors, type AuthMode } from './authModel';

/**
 * Connexion et inscription par e-mail, comme l'écran actuel : même serveur, même adresse de retour (`returnTo`),
 * même lien de confirmation. Une session déjà ouverte part directement vers l'adresse demandée.
 */
export function useEmailAuth() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const destination = routineDestination(params.get('returnTo'));
  const { user } = useAuthSessionOptional();
  useEffect(() => { if (user) navigate(destination, { replace: true }); }, [user, destination, navigate]);

  const [mode, setModeState] = useState<AuthMode>('sign-in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<AuthFieldErrors>({});
  /** L'adresse à qui le lien de confirmation vient d'être envoyé. */
  const [sentTo, setSentTo] = useState<string | null>(null);
  const sending = useRef(false);

  const setMode = useCallback((next: AuthMode) => {
    if (sending.current) return;
    setModeState(next);
    setError(null);
    setFieldErrors({});
    setSentTo(null);
  }, []);

  const changeEmail = useCallback((value: string) => {
    setEmail(value);
    setFieldErrors(current => (current.email ? { ...current, email: undefined } : current));
  }, []);
  const changePassword = useCallback((value: string) => {
    setPassword(value);
    setFieldErrors(current => (current.password ? { ...current, password: undefined } : current));
  }, []);

  /** Rend les erreurs de champ, pour que l'écran donne le focus au premier champ à corriger. */
  const submit = useCallback(async (): Promise<AuthFieldErrors> => {
    if (sending.current) return {};
    const invalid = authFieldErrors(email, password);
    setFieldErrors(invalid);
    setError(null);
    if (invalid.email || invalid.password) return invalid;
    const address = email.trim();
    sending.current = true;
    setBusy(true);
    try {
      if (mode === 'sign-in') {
        const { error: refused } = await supabase.auth.signInWithPassword({ email: address, password });
        if (refused) setError(authErrorMessage(refused));
        else navigate(destination, { replace: true });
      } else {
        const { error: refused } = await supabase.auth.signUp({
          email: address,
          password,
          options: { emailRedirectTo: confirmationRedirect(window.location.origin, destination) },
        });
        if (refused) setError(authErrorMessage(refused));
        else {
          setPassword('');
          setSentTo(address);
        }
      }
    } catch (failure) {
      setError(authErrorMessage(failure));
    } finally {
      sending.current = false;
      setBusy(false);
    }
    return {};
  }, [destination, email, mode, navigate, password]);

  /** Après la confirmation : retour à la connexion, l'adresse déjà remplie. */
  const backToSignIn = useCallback(() => {
    setModeState('sign-in');
    setSentTo(null);
    setError(null);
  }, []);

  return { mode, setMode, email, changeEmail, password, changePassword, busy, error, fieldErrors, sentTo, submit, backToSignIn };
}
