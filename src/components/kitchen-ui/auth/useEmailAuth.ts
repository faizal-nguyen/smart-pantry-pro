import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { routineDestination } from '@/lib/routineRoutes';
import { useAuthSessionOptional } from '@/hooks/useAuthenticatedUser';
import {
  authErrorMessage,
  authFieldErrors,
  confirmationRedirect,
  emailFieldError,
  isRepeatedResetRequest,
  resetRedirect,
  type AuthFieldErrors,
  type AuthMode,
} from './authModel';

/** Les identifiants (connexion ou inscription), ou la demande d'un lien pour un nouveau mot de passe. */
export type AuthView = 'credentials' | 'forgot';
export type SentKind = 'confirmation' | 'reset';

/**
 * Connexion et inscription par e-mail, comme l'ancien écran : même serveur, même adresse de retour (`returnTo`),
 * même lien de confirmation. Une session déjà ouverte part directement vers l'adresse demandée. `?oubli=1` ouvre
 * directement la demande d'un nouveau mot de passe (depuis un lien expiré).
 */
export function useEmailAuth() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const destination = routineDestination(params.get('returnTo'));
  const { user } = useAuthSessionOptional();
  useEffect(() => { if (user) navigate(destination, { replace: true }); }, [user, destination, navigate]);

  const [mode, setModeState] = useState<AuthMode>('sign-in');
  const [view, setView] = useState<AuthView>(() => (params.get('oubli') === '1' ? 'forgot' : 'credentials'));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<AuthFieldErrors>({});
  /** L'adresse à qui un lien vient d'être envoyé, et pourquoi. */
  const [sent, setSent] = useState<{ to: string; kind: SentKind } | null>(null);
  const sending = useRef(false);

  const reset = useCallback(() => {
    setError(null);
    setFieldErrors({});
    setSent(null);
  }, []);

  const setMode = useCallback((next: AuthMode) => {
    if (sending.current) return;
    setModeState(next);
    setView('credentials');
    reset();
  }, [reset]);

  const openForgot = useCallback(() => {
    if (sending.current) return;
    setView('forgot');
    reset();
  }, [reset]);

  /** Après un lien envoyé, ou depuis la demande de lien : retour à la connexion, l'adresse déjà remplie. */
  const backToSignIn = useCallback(() => {
    if (sending.current) return;
    setModeState('sign-in');
    setView('credentials');
    reset();
  }, [reset]);

  const changeEmail = useCallback((value: string) => {
    setEmail(value);
    setFieldErrors(current => (current.email ? { ...current, email: undefined } : current));
  }, []);
  const changePassword = useCallback((value: string) => {
    setPassword(value);
    setFieldErrors(current => (current.password ? { ...current, password: undefined } : current));
  }, []);

  /** Un envoi à la fois ; le refus du serveur est traduit, l'erreur réseau aussi. */
  const send = useCallback(async (request: () => Promise<void>) => {
    sending.current = true;
    setBusy(true);
    try {
      await request();
    } catch (failure) {
      setError(authErrorMessage(failure));
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }, []);

  /** Rend les erreurs de champ, pour que l'écran donne le focus au premier champ à corriger. */
  const submit = useCallback(async (): Promise<AuthFieldErrors> => {
    if (sending.current) return {};
    const invalid = authFieldErrors(email, password);
    setFieldErrors(invalid);
    setError(null);
    if (invalid.email || invalid.password) return invalid;
    const address = email.trim();
    await send(async () => {
      if (mode === 'sign-in') {
        const { error: refused } = await supabase.auth.signInWithPassword({ email: address, password });
        if (refused) setError(authErrorMessage(refused));
        else navigate(destination, { replace: true });
        return;
      }
      const { error: refused } = await supabase.auth.signUp({
        email: address,
        password,
        options: { emailRedirectTo: confirmationRedirect(window.location.origin, destination) },
      });
      if (refused) setError(authErrorMessage(refused));
      else {
        setPassword('');
        setSent({ to: address, kind: 'confirmation' });
      }
    });
    return {};
  }, [destination, email, mode, navigate, password, send]);

  /** Le lien pour choisir un nouveau mot de passe. Le serveur répond pareil qu'un compte existe ou non. */
  const requestReset = useCallback(async (): Promise<AuthFieldErrors> => {
    if (sending.current) return {};
    const invalid = emailFieldError(email);
    setFieldErrors(invalid ? { email: invalid } : {});
    setError(null);
    if (invalid) return { email: invalid };
    const address = email.trim();
    await send(async () => {
      const { error: refused } = await supabase.auth.resetPasswordForEmail(address, { redirectTo: resetRedirect(window.location.origin) });
      if (refused && !isRepeatedResetRequest(refused)) setError(authErrorMessage(refused));
      else {
        setPassword('');
        setSent({ to: address, kind: 'reset' });
      }
    });
    return {};
  }, [email, send]);

  return {
    mode, setMode, view, openForgot, backToSignIn,
    email, changeEmail, password, changePassword,
    busy, error, fieldErrors,
    sentTo: sent?.to ?? null, sentKind: sent?.kind ?? null,
    submit, requestReset,
  };
}
