/**
 * PRP-235 PR1 — AccountSection.
 *
 * Compte : email user, refaire l'onboarding, déconnexion. Reprend
 * exactement le wiring existant de `Settings.tsx` legacy pour ne
 * casser aucune fonctionnalité (logout via `supabase.auth.signOut`,
 * reset onboarding via `usePersonalization.clearPersonalizationData` +
 * `localStorage.removeItem('skipOnboarding')`).
 */
import { useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { LogOut, Mail, RefreshCw, User as UserIcon } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { toast } from 'sonner';
import { LOGOUT_ERROR, useAccountActions } from '@/hooks/useAccountActions';

interface AccountSectionProps {
  user: User;
}

export default function AccountSection({ user }: AccountSectionProps) {
  const { logoutPending, accountError, resetOnboarding, signOut } = useAccountActions(user);
  const [showLogoutDialog, setShowLogoutDialog] = useState(false);
  const [showResetDialog, setShowResetDialog] = useState(false);

  const handleResetOnboarding = () => {
    if (resetOnboarding()) setShowResetDialog(false);
  };

  const handleLogout = async () => {
    if (logoutPending) return;
    if (await signOut()) setShowLogoutDialog(false);
    else toast.error('Erreur', { description: LOGOUT_ERROR });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <UserIcon className="h-5 w-5" aria-hidden="true" />
          Compte
        </CardTitle>
        <CardDescription>
          Ton identifiant, ton onboarding et la déconnexion.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {accountError && !showLogoutDialog && <p role="alert" className="text-sm text-destructive">{accountError}</p>}
        <div className="flex items-start gap-3">
          <Mail className="mt-0.5 h-4 w-4 text-muted-foreground" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="text-sm text-muted-foreground">Email</p>
            <p className="break-all text-sm font-medium">{user.email ?? '—'}</p>
          </div>
        </div>

        <Separator />

        <Button
          type="button"
          variant="outline"
          className="min-h-11 w-full justify-start gap-2"
          onClick={() => setShowResetDialog(true)}
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Refaire l&apos;onboarding
        </Button>

        <Separator />

        <Button
          type="button"
          variant="destructive"
          className="min-h-11 w-full justify-start gap-2"
          onClick={() => setShowLogoutDialog(true)}
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Se déconnecter
        </Button>
      </CardContent>

      <AlertDialog open={showLogoutDialog} onOpenChange={setShowLogoutDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmer la déconnexion</AlertDialogTitle>
            <AlertDialogDescription>
              Veux-tu vraiment te déconnecter de Kitchen OS ?
            </AlertDialogDescription>
            {accountError && <p role="alert" className="text-sm text-destructive">{accountError}</p>}
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-11" disabled={logoutPending}>Annuler</AlertDialogCancel>
            <Button
              onClick={handleLogout}
              disabled={logoutPending}
              className="min-h-11 bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {logoutPending ? 'Déconnexion…' : 'Se déconnecter'}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={showResetDialog} onOpenChange={setShowResetDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Réinitialiser les préférences</AlertDialogTitle>
            <AlertDialogDescription>
              Veux-tu vraiment réinitialiser tes préférences et refaire
              l&apos;onboarding ? Cette action effacera toutes tes personnalisations.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-11">Annuler</AlertDialogCancel>
            <AlertDialogAction className="min-h-11" onClick={handleResetOnboarding}>
              Réinitialiser
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
