/** `/settings` : le Profil et ses réglages (AuthenticatedLayout garantit la session). */
import { useAuthenticatedUser } from '@/hooks/useAuthenticatedUser';
import ProfileScreen from '@/components/kitchen-ui/profile/ProfileScreen';

export default function SettingsPage() {
  const user = useAuthenticatedUser();
  return <ProfileScreen user={user} />;
}
