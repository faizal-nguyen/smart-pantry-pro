/**
 * `/settings` — page paramètres.
 *
 * PRP-235 PR1 : transforme la page monolithique (403 LoC) en un
 * orchestrateur léger qui monte le `SettingsShell`.
 *
 * PRP-238 PR2 : auth check + AppNavigation gérés par AuthenticatedLayout.
 * Cette page utilise `useAuthenticatedUser()` pour récupérer le user.
 */
import React, { lazy, Suspense } from 'react';

import { useAuthenticatedUser } from '@/hooks/useAuthenticatedUser';
import SettingsShell from '@/components/settings/SettingsShell';
import KitchenPageHeader from '@/components/layout/KitchenPageHeader';
import { useUiV2 } from '@/hooks/useUiVersion';

// Nouvelle interface : le Profil, chargé à la demande.
const ProfileScreen = lazy(() => import('@/components/kitchen-ui/profile/ProfileScreen'));

const SettingsPage: React.FC = () => {
  const user = useAuthenticatedUser();
  const isUiV2 = useUiV2();

  if (isUiV2) {
    return (
      <Suspense fallback={<p role="status" className="px-4 pt-6 text-sm">Chargement…</p>}>
        <ProfileScreen user={user} />
      </Suspense>
    );
  }

  return (
    <div className="culinary-page kitchen-page kitchen-settings-page">
      <KitchenPageHeader title="Paramètres" description="Ta cuisine, selon tes envies et tes préférences."/>
      <SettingsShell user={user} />
    </div>
  );
};

export default SettingsPage;
