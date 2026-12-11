import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import { SETTINGS_ROWS } from '@/components/settings/settingsRows';
import { useNutritionProfile } from '@/hooks/useNutritionProfile';
import type { SettingsSection } from '@/hooks/useSettingsSection';
import { useAppStore } from '@/store/appStore';
import { LargeTitle } from '../LargeTitle';
import { kitchenSummary } from '../my-kitchen/myKitchenModel';
import { ProfileDangerRow, ProfileGroup, ProfileLinkRow } from './ProfileRows';
import { LogoutSheet } from './ProfileSheets';
import { KITCHEN_SECTION, SECTION_EMOJI, foodProfileSummary, notificationsSummary, profileInitial, profileName, type ProfileSection } from './profileLook';

const LABELS = Object.fromEntries(SETTINGS_ROWS.map(item => [item.id, item.label])) as Record<SettingsSection, string>;

export interface ProfileHomeProps {
  user: User;
  sectionUrl: (section?: ProfileSection) => string;
}

/** L'accueil du Profil : qui tu es, puis les rubriques regroupées, chacune avec son état quand il est connu. */
export function ProfileHome({ user, sectionUrl }: ProfileHomeProps) {
  const profile = useNutritionProfile({ live: false });
  const notifications = useAppStore(state => state.notificationSettings);
  const [leaving, setLeaving] = useState(false);
  const name = profileName(user);
  const row = (section: SettingsSection, value?: string) => (
    <ProfileLinkRow key={section} to={sectionUrl(section)} rowId={section} emoji={SECTION_EMOJI[section]} label={LABELS[section]} value={value} />
  );

  return (
    <>
      <LargeTitle title="Profil" />
      <Link
        to={sectionUrl('account')}
        data-profile-row="account"
        className="mx-4 flex items-center gap-4 rounded-[28px] bg-gradient-to-br from-[#fff1e8] via-[#ffe9f0] to-[#efeaff] dark:from-[#3b1d0b] dark:via-[#3e1820] dark:to-[#291e45] p-5 outline-none transition-transform active:scale-[0.99] focus-visible:ring-2 focus-visible:ring-ink"
      >
        <span aria-hidden="true" className="grid size-16 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#f2733b] to-[#d9481f] text-k26 font-extrabold text-white shadow-card ring-4 ring-elevated">
          {profileInitial(user)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="sr-only">Compte : </span>
          <span className="block truncate text-k22 font-extrabold tracking-[-0.02em] text-ink">{name ?? 'Ton compte'}</span>
          {user.email && <span className="block truncate text-k14 font-medium text-ink-2">{user.email}</span>}
        </span>
        <ChevronRight className="size-5 shrink-0 text-ink/30" strokeWidth={2.4} aria-hidden="true" />
      </Link>

      <ProfileGroup title="Ta cuisine" hint="L’assistant et les idées de repas s’appuient sur ton profil alimentaire et ta cuisine.">
        {row('cooking', foodProfileSummary(profile.data?.profile))}
        <ProfileLinkRow
          to={sectionUrl(KITCHEN_SECTION)}
          rowId={KITCHEN_SECTION}
          emoji="cooking"
          label="Ma cuisine"
          value={kitchenSummary(profile.data?.profile.settings.equipment)}
        />
        {row('storage')}
      </ProfileGroup>

      <ProfileGroup title="Tes chiffres">
        <ProfileLinkRow to="/insights" rowId="insights" emoji="chart" label="Mes analyses" />
      </ProfileGroup>

      <ProfileGroup title="Assistant">
        {row('assistant-memory')}
        {row('assistant-models')}
      </ProfileGroup>

      <ProfileGroup title="Sur cet appareil">
        {row('notifications', notificationsSummary(notifications))}
        {row('appearance')}
      </ProfileGroup>

      <ProfileGroup>
        {row('data-privacy')}
        <ProfileDangerRow label="Se déconnecter" action="logout" onClick={() => setLeaving(true)} />
      </ProfileGroup>

      <LogoutSheet open={leaving} onOpenChange={setLeaving} user={user} />
    </>
  );
}
