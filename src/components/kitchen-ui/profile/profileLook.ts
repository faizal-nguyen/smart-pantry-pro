import type { User } from '@supabase/supabase-js';
import { APP_LOCALE, type NutritionProfile } from '@smart/shared';
import type { SettingsSection } from '@/hooks/useSettingsSection';

/** L'icône 3D de chaque rubrique (public/emoji). */
export const SECTION_EMOJI: Readonly<Record<SettingsSection, string>> = {
  cooking: 'salad',
  storage: 'jar',
  'assistant-memory': 'sparkles',
  'assistant-models': 'receipt',
  'data-privacy': 'package',
  account: 'party',
  notifications: 'stopwatch',
  appearance: 'sun',
};

/**
 * « Ma cuisine » (V11-08 E1) n'existe que dans la nouvelle interface : `useSettingsSection` l'ignore, et
 * l'interface actuelle ouvre son accueil pour `?section=kitchen`.
 */
export const KITCHEN_SECTION = 'kitchen';
export type ProfileSection = SettingsSection | typeof KITCHEN_SECTION;

/** Le nom choisi par la personne, s'il y en a un (le même que l'initiale de la barre du haut). */
export function profileName(user: Pick<User, 'user_metadata'>): string | null {
  const name = user.user_metadata?.full_name;
  return typeof name === 'string' && name.trim() ? name.trim() : null;
}

export function profileInitial(user: Pick<User, 'user_metadata' | 'email'>): string {
  return (profileName(user) ?? user.email ?? 'Kitchen').trim().slice(0, 1).toLocaleUpperCase(APP_LOCALE) || 'K';
}

/** Ce que dit la ligne « Profil alimentaire » : rien tant que le profil n'est pas lu ; ses portions habituelles ensuite. */
export function foodProfileSummary(profile: NutritionProfile | undefined): string | undefined {
  if (!profile) return undefined;
  if (!profile.version || !profile.settings.consent) return 'À compléter';
  const servings = profile.settings.usualServings;
  if (!servings) return undefined;
  return servings > 1 ? `${servings} portions` : '1 portion';
}

export interface NotificationsState {
  enabled: boolean;
  permission: NotificationPermission;
  expiryReminders: boolean;
  shoppingReminders: boolean;
}

/** Ce que dit la ligne « Notifications » : un refus de l'appareil d'abord, puis ce qui part vraiment. */
export function notificationsSummary(settings: NotificationsState): string {
  if (settings.permission === 'denied') return 'Refusées';
  if (!settings.enabled) return 'Désactivées';
  return settings.expiryReminders || settings.shoppingReminders ? 'Activées' : 'Aucun rappel';
}
