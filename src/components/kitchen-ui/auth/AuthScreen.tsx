import { useEffect, useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { motion } from 'motion/react';
import { cn } from '@/lib/utils';
import { Pressable } from '../Pressable';
import { spring } from '../motion';
import { MIN_PASSWORD, type AuthFieldErrors, type AuthMode } from './authModel';
import { useEmailAuth } from './useEmailAuth';
import {
  Address,
  AuthAlert,
  AuthHeading,
  AuthShell,
  PasswordField,
  SentNotice,
  fieldClass,
  fieldErrorClass,
  fieldLabelClass,
  primaryButton,
  secondaryButton,
} from './AuthParts';

const MODES: ReadonlyArray<{ id: AuthMode; label: string }> = [
  { id: 'sign-in', label: 'Connexion' },
  { id: 'sign-up', label: 'Inscription' },
];

const COPY: Record<AuthMode, { title: string; lead: string; submit: string; busy: string }> = {
  'sign-in': {
    title: 'Bon retour en cuisine.',
    lead: 'Connecte-toi pour retrouver ton stock, tes menus et tes courses.',
    submit: 'Se connecter',
    busy: 'Connexion…',
  },
  'sign-up': {
    title: 'Crée ton compte.',
    lead: 'Ton stock, tes menus et tes courses, au même endroit.',
    submit: 'Créer mon compte',
    busy: 'Création…',
  },
};

/**
 * Connexion et inscription de la nouvelle interface. Même comportement que l'écran actuel (serveur, adresse de
 * retour, lien de confirmation, politique de confidentialité), en champs iOS : remplissage automatique, clavier
 * e-mail, mot de passe affichable, erreurs sous le champ concerné. « Mot de passe oublié ? » demande un lien.
 */
export function AuthScreen() {
  const auth = useEmailAuth();
  const ids = useId();
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const sentRef = useRef<HTMLHeadingElement>(null);
  const [visible, setVisible] = useState(false);
  /** L'erreur d'un champ qui a déjà le focus : `focus()` ne la ferait pas lire, une zone polie l'annonce. */
  const [announcement, setAnnouncement] = useState('');
  /** Le champ qui prend le focus au prochain changement d'écran. */
  const focusNext = useRef<'email' | 'password' | null>(null);
  /** La demande de lien vient d'être ouverte : son titre prend le focus, pour que VoiceOver annonce le changement. */
  const [announceForgot, setAnnounceForgot] = useState(false);
  const copy = COPY[auth.mode];
  const forgot = auth.view === 'forgot';

  // Un lien envoyé : le message prend la place du formulaire et reçoit le focus, pour que VoiceOver le lise.
  // Sinon, le champ demandé par le geste précédent (retour à la connexion).
  useEffect(() => {
    if (auth.sentTo) { sentRef.current?.focus(); return; }
    const target = focusNext.current === 'password' ? passwordRef.current : focusNext.current === 'email' ? emailRef.current : null;
    focusNext.current = null;
    target?.focus();
  }, [auth.sentTo, auth.view]);
  // Le mot de passe repart masqué à chaque changement d'écran.
  useEffect(() => { setVisible(false); }, [auth.mode, auth.view, auth.sentTo]);

  /** Le premier champ à corriger reçoit le focus ; s'il l'a déjà, son erreur est annoncée. */
  const showInvalid = (invalid: AuthFieldErrors) => {
    const target = invalid.email ? emailRef.current : invalid.password ? passwordRef.current : null;
    const message = invalid.email ?? invalid.password;
    if (!target || !message) return;
    if (document.activeElement === target) setAnnouncement(current => (current === message ? `${message}\u00a0` : message));
    else target.focus();
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (forgot) { showInvalid(await auth.requestReset()); return; }
    // Masqué avant le départ de la requête, pour que le trousseau d'iOS propose de l'enregistrer.
    flushSync(() => setVisible(false));
    showInvalid(await auth.submit());
  };

  /** « Suivant » sur l'e-mail passe au mot de passe tant qu'il est vide, sans envoyer le formulaire. */
  const nextField = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (forgot || event.key !== 'Enter' || auth.password) return;
    event.preventDefault();
    passwordRef.current?.focus();
  };

  const backToSignIn = () => {
    focusNext.current = auth.email.trim() ? 'password' : 'email';
    auth.backToSignIn();
  };
  const openForgot = () => {
    setAnnounceForgot(true);
    auth.openForgot();
  };

  const emailError = `${ids}-email-error`;
  const reset = auth.sentKind === 'reset';
  const heading = auth.sentTo
    ? { view: `sent-${auth.sentKind}`, title: 'Vérifie ta boîte mail.', lead: reset ? 'Le lien te fera choisir un nouveau mot de passe.' : 'Ton compte est presque prêt.' }
    : forgot
      ? { view: 'forgot', title: 'Mot de passe oublié ?', lead: 'Indique ton e-mail : je t’envoie un lien pour en choisir un nouveau.' }
      : { view: auth.mode, title: copy.title, lead: copy.lead };

  return (
    // La mention de la politique de confidentialité accompagne la connexion et l'inscription, pas la demande de lien.
    <AuthShell privacy={!forgot}>
      <AuthHeading {...heading} focusOnMount={announceForgot && heading.view === 'forgot'} />

      {auth.sentTo ? (
        <>
          <SentNotice ref={sentRef} id={`${ids}-sent`}
            title={<>{reset ? 'Lien demandé pour' : 'Lien envoyé à'} <Address>{auth.sentTo}</Address></>}>
            {reset
              ? 'Si un compte existe avec cette adresse, l’e-mail arrive dans quelques instants. Regarde aussi dans les indésirables.'
              : 'Ouvre le lien de confirmation reçu par e-mail pour activer ton compte, puis connecte-toi.'}
          </SentNotice>
          <Pressable onClick={backToSignIn} className={cn(primaryButton, 'mt-5')}>
            {reset ? 'Retour à la connexion' : 'J’ai confirmé, me connecter'}
          </Pressable>
        </>
      ) : (
        <>
          {!forgot && (
            <div role="group" aria-label="Connexion ou inscription" className="mt-6 grid grid-cols-2 rounded-full bg-canvas p-1">
              {MODES.map(option => {
                const selected = auth.mode === option.id;
                return (
                  <button key={option.id} type="button" aria-pressed={selected} onClick={() => auth.setMode(option.id)}
                    className={cn('relative min-h-11 cursor-pointer rounded-full text-k15 font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ink/40',
                      selected ? 'text-ink' : 'text-ink-3 hover:text-ink-2')}>
                    {selected && (
                      <motion.span layoutId={`${ids}-thumb`} transition={spring} aria-hidden="true"
                        className="absolute inset-0 rounded-full bg-thumb shadow-[0_1px_3px_rgba(16,16,20,0.12)]" />
                    )}
                    <span className="relative">{option.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          <form noValidate onSubmit={submit} className="mt-5 space-y-4">
            {auth.error && <AuthAlert>{auth.error}</AuthAlert>}
            <div>
              <label htmlFor={`${ids}-email`} className={fieldLabelClass}>E-mail</label>
              {/* `username` : le trousseau d'iOS rattache l'identifiant au mot de passe, même quand c'est un e-mail. */}
              <input ref={emailRef} id={`${ids}-email`} type="email" inputMode="email" autoComplete="username"
                autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint={forgot ? 'send' : 'next'} onKeyDown={nextField}
                placeholder="ton@email.com" value={auth.email} onChange={event => auth.changeEmail(event.target.value)}
                aria-invalid={!!auth.fieldErrors.email || undefined} aria-describedby={auth.fieldErrors.email ? emailError : undefined}
                className={fieldClass} />
              {auth.fieldErrors.email && <p id={emailError} className={fieldErrorClass}>{auth.fieldErrors.email}</p>}
            </div>
            {!forgot && (
              <div>
                <PasswordField ref={passwordRef} id={`${ids}-password`} label="Mot de passe"
                  value={auth.password} onChange={auth.changePassword}
                  autoComplete={auth.mode === 'sign-in' ? 'current-password' : 'new-password'}
                  visible={visible} onToggleVisible={() => setVisible(shown => !shown)}
                  error={auth.fieldErrors.password}
                  hint={auth.mode === 'sign-up' ? `${MIN_PASSWORD} caractères minimum.` : undefined} />
                {auth.mode === 'sign-in' && (
                  <button type="button" onClick={openForgot}
                    className="-ml-1 mt-1 min-h-11 cursor-pointer rounded-lg px-1 text-k14 font-semibold text-ink-2 underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ink/40">
                    Mot de passe oublié ?
                  </button>
                )}
              </div>
            )}
            <p aria-live="polite" className="sr-only">{announcement}</p>
            <Pressable type="submit" aria-disabled={auth.busy || undefined} aria-busy={auth.busy || undefined} className={cn(primaryButton, 'mt-2')}>
              {forgot ? (auth.busy ? 'Envoi…' : 'Envoyer le lien') : auth.busy ? copy.busy : copy.submit}
            </Pressable>
            {forgot && (
              <Pressable onClick={backToSignIn} aria-disabled={auth.busy || undefined} className={secondaryButton}>
                Retour à la connexion
              </Pressable>
            )}
          </form>
        </>
      )}
    </AuthShell>
  );
}
