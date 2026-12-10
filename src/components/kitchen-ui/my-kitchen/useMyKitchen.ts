import { useEffect, useRef, useState } from 'react';
import { NutritionProfileSettingsSchema, type ProfileWrite } from '@smart/shared';
import { useNutritionProfile } from '@/hooks/useNutritionProfile';
import { ApiError } from '@/lib/apiError';
import { useOwnedValue } from '@/lib/ownedStorage';
import { abandonConflictedProfileWrite, pendingProfileWrite } from '@/services/nutritionProfile';
import {
  EMPTY_SELECTION, MAX_EQUIPMENT_TERMS, kitchenChanged, kitchenEquipmentList, readKitchen, sameSelection, validDraft,
  type KitchenDraft, type KitchenSelection,
} from './myKitchenModel';

export const CONFLICT_MESSAGE = 'Ton profil a changé entre-temps. Ta sélection est gardée : vérifie-la et enregistre de nouveau.';
export const REPLAYED_MESSAGE = 'Ta cuisine a bien été enregistrée, mais ton profil a été modifié ensuite. Vérifie ta sélection.';
export const SAVE_FAILED = 'Ta cuisine n’a pas pu être enregistrée. Réessaie.';
export const TOO_MANY = `Ton profil garde ${MAX_EQUIPMENT_TERMS} éléments au plus, ustensiles de base compris : retire un appareil.`;
export const UNREADABLE_DRAFT = 'Ta sélection en cours, gardée sur cet appareil, est illisible.';

export type KitchenSaveResult = 'saved' | 'failed';

/**
 * « Ma cuisine » lit et écrit le matériel du profil alimentaire (PRP V11-08 E1, D2), par le même chemin que
 * son éditeur : version attendue, consentement, commande gardée tant qu'elle n'est pas confirmée.
 *
 * La sélection en cours est un brouillon gardé sur l'appareil, avec le matériel du profil dont il est parti :
 * quitter l'écran ne la perd pas, et un matériel modifié ailleurs entre-temps est signalé avant d'enregistrer.
 * Seul le matériel change ; le reste du profil est repris tel que le serveur l'a rendu.
 */
export function useMyKitchen() {
  const profile = useNutritionProfile();
  // Sans compte connu, rien n'est lu ni gardé : l'écran attend la session.
  const owner = profile.owner;
  const server = profile.data?.profile;
  const [storedDraft, setDraft, storageError] = useOwnedValue<unknown>(owner ?? 'anonymous', 'kitchen-equipment-draft', null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resuming, setResuming] = useState(false);
  const saving = useRef(false);

  let pending: ProfileWrite | null = null;
  let pendingError: string | null = null;
  // Pendant un envoi, la commande est gardée sur l'appareil jusqu'à la réponse : ce n'est pas encore une sauvegarde en attente.
  if (owner && !busy) {
    try { pending = pendingProfileWrite(owner); } catch { pendingError = 'Une sauvegarde de ton profil est illisible. Ouvre ton profil alimentaire pour la vérifier.'; }
  }
  // Seule une sauvegarde ordinaire se renvoie d'ici ; un effacement ou un import se reprend dans l'éditeur du profil.
  const resumable = resuming || (!!pending && pending.operation === 'save' && pending.origin === 'explicit');

  const saved = server ? readKitchen(server.settings.equipment) : null;
  const draft = validDraft(storedDraft);
  const unreadableDraft = !!storageError || (storedDraft !== null && !draft);
  const selection: KitchenSelection = draft ?? saved ?? EMPTY_SELECTION;
  const dirty = !!saved && !!draft && !sameSelection(draft, saved);
  const stale = !!server && !!draft && kitchenChanged(draft.base, server.settings.equipment);
  // D2 : un profil sans matériel est « non renseigné » ; l'enregistrer, même sans appareil, écrit les bases.
  const declared = !!saved?.declared;
  // Les anciennes contraintes serveur se vérifient d'abord dans l'éditeur du profil : on ne les confirme pas d'ici.
  const legacy = !!profile.data?.legacyServerPresent || server?.origin === 'legacy_server';
  const needsConsent = !!server && (!server.version || !server.settings.consent);
  const blocked = !owner || !server || legacy || !!pending || !!pendingError || unreadableDraft || stale;
  const canSave = !blocked && (dirty || !declared);

  // Un brouillon redevenu identique au profil enregistré, et parti de lui, n'a plus lieu d'être.
  useEffect(() => {
    if (draft && saved?.declared && !stale && sameSelection(draft, saved)) setDraft(null);
  }, [draft, saved, stale, setDraft]);

  const keep = (next: KitchenDraft | null): boolean => {
    try {
      setDraft(next);
      return true;
    } catch (failure) {
      setError((failure as Error).message);
      return false;
    }
  };
  const change = (next: KitchenSelection) => {
    if (!server) return;
    setError(null);
    keep({ ...next, base: draft?.base ?? server.settings.equipment });
  };
  const discard = () => {
    setError(null);
    keep(null);
  };
  /** Le matériel a changé ailleurs : on garde la sélection en cours, désormais comparée au profil relu. */
  const keepSelection = () => {
    if (!server) return;
    setError(null);
    keep({ ...selection, base: server.settings.equipment });
  };

  const save = async (): Promise<KitchenSaveResult> => {
    if (saving.current || !server || blocked) return 'failed';
    const equipment = kitchenEquipmentList(selection);
    if (equipment.length > MAX_EQUIPMENT_TERMS) { setError(TOO_MANY); return 'failed'; }
    const parsed = NutritionProfileSettingsSchema.safeParse({ ...server.settings, equipment, consent: true });
    if (!parsed.success) { setError('Un appareil a un nom trop long ou vide : corrige-le avant d’enregistrer.'); return 'failed'; }
    const sent: KitchenDraft = { ...selection, base: draft?.base ?? server.settings.equipment };
    saving.current = true;
    setBusy(true);
    setError(null);
    try {
      const result = await profile.save(parsed.data, server.version, 'save', 'explicit');
      if (result.profile.version > result.applied_version) {
        // La commande avait déjà été appliquée, puis le profil a changé : on compare la sélection au profil relu.
        keep({ ...sent, base: equipment });
        setError(REPLAYED_MESSAGE);
        return 'failed';
      }
      keep(null);
      return 'saved';
    } catch (failure) {
      keep(sent);
      if (failure instanceof ApiError && failure.code === 'PROFILE_VERSION_CONFLICT') {
        abandonConflictedProfileWrite(owner!);
        setError(CONFLICT_MESSAGE);
        void profile.refetch();
      } else setError(failure instanceof ApiError ? failure.message : SAVE_FAILED);
      return 'failed';
    } finally {
      saving.current = false;
      setBusy(false);
    }
  };

  /** Une sauvegarde du profil restée sans réponse : on renvoie exactement la même commande. */
  const resumePending = async (): Promise<KitchenSaveResult> => {
    if (saving.current || !pending || !resumable) return 'failed';
    saving.current = true;
    setBusy(true);
    setResuming(true);
    setError(null);
    try {
      const result = await profile.save(pending.settings, pending.expected_version, pending.operation, pending.origin);
      if (result.profile.version > result.applied_version) { setError(REPLAYED_MESSAGE); return 'failed'; }
      return 'saved';
    } catch (failure) {
      if (failure instanceof ApiError && failure.code === 'PROFILE_VERSION_CONFLICT') {
        abandonConflictedProfileWrite(owner!);
        setError(CONFLICT_MESSAGE);
        void profile.refetch();
      } else setError(failure instanceof ApiError ? failure.message : SAVE_FAILED);
      return 'failed';
    } finally {
      saving.current = false;
      setBusy(false);
      setResuming(false);
    }
  };

  return {
    loading: profile.isLoading || !owner,
    loadError: !!profile.error,
    reload: () => void profile.refetch(),
    selection, declared, dirty, stale, canSave, needsConsent, legacy,
    // Pendant la reprise, le bandeau reste affiché avec « Envoi… ».
    pending: !!pending || resuming, resumable, pendingError, unreadableDraft,
    busy, error, change, discard, keepSelection, save, resumePending,
  };
}
