import type { User } from '@supabase/supabase-js';
import { useAccountActions } from '@/hooks/useAccountActions';
import { cn } from '@/lib/utils';
import { KitchenSheet } from '../KitchenSheet';
import { Pressable } from '../Pressable';

export interface ConfirmSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  text: string;
  confirmLabel: string;
  /** Rouge pour une action qu'on ne peut pas reprendre d'un geste (la déconnexion). */
  danger?: boolean;
  pending?: boolean;
  pendingLabel?: string;
  error: string | null;
  onConfirm: () => void;
  /** Le bouton qui a ouvert la feuille (`data-profile-action`) : il reprend le focus à la fermeture. */
  opener: string;
}

/** Feuille de confirmation du Profil : un titre, une phrase qui dit ce qui reste et ce qui part, deux boutons. */
export function ConfirmSheet({ open, onOpenChange, title, text, confirmLabel, danger, pending, pendingLabel, error, onConfirm, opener }: ConfirmSheetProps) {
  const returnFocus = (event: Event) => {
    const button = document.querySelector<HTMLElement>(`[data-profile-action="${opener}"]`);
    if (!button) return;
    event.preventDefault();
    button.focus();
  };
  return (
    // Pendant l'envoi, la feuille reste ouverte : la réponse doit pouvoir s'afficher.
    <KitchenSheet open={open} onOpenChange={next => { if (!pending) onOpenChange(next); }} title={title} description={text} onCloseAutoFocus={returnFocus}>
      <div className="px-5 pb-5 pt-4">
        <h2 className="text-k22 !font-extrabold !tracking-[-0.02em] text-ink">{title}</h2>
        <p className="mt-1.5 text-k15 text-ink-2">{text}</p>
        {error && <p role="alert" className="mt-4 rounded-2xl bg-rose px-3.5 py-2.5 text-k15 font-medium text-rose-ink">{error}</p>}
        {/* Pendant l'envoi, le bouton reste focalisable (aria-disabled, pas disabled) : après un échec,
            le clavier et VoiceOver repartent de lui, juste sous l'erreur. */}
        <Pressable
          onClick={() => { if (!pending) onConfirm(); }}
          aria-disabled={pending || undefined}
          aria-busy={pending || undefined}
          className={cn('mt-5 flex h-14 w-full items-center justify-center rounded-full text-k16 font-bold text-white aria-disabled:opacity-60', danger ? 'bg-rose-ink' : 'bg-ink')}
        >
          {pending && pendingLabel ? pendingLabel : confirmLabel}
        </Pressable>
        <Pressable
          onClick={() => onOpenChange(false)}
          disabled={pending}
          className="mt-2 flex h-12 w-full items-center justify-center rounded-full text-k16 font-semibold text-ink-2 disabled:opacity-60"
        >
          Annuler
        </Pressable>
      </div>
    </KitchenSheet>
  );
}

export interface AccountSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: Pick<User, 'id'>;
}

export function LogoutSheet({ open, onOpenChange, user }: AccountSheetProps) {
  const { signOut, logoutPending, accountError, setAccountError } = useAccountActions(user);
  return (
    <ConfirmSheet
      open={open}
      onOpenChange={next => { if (!next) setAccountError(null); onOpenChange(next); }}
      title="Se déconnecter ?"
      text="Tes brouillons et tes actions en attente restent sur cet appareil. Ils ne sont effacés que si un autre compte s’y connecte."
      confirmLabel="Se déconnecter"
      pendingLabel="Déconnexion…"
      danger
      pending={logoutPending}
      error={accountError}
      onConfirm={() => { void signOut(); }}
      opener="logout"
    />
  );
}

export function ResetOnboardingSheet({ open, onOpenChange, user }: AccountSheetProps) {
  const { resetOnboarding, accountError, setAccountError } = useAccountActions(user);
  return (
    <ConfirmSheet
      open={open}
      onOpenChange={next => { if (!next) setAccountError(null); onOpenChange(next); }}
      title="Recommencer l’accueil ?"
      text="Tes réponses du premier lancement et les préférences gardées sur cet appareil sont effacées, même celles pas encore reprises dans ton profil. Ton profil alimentaire enregistré ne change pas."
      confirmLabel="Recommencer"
      error={accountError}
      onConfirm={() => { resetOnboarding(); }}
      opener="reset-onboarding"
    />
  );
}
