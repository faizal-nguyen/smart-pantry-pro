import type { User } from '@supabase/supabase-js';
import { useAccountActions } from '@/hooks/useAccountActions';
import { ConfirmSheet } from '../ConfirmSheet';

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
