import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { NutritionProfileSettingsSchema, type ProfileWrite } from '@smart/shared';
import { ApiError } from '@/lib/apiError';
import { routineDestination } from '@/lib/routineRoutes';
import { useNutritionProfile } from '@/hooks/useNutritionProfile';
import { abandonConflictedProfileWrite, pendingProfileWrite } from '@/services/nutritionProfile';
import { readFirstLaunch, writeFirstLaunch } from './firstLaunchStorage';
import {
  applyOnboarding,
  neighbourStep,
  peopleFor,
  profileNeedsReview,
  type OnboardingAnswers,
  type OnboardingState,
  type OnboardingStepId,
} from './onboardingModel';

export const SAVE_FAILED = 'Tes réponses n’ont pas pu être enregistrées. Elles sont gardées : réessaie.';
export const CONFLICT_MESSAGE = 'Ton profil a changé entre-temps. Tes réponses sont gardées : enregistre de nouveau.';
export const PROFILE_UNREADABLE = 'Ton profil n’a pas pu être lu. Vérifie ta connexion, puis réessaie.';
export const STORAGE_NOTE = 'Cet appareil ne garde pas ta progression : si tu fermes l’app, l’accueil reprendra au début.';
export const PENDING_ELSEWHERE = 'Une autre modification de ton profil attend d’être vérifiée. Ouvre ton profil alimentaire pour la reprendre.';
export const PENDING_UNREADABLE = 'Une sauvegarde de ton profil est illisible. Ouvre ton profil alimentaire pour la vérifier.';
export const INVALID_ANSWERS = 'Ton profil dépasse une limite (trop d’appareils ou de préférences). Allège-le dans Profil, puis réessaie.';

/** L'adresse demandée avant l'accueil (un lien de recette, par exemple), relue comme toute adresse de retour. */
function originFrom(state: unknown): string {
  const from = (state as { from?: unknown } | null)?.from;
  return typeof from === 'string' ? routineDestination(from) : '/kitchen';
}

/** Une sauvegarde restée sans réponse : seule une sauvegarde ordinaire se reprend d'ici. */
function readPending(owner: string): { pending: ProfileWrite | null; problem: string | null } {
  try {
    const pending = pendingProfileWrite(owner);
    if (pending && (pending.operation !== 'save' || pending.origin !== 'explicit')) return { pending: null, problem: PENDING_ELSEWHERE };
    return { pending, problem: null };
  } catch {
    return { pending: null, problem: PENDING_UNREADABLE };
  }
}

/**
 * Le premier lancement d'un compte : l'étape et les réponses sont gardées sur l'appareil à chaque geste, et la
 * dernière étape les ajoute au profil (D7, décision du 2026-12-10). « Passer » ne touche pas au profil. Pendant
 * l'enregistrement, rien d'autre ne part : ni « Passer », ni un retour en arrière.
 */
export function useFirstLaunch(owner: string) {
  const navigate = useNavigate();
  const location = useLocation();
  const profile = useNutritionProfile({ live: false });
  const [state, setState] = useState<OnboardingState>(() => readFirstLaunch(owner));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [storageNote, setStorageNote] = useState<string | null>(null);
  const busy = useRef(false);
  const mounted = useRef(true);
  useEffect(() => () => { mounted.current = false; }, []);

  const read = profile.data?.profile;
  const review = !!read && profileNeedsReview(read.origin, read.settings.consent, profile.data?.legacyServerPresent ?? false);
  const destination = originFrom(location.state);

  const keep = useCallback((next: OnboardingState) => {
    setState(next);
    setStorageNote(writeFirstLaunch(owner, next) ? null : STORAGE_NOTE);
  }, [owner]);

  const goTo = useCallback((step: OnboardingStepId) => {
    if (busy.current) return;
    setError(null);
    keep({ ...state, step });
  }, [keep, state]);

  const move = useCallback((delta: 1 | -1) => goTo(neighbourStep(state.step, delta)), [goTo, state.step]);

  const answer = useCallback((patch: Partial<OnboardingAnswers>) => {
    if (busy.current) return;
    keep({ ...state, answers: { ...state.answers, ...patch } });
  }, [keep, state]);

  const skip = useCallback(() => {
    if (busy.current) return;
    keep({ ...state, status: 'skipped' });
    navigate(destination, { replace: true });
  }, [destination, keep, navigate, state]);

  const finish = useCallback(async (scan: boolean) => {
    if (!read || busy.current || review) return;
    const { pending, problem } = readPending(owner);
    if (problem) { setError(problem); return; }
    busy.current = true;
    setSaving(true);
    setError(null);
    try {
      let base = read;
      // Un envoi précédent resté sans réponse repart tel quel ; les réponses s'ajoutent ensuite au profil relu.
      if (pending) base = (await profile.save(pending.settings, pending.expected_version, pending.operation, pending.origin)).profile;
      const parsed = NutritionProfileSettingsSchema.safeParse(applyOnboarding(base.settings, state.answers));
      if (!parsed.success) { setError(INVALID_ANSWERS); return; }
      if (JSON.stringify(parsed.data) !== JSON.stringify(base.settings)) await profile.save(parsed.data, base.version, 'save', 'explicit');
      if (!mounted.current) return;
      keep({ ...state, status: 'completed' });
      navigate(scan ? '/shopping/ticket' : destination, { replace: true });
    } catch (failure) {
      if (failure instanceof ApiError && failure.code === 'PROFILE_VERSION_CONFLICT') {
        abandonConflictedProfileWrite(owner);
        setError(CONFLICT_MESSAGE);
        void profile.refetch();
      } else setError(failure instanceof ApiError ? failure.message : SAVE_FAILED);
    } finally {
      busy.current = false;
      if (mounted.current) setSaving(false);
    }
  }, [destination, keep, navigate, owner, profile, read, review, state]);

  return {
    state,
    people: peopleFor(state.answers, read?.settings),
    move,
    goTo,
    answer,
    skip,
    finish,
    saving,
    error,
    storageNote,
    review,
    /** On ne peut enregistrer que sur un profil lu, à jour, et qui n'attend pas de vérification. */
    canSave: !!read && !profile.isFetching && !review && !saving,
    profileError: profile.isError ? PROFILE_UNREADABLE : null,
    reloadProfile: () => void profile.refetch(),
  };
}
