import { useEffect, useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Navigate, useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { Pressable } from '../Pressable';
import { MIN_PASSWORD } from './authModel';
import { useNewPassword, type NewPasswordStep } from './useNewPassword';
import {
  Address,
  AuthAlert,
  AuthHeading,
  AuthShell,
  PasswordField,
  SentNotice,
  primaryButton,
  secondaryButton,
} from './AuthParts';

const HEADINGS: Record<Exclude<NewPasswordStep, 'form' | 'elsewhere'>, { title: string; lead: string }> = {
  loading: { title: 'Un instant…', lead: 'J’ouvre ton lien.' },
  expired: { title: 'Ce lien a expiré.', lead: 'Un lien de réinitialisation ne sert qu’une fois, et pendant un temps limité.' },
  invalid: { title: 'Ce lien ne fonctionne plus.', lead: 'Il a peut-être déjà servi. Demande-en un nouveau, il arrive en quelques instants.' },
  offline: { title: 'Pas de réseau.', lead: 'Ton lien n’a pas pu être lu. Vérifie ta connexion, puis réessaie.' },
  done: { title: 'C’est fait.', lead: 'Ta session reste ouverte sur cet appareil.' },
};

/** Le nouveau mot de passe, depuis le lien reçu par e-mail ; un lien expiré renvoie vers une nouvelle demande. */
export function NewPasswordScreen() {
  const flow = useNewPassword();
  const navigate = useNavigate();
  const ids = useId();
  const passwordRef = useRef<HTMLInputElement>(null);
  const doneRef = useRef<HTMLHeadingElement>(null);
  const [visible, setVisible] = useState(false);
  const [announcement, setAnnouncement] = useState('');

  useEffect(() => { if (flow.step === 'done') doneRef.current?.focus(); }, [flow.step]);

  // Une session ordinaire (adresse tapée, retour arrière après le changement) : rien à choisir ici.
  if (flow.step === 'elsewhere') return <Navigate to="/kitchen" replace />;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    // Masqué avant l'envoi, pour que le trousseau d'iOS propose de mettre à jour le mot de passe enregistré.
    flushSync(() => setVisible(false));
    const invalid = await flow.submit();
    if (!invalid) return;
    if (document.activeElement === passwordRef.current) setAnnouncement(current => (current === invalid ? `${invalid}\u00a0` : invalid));
    else passwordRef.current?.focus();
  };

  const heading = flow.step === 'form'
    ? { title: 'Nouveau mot de passe.', lead: flow.email ? `Choisis-en un nouveau pour ${flow.email}.` : 'Choisis-en un nouveau.' }
    : HEADINGS[flow.step];

  return (
    <AuthShell>
      {/* Chaque nouvel écran (hors attente et réussite, dont le message prend le focus) est lu par VoiceOver. */}
      <AuthHeading view={flow.step} {...heading} focusOnMount={flow.step !== 'loading' && flow.step !== 'done'} />

      {(flow.step === 'expired' || flow.step === 'invalid') && (
        <Pressable onClick={() => navigate('/auth?oubli=1', { replace: true })} className={cn(primaryButton, 'mt-6')}>
          Recevoir un nouveau lien
        </Pressable>
      )}

      {flow.step === 'offline' && (
        <Pressable onClick={() => window.location.reload()} className={cn(primaryButton, 'mt-6')}>Réessayer</Pressable>
      )}

      {flow.step === 'form' && (
        <form noValidate onSubmit={submit} className="mt-6 space-y-4">
          {flow.error && <AuthAlert>{flow.error}</AuthAlert>}
          {/* L'identifiant, caché : le trousseau d'iOS sait ainsi quel mot de passe il met à jour. */}
          <input type="email" autoComplete="username" value={flow.email} readOnly hidden />
          <PasswordField ref={passwordRef} id={`${ids}-password`} label="Nouveau mot de passe"
            value={flow.password} onChange={flow.setPassword} autoComplete="new-password"
            visible={visible} onToggleVisible={() => setVisible(shown => !shown)}
            error={flow.fieldError} hint={`${MIN_PASSWORD} caractères minimum.`} />
          <p aria-live="polite" className="sr-only">{announcement}</p>
          <Pressable type="submit" aria-disabled={flow.busy || undefined} aria-busy={flow.busy || undefined} className={cn(primaryButton, 'mt-2')}>
            {flow.busy ? 'Enregistrement…' : 'Enregistrer'}
          </Pressable>
          {/* Pas son compte, ou plus besoin : la session ouverte par le lien est fermée. */}
          <Pressable onClick={flow.cancel} aria-disabled={flow.busy || undefined} className={secondaryButton}>
            Annuler et me déconnecter
          </Pressable>
        </form>
      )}

      {flow.step === 'done' && (
        <>
          <SentNotice ref={doneRef} id={`${ids}-done`} title={<>Mot de passe enregistré pour <Address>{flow.email}</Address></>}>
            Utilise-le la prochaine fois que tu te connectes.
          </SentNotice>
          <Pressable onClick={() => navigate('/kitchen', { replace: true })} className={cn(primaryButton, 'mt-5')}>
            Ouvrir ma cuisine
          </Pressable>
        </>
      )}
    </AuthShell>
  );
}
