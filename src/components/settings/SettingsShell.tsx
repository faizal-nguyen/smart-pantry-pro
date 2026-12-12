import type { User } from '@supabase/supabase-js';
import type { SettingsSection } from '@/hooks/useSettingsSection';
import AccountSection from './AccountSection';
import AppearanceSection from './AppearanceSection';
import AssistantMemorySection from './AssistantMemorySection';
import AssistantModelsSection from './AssistantModelsSection';
import CookingPreferencesSection from './CookingPreferencesSection';
import DataPrivacySection from './DataPrivacySection';
import NotificationsSection from './NotificationsSection';
import StorageLocationsSection from './StorageLocationsSection';

/** Le contenu d'une section, monté par le Profil (ProfileScreen) ; ses contrats de données sont inchangés. */
export function SettingsSectionContent({ section, user }: { section: SettingsSection; user: User }) {
  switch (section) {
    case 'account': return <AccountSection user={user} />;
    case 'assistant-memory': return <AssistantMemorySection />;
    case 'assistant-models': return <AssistantModelsSection />;
    case 'cooking': return <CookingPreferencesSection />;
    case 'storage': return <StorageLocationsSection />;
    case 'data-privacy': return <DataPrivacySection />;
    case 'notifications': return <NotificationsSection />;
    case 'appearance': return <AppearanceSection />;
  }
}
