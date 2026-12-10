import { useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { ProfileButtonRow, ProfileDangerRow, ProfileGroup } from './ProfileRows';
import { LogoutSheet, ResetOnboardingSheet } from './ProfileSheets';

/** La rubrique Compte de la nouvelle interface : l'identifiant, l'accueil à refaire, la déconnexion. */
export function ProfileAccount({ user }: { user: User }) {
  const [sheet, setSheet] = useState<'reset' | 'logout' | null>(null);
  const close = (open: boolean) => { if (!open) setSheet(null); };
  return (
    <>
      <ProfileGroup>
        {/* L'adresse sous son libellé : elle tient sur toute la largeur et ne se coupe qu'entre ses parties. */}
        <div className="px-3.5 py-3">
          <p className="text-k13 font-medium text-ink-3">Adresse e-mail</p>
          <p className="mt-0.5 text-k16 font-medium text-ink [overflow-wrap:anywhere]">{user.email ?? '—'}</p>
        </div>
      </ProfileGroup>
      <ProfileGroup hint="Pour répondre de nouveau aux questions du premier lancement.">
        <ProfileButtonRow emoji="party" label="Recommencer l’accueil" action="reset-onboarding" onClick={() => setSheet('reset')} />
      </ProfileGroup>
      <ProfileGroup>
        <ProfileDangerRow label="Se déconnecter" action="logout" onClick={() => setSheet('logout')} />
      </ProfileGroup>
      <ResetOnboardingSheet open={sheet === 'reset'} onOpenChange={close} user={user} />
      <LogoutSheet open={sheet === 'logout'} onOpenChange={close} user={user} />
    </>
  );
}
