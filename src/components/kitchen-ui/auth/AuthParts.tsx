import { forwardRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { Eye, EyeOff } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Emoji } from '../Emoji';
import { EmojiCloud } from '../EmojiCloud';

/** Les pièces communes à la connexion et au nouveau mot de passe. */

export const primaryButton = 'flex h-[58px] w-full items-center justify-center gap-2 rounded-full bg-ink text-k17 font-bold text-white shadow-float aria-disabled:opacity-50';
export const secondaryButton = 'flex min-h-12 w-full items-center justify-center rounded-full text-k16 font-semibold text-ink-3 hover:text-ink aria-disabled:opacity-50';
export const fieldClass = 'mt-1.5 h-14 w-full rounded-2xl bg-canvas px-4 text-k17 text-ink outline-none placeholder:text-ink-3 focus-visible:ring-2 focus-visible:ring-ink/40 aria-[invalid=true]:ring-2 aria-[invalid=true]:ring-rose-ink';
export const fieldLabelClass = 'text-k14 font-semibold text-ink-2';
export const fieldErrorClass = 'mt-1.5 text-k13 font-medium text-rose-ink';
export const fieldHintClass = 'mt-1.5 text-k13 text-ink-3';

export interface AuthShellProps {
  children: React.ReactNode;
  /** Le rappel de la politique de confidentialité, en bas de l'écran. */
  privacy?: boolean;
}

/** Le cadre : nuage d'icônes (effacé sur un écran bas, pour garder le formulaire visible avec le clavier). */
export function AuthShell({ children, privacy = false }: AuthShellProps) {
  return (
    <MotionConfig reducedMotion="user">
      <main className="min-h-dvh bg-white font-kitchen text-ink">
        <div className="mx-auto flex min-h-dvh w-full max-w-[440px] flex-col px-6 pb-[max(24px,env(safe-area-inset-bottom))] pt-[max(16px,env(safe-area-inset-top))]">
          <EmojiCloud className="h-[min(220px,26dvh)] [@media(max-height:700px)]:hidden" scale={0.78} />
          {children}
          {privacy && (
            <p className="mt-auto pt-8 text-center text-k13 leading-snug text-ink-3">
              En t’inscrivant, tes données sont traitées comme le décrit la{' '}
              <Link to="/confidentialite" className="font-medium text-ink-2 underline underline-offset-4">politique de confidentialité</Link>.
            </p>
          )}
        </div>
      </main>
    </MotionConfig>
  );
}

export interface AuthHeadingProps {
  /** Change à chaque écran : le titre s'efface puis revient. */
  view: string;
  title: string;
  lead: string;
  /** Le titre reçoit le focus à son apparition (après l'effacement du précédent), pour que VoiceOver lise le nouvel écran. */
  focusOnMount?: boolean;
}

export function AuthHeading({ view, title, lead, focusOnMount = false }: AuthHeadingProps) {
  // Stable tant que `focusOnMount` ne change pas : une frappe dans un champ ne ramène pas le focus au titre.
  const focusRef = useCallback((element: HTMLHeadingElement | null) => {
    if (element && focusOnMount) element.focus();
  }, [focusOnMount]);
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div key={view} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
        transition={{ duration: 0.18 }}>
        <h1 ref={focusRef} tabIndex={-1} className="mt-6 text-k32 font-extrabold leading-[1.05] tracking-[-0.035em] text-ink outline-none [@media(max-height:700px)]:mt-2">{title}</h1>
        <p className="mt-2 text-k16 leading-snug text-ink-3">{lead}</p>
      </motion.div>
    </AnimatePresence>
  );
}

export function AuthAlert({ children }: { children: React.ReactNode }) {
  return <p role="alert" className="rounded-2xl bg-rose px-4 py-3 text-k14 font-medium text-rose-ink">{children}</p>;
}

export interface SentNoticeProps {
  id: string;
  title: React.ReactNode;
  children: React.ReactNode;
}

/** Le message qui remplace un formulaire envoyé ; son titre reçoit le focus pour que VoiceOver le lise. */
export const SentNotice = forwardRef<HTMLHeadingElement, SentNoticeProps>(function SentNotice({ id, title, children }, ref) {
  return (
    <section aria-labelledby={id} className="mt-6 rounded-[22px] bg-canvas p-5">
      <div className="flex items-start gap-3">
        <Emoji name="check" size={28} className="mt-0.5 shrink-0" />
        {/* Une adresse longue passe à la ligne : on doit pouvoir y repérer une faute de frappe. */}
        <div className="min-w-0">
          <h2 id={id} ref={ref} tabIndex={-1} className="text-k16 font-bold text-ink outline-none">{title}</h2>
          <p className="mt-1 text-k15 leading-snug text-ink-2">{children}</p>
        </div>
      </div>
    </section>
  );
});

/** Une adresse e-mail affichée, coupée où il le faut plutôt que rognée. */
export function Address({ children }: { children: string }) {
  return <span className="[overflow-wrap:anywhere]">{children}</span>;
}

export interface PasswordFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: 'current-password' | 'new-password';
  visible: boolean;
  onToggleVisible: () => void;
  error?: string;
  hint?: string;
}

/** Le mot de passe : affichable, avec son erreur ou son indice lus par VoiceOver. */
export const PasswordField = forwardRef<HTMLInputElement, PasswordFieldProps>(function PasswordField(
  { id, label, value, onChange, autoComplete, visible, onToggleVisible, error, hint }, ref,
) {
  const described = `${id}-description`;
  return (
    <div>
      <label htmlFor={id} className={fieldLabelClass}>{label}</label>
      <div className="relative">
        <input ref={ref} id={id} type={visible ? 'text' : 'password'} autoComplete={autoComplete}
          autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="go"
          value={value} onChange={event => onChange(event.target.value)}
          aria-invalid={!!error || undefined} aria-describedby={error || hint ? described : undefined}
          className={cn(fieldClass, 'pr-14')} />
        <button type="button" aria-label="Afficher le mot de passe" aria-pressed={visible} onClick={onToggleVisible}
          className="absolute right-1 top-[calc(0.375rem+4px)] grid size-12 cursor-pointer place-items-center rounded-xl text-ink-3 outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-ink/40">
          {visible ? <EyeOff className="size-5" aria-hidden="true" /> : <Eye className="size-5" aria-hidden="true" />}
        </button>
      </div>
      {error
        ? <p id={described} className={fieldErrorClass}>{error}</p>
        : hint && <p id={described} className={fieldHintClass}>{hint}</p>}
    </div>
  );
});
