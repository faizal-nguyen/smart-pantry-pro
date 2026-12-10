import { forgetOwnedValue, readOwnedValue, writeOwnedValue } from '@/lib/ownedStorage';
import { INITIAL_ONBOARDING, validOnboarding, type OnboardingState } from './onboardingModel';

/** Le nom du premier lancement dans le stockage du compte ; l'ancien (numéroté) n'est plus relu. */
export const ONBOARDING_KEY = 'onboarding-v11';

/**
 * L'état gardé pendant cette visite quand l'appareil refuse de l'enregistrer (navigation privée, stockage plein) :
 * sans lui, « Passer » renverrait aussitôt vers l'accueil, en boucle.
 */
const unsaved = new Map<string, OnboardingState>();

/** L'état du premier lancement de ce compte, relu sans confiance. Un stockage illisible reprend au début. */
export function readFirstLaunch(owner: string): OnboardingState {
  const kept = unsaved.get(owner);
  if (kept) return kept;
  try {
    return validOnboarding(readOwnedValue<unknown>(owner, ONBOARDING_KEY, null));
  } catch {
    return INITIAL_ONBOARDING;
  }
}

/** Garde l'état sur l'appareil ; rend `false` quand il n'est gardé que pour cette visite. */
export function writeFirstLaunch(owner: string, state: OnboardingState): boolean {
  try {
    writeOwnedValue(owner, ONBOARDING_KEY, state);
    unsaved.delete(owner);
    return true;
  } catch {
    unsaved.set(owner, state);
    return false;
  }
}

/** « Recommencer l'accueil » : le premier lancement repart du début ; le profil ne change pas. */
export function forgetFirstLaunch(owner: string): void {
  unsaved.delete(owner);
  forgetOwnedValue(owner, ONBOARDING_KEY);
}
