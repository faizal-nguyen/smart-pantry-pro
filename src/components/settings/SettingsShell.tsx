import type { User } from '@supabase/supabase-js';
import type { SettingsSection } from '@/hooks/useSettingsSection';
import SettingsNavigation from './SettingsNavigation';
import AccountSection from './AccountSection';
import AppearanceSection from './AppearanceSection';
import AssistantMemorySection from './AssistantMemorySection';
import AssistantModelsSection from './AssistantModelsSection';
import CookingPreferencesSection from './CookingPreferencesSection';
import DataPrivacySection from './DataPrivacySection';
import NotificationsSection from './NotificationsSection';
import StorageLocationsSection from './StorageLocationsSection';

/** The body of one section; both interfaces mount it, and its data contracts stay unchanged. */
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

/** Navigation mounts only the requested section. */
export default function SettingsShell({ user }: { user: User }) {
  return <SettingsNavigation renderSection={section => <SettingsSectionContent section={section} user={user} />} />;
}
