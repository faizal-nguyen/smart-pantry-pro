import { useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { ChevronLeft } from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import { SETTINGS_ROWS } from '@/components/settings/settingsRows';
import { SettingsSectionContent } from '@/components/settings/SettingsShell';
import { useSettingsSection, type SettingsSection } from '@/hooks/useSettingsSection';
import { LargeTitle } from '../LargeTitle';
import { ProfileAccount } from './ProfileAccount';
import { ProfileHome } from './ProfileHome';

/**
 * `/settings` dans la nouvelle interface : l'accueil du Profil, ou une rubrique (`?section=`) dans
 * son cadre (retour « Profil », grand titre). Les liens directs vers une rubrique restent valables.
 */
export default function ProfileScreen({ user }: { user: User }) {
  // Seul appelant de useSettingsSection dans cette interface : il réécrit les anciennes adresses.
  const { section, hasSection } = useSettingsSection();
  const [params] = useSearchParams();
  const title = useRef<HTMLHeadingElement>(null);
  const opened = useRef<SettingsSection | null>(null);

  // À l'ouverture d'une rubrique, VoiceOver lit son titre ; au retour, le focus revient sur sa ligne.
  useEffect(() => {
    if (hasSection) {
      opened.current = section;
      title.current?.focus();
      return;
    }
    const last = opened.current;
    opened.current = null;
    if (last) document.querySelector<HTMLElement>(`[data-profile-row="${last}"]`)?.focus();
  }, [section, hasSection]);

  const sectionUrl = (id?: SettingsSection) => {
    const next = new URLSearchParams(params);
    if (id) next.set('section', id); else next.delete('section');
    const query = next.toString();
    return '/settings' + (query ? '?' + query : '');
  };
  const label = SETTINGS_ROWS.find(item => item.id === section)?.label ?? 'Profil';

  return (
    <MotionConfig reducedMotion="user">
      <div className="mx-auto w-full max-w-[640px] pb-12 font-kitchen text-ink">
        {hasSection ? (
          <>
            <Link to={sectionUrl()} className="ml-2 mt-1 inline-flex min-h-11 items-center gap-0.5 rounded-full px-2 text-k15 font-semibold text-ink-2 outline-none hover:bg-canvas focus-visible:ring-2 focus-visible:ring-ink">
              <ChevronLeft className="size-5" strokeWidth={2.4} aria-hidden="true" /> Profil
            </Link>
            <LargeTitle title={label} titleRef={title} />
            {section === 'account' ? (
              <div className="[&>section:first-child]:mt-1">
                <ProfileAccount user={user} />
              </div>
            ) : (
              // Les autres rubriques gardent leur contenu actuel dans ce cadre, en attendant d'être redessinées.
              <div className="px-4">
                <SettingsSectionContent section={section} user={user} />
              </div>
            )}
          </>
        ) : (
          <ProfileHome user={user} sectionUrl={sectionUrl} />
        )}
      </div>
    </MotionConfig>
  );
}
