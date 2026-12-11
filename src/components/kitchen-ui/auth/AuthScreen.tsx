import { useEffect, useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link } from 'react-router-dom';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { Eye, EyeOff } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Emoji } from '../Emoji';
import { EmojiCloud } from '../EmojiCloud';
import { Pressable } from '../Pressable';
import { spring } from '../motion';
import { MIN_PASSWORD, type AuthMode } from './authModel';
import { useEmailAuth } from './useEmailAuth';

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

const primary = 'flex h-[58px] w-full items-center justify-center gap-2 rounded-full bg-ink text-k17 font-bold text-white shadow-float aria-disabled:opacity-50';
const field = 'mt-1.5 h-14 w-full rounded-2xl bg-canvas px-4 text-k17 text-ink outline-none placeholder:text-ink-3 focus-visible:ring-2 focus-visible:ring-ink/40 aria-[invalid=true]:ring-2 aria-[invalid=true]:ring-rose-ink';
const fieldLabel = 'text-k14 font-semibold text-ink-2';
const fieldError = 'mt-1.5 text-k13 font-medium text-rose-ink';

/**
 * Connexion et inscription de la nouvelle interface. Même comportement que l'écran actuel (serveur, adresse de
 * retour, lien de confirmation, politique de confidentialité), en champs iOS : remplissage automatique, clavier
 * e-mail, mot de passe affichable, erreurs sous le champ concerné.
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
  const focusPassword = useRef(false);
  const copy = COPY[auth.mode];

  // Le lien envoyé : le message prend la place du formulaire et reçoit le focus, pour que VoiceOver le lise.
  // Au retour à la connexion, l'e-mail est rempli : le focus va au mot de passe.
  useEffect(() => {
    if (auth.sentTo) sentRef.current?.focus();
    else if (focusPassword.current) {
      focusPassword.current = false;
      passwordRef.current?.focus();
    }
  }, [auth.sentTo]);
  // Le mot de passe repart masqué à chaque changement d'écran.
  useEffect(() => { setVisible(false); }, [auth.mode, auth.sentTo]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    // Masqué avant le départ de la requête, pour que le trousseau d'iOS propose de l'enregistrer.
    flushSync(() => setVisible(false));
    const invalid = await auth.submit();
    const target = invalid.email ? emailRef.current : invalid.password ? passwordRef.current : null;
    const message = invalid.email ?? invalid.password;
    if (!target || !message) return;
    if (document.activeElement === target) setAnnouncement(current => (current === message ? `${message}\u00a0` : message));
    else target.focus();
  };

  /** « Suivant » sur l'e-mail passe au mot de passe tant qu'il est vide, sans envoyer le formulaire. */
  const nextField = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter' || auth.password) return;
    event.preventDefault();
    passwordRef.current?.focus();
  };

  const backToSignIn = () => {
    focusPassword.current = true;
    auth.backToSignIn();
  };

  const emailError = `${ids}-email-error`;
  const passwordHint = `${ids}-password-hint`;

  return (
    <MotionConfig reducedMotion="user">
      <main className="min-h-dvh bg-white font-kitchen text-ink">
        <div className="mx-auto flex min-h-dvh w-full max-w-[440px] flex-col px-6 pb-[max(24px,env(safe-area-inset-bottom))] pt-[max(16px,env(safe-area-inset-top))]">
          {/* Sur un écran bas, le nuage s'efface : le formulaire reste visible avec le clavier. */}
          <EmojiCloud className="h-[min(220px,26dvh)] [@media(max-height:700px)]:hidden" scale={0.78} />

          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={auth.sentTo ? 'sent' : auth.mode}
              initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}>
              <h1 className="mt-6 text-k32 font-extrabold leading-[1.05] tracking-[-0.035em] text-ink [@media(max-height:700px)]:mt-2">
                {auth.sentTo ? 'Vérifie ta boîte mail.' : copy.title}
              </h1>
              <p className="mt-2 text-k16 leading-snug text-ink-3">
                {auth.sentTo ? 'Ton compte est presque prêt.' : copy.lead}
              </p>
            </motion.div>
          </AnimatePresence>

          {auth.sentTo ? (
            <>
            <section aria-labelledby={`${ids}-sent`} className="mt-6 rounded-[22px] bg-canvas p-5">
              <div className="flex items-start gap-3">
                <Emoji name="check" size={28} className="mt-0.5 shrink-0" />
                {/* Une adresse longue passe à la ligne : on doit pouvoir y repérer une faute de frappe. */}
                <div className="min-w-0">
                  <h2 id={`${ids}-sent`} ref={sentRef} tabIndex={-1} className="text-k16 font-bold text-ink outline-none">
                    Lien envoyé à <span className="[overflow-wrap:anywhere]">{auth.sentTo}</span>
                  </h2>
                  <p className="mt-1 text-k15 leading-snug text-ink-2">
                    Ouvre le lien de confirmation reçu par e-mail pour activer ton compte, puis connecte-toi.
                  </p>
                </div>
              </div>
            </section>
            <Pressable onClick={backToSignIn} className={cn(primary, 'mt-5')}>J’ai confirmé, me connecter</Pressable>
            </>
          ) : (
            <>
              <div role="group" aria-label="Connexion ou inscription" className="mt-6 grid grid-cols-2 rounded-full bg-canvas p-1">
                {MODES.map(option => {
                  const selected = auth.mode === option.id;
                  return (
                    <button key={option.id} type="button" aria-pressed={selected} onClick={() => auth.setMode(option.id)}
                      className={cn('relative min-h-11 cursor-pointer rounded-full text-k15 font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ink/40',
                        selected ? 'text-ink' : 'text-ink-3 hover:text-ink-2')}>
                      {selected && (
                        <motion.span layoutId={`${ids}-thumb`} transition={spring} aria-hidden="true"
                          className="absolute inset-0 rounded-full bg-white shadow-[0_1px_3px_rgba(16,16,20,0.12)]" />
                      )}
                      <span className="relative">{option.label}</span>
                    </button>
                  );
                })}
              </div>

              <form noValidate onSubmit={submit} className="mt-5 space-y-4">
                {auth.error && (
                  <p role="alert" className="rounded-2xl bg-rose px-4 py-3 text-k14 font-medium text-rose-ink">{auth.error}</p>
                )}
                <div>
                  <label htmlFor={`${ids}-email`} className={fieldLabel}>E-mail</label>
                  {/* `username` : le trousseau d'iOS rattache l'identifiant au mot de passe, même quand c'est un e-mail. */}
                  <input ref={emailRef} id={`${ids}-email`} type="email" inputMode="email" autoComplete="username"
                    autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="next" onKeyDown={nextField}
                    placeholder="ton@email.com" value={auth.email} onChange={event => auth.changeEmail(event.target.value)}
                    aria-invalid={!!auth.fieldErrors.email || undefined} aria-describedby={auth.fieldErrors.email ? emailError : undefined}
                    className={field} />
                  {auth.fieldErrors.email && <p id={emailError} className={fieldError}>{auth.fieldErrors.email}</p>}
                </div>
                <div>
                  <label htmlFor={`${ids}-password`} className={fieldLabel}>Mot de passe</label>
                  <div className="relative">
                    <input ref={passwordRef} id={`${ids}-password`} type={visible ? 'text' : 'password'}
                      autoComplete={auth.mode === 'sign-in' ? 'current-password' : 'new-password'}
                      autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="go"
                      value={auth.password} onChange={event => auth.changePassword(event.target.value)}
                      aria-invalid={!!auth.fieldErrors.password || undefined}
                      aria-describedby={auth.fieldErrors.password || auth.mode === 'sign-up' ? passwordHint : undefined}
                      className={cn(field, 'pr-14')} />
                    <button type="button" aria-label="Afficher le mot de passe" aria-pressed={visible} onClick={() => setVisible(shown => !shown)}
                      className="absolute right-1 top-[calc(0.375rem+4px)] grid size-12 cursor-pointer place-items-center rounded-xl text-ink-3 outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-ink/40">
                      {visible ? <EyeOff className="size-5" aria-hidden="true" /> : <Eye className="size-5" aria-hidden="true" />}
                    </button>
                  </div>
                  {auth.fieldErrors.password
                    ? <p id={passwordHint} className={fieldError}>{auth.fieldErrors.password}</p>
                    : auth.mode === 'sign-up' && <p id={passwordHint} className="mt-1.5 text-k13 text-ink-3">{MIN_PASSWORD} caractères minimum.</p>}
                </div>
                <p aria-live="polite" className="sr-only">{announcement}</p>
                <Pressable type="submit" aria-disabled={auth.busy || undefined} aria-busy={auth.busy || undefined} className={cn(primary, 'mt-2')}>
                  {auth.busy ? copy.busy : copy.submit}
                </Pressable>
              </form>
            </>
          )}

          <p className="mt-auto pt-8 text-center text-k13 leading-snug text-ink-3">
            En t’inscrivant, tes données sont traitées comme le décrit la{' '}
            <Link to="/confidentialite" className="font-medium text-ink-2 underline underline-offset-4">politique de confidentialité</Link>.
          </p>
        </div>
      </main>
    </MotionConfig>
  );
}
