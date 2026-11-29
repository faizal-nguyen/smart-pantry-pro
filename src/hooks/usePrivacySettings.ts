/**
 * PRP-235 PR5 — usePrivacySettings refactor.
 *
 * Avant : appels direct Supabase + RPC `delete_user_data` /
 * `export_user_data` (durcis en hotfix #26 mais toujours exposés au
 * client). `delete_user_data` est supprimé par V11-06 E8.
 *
 * Après : tout passe par `/api/v1/settings/*` (PR5). Le backend
 * force `auth.uid()` via RLS + middleware + RPC durci. Aucun
 * destructive call direct n'est possible depuis la console
 * DevTools.
 *
 * Sémantique « suppression » change : c'est maintenant une **demande**
 * tracée dans `data_deletion_requests` (status `pending`). Un worker
 * backend (futur) finalise — l'app n'efface plus les données
 * inline. Trade-off : pas d'effet immédiat côté UI, mais
 * conformité RGPD propre + auditabilité.
 *
 * V11-06 E6c : le hook ne pose plus d'effet hors de son état
 * (`window.analyticsEnabled`, classe `battery-saver`, clé `private-mode`
 * de `sessionStorage`) : rien ne les lisait. Les retours sans appelant
 * (`isFeatureAllowed`, consentement et sa boîte de dialogue) sont retirés.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useAuthSessionOptional } from './useAuthenticatedUser';
import { ApiError } from '@/lib/apiError';

import {
  getPrivacySettings,
  patchPrivacySettings,
  postPrivacyDeleteRequest,
  postPrivacyExport,
  type PrivacySettings,
} from '@/services/privacyApi';

export type { PrivacySettings };

const DEFAULT_SETTINGS: PrivacySettings = {
  hasConsent: false,
  allowAnalytics: false,
  saveHistory: false,
  assistantMemoryEnabled: false,
  allowImageProcessing: true,
  shareAnonymizedData: false,
  batterySaver: false,
  dataRetention: 'standard',
};

export function usePrivacySettings() {
  const { user }=useAuthSessionOptional();
  const owner=user?.id;
  const ownerRef=useRef(owner);ownerRef.current=owner;
  const [loaded,setLoaded]=useState<{ owner?:string;settings:PrivacySettings }>({ settings:DEFAULT_SETTINGS });
  const settings=loaded.owner===owner ? loaded.settings : DEFAULT_SETTINGS;
  const setSettings=useCallback((value:PrivacySettings)=>setLoaded({ owner,settings:value }),[owner]);
  const [error, setError] = useState<Error | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // ----- Load -----
  useEffect(() => {
    let active = true;
    setIsLoading(true);setError(null);
    if (!owner) { setIsLoading(false);return; }
    (async () => {
      try {
        const { settings: loaded } = await getPrivacySettings(owner);
        if (active) setLoaded({ owner,settings:loaded });
      } catch (err) {
        // 401/non-auth → on garde DEFAULT_SETTINGS, sans toast (peut
        // arriver pendant la phase de session loading).
        if (active) { setError(new Error('Vos choix de confidentialité ne peuvent pas être relus.')); toast.error('Vos choix de confidentialité ne peuvent pas être relus.'); }
      } finally {
        if (active) setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [owner]);

  // ----- Update -----
  const updateSettings = useCallback(
    async (next: Partial<PrivacySettings>) => {
      if (!owner || error || isLoading) return false;
      setIsUpdating(true);
      // Optimistic update — rollback si l'API échoue.
      const previous = settings;
      const optimistic = { ...settings, ...next };
      setSettings(optimistic);
      try {
        const { settings: confirmed } = await patchPrivacySettings(next,owner);
        if (ownerRef.current!==owner) return false;
        setSettings(confirmed);
        return true;
      } catch (err) {
        if (ownerRef.current!==owner) return false;
        setSettings(previous);
        const message = err instanceof Error ? err.message : 'Erreur inconnue';
        toast.error(`Sauvegarde impossible : ${message}`);
        return false;
      } finally { if (ownerRef.current === owner) setIsUpdating(false); }
    },
    [settings,owner,setSettings,error,isLoading],
  );

  // ----- Export (download) -----
  const exportUserData = useCallback(async () => {
    try {
      if (!owner) throw new Error("Connectez-vous pour exporter vos données.");
      const data = await postPrivacyExport(owner);
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `kitchen-os-data-${new Date().toISOString()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Données exportées');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erreur inconnue';
      toast.error(`Export impossible : ${message}`);
    }
  }, [owner]);

  // ----- Delete request -----
  // PR5 — plus de destruction inline. On crée une demande tracée
  // dans data_deletion_requests ; un worker backend finalise.
  const requestDataDeletion = useCallback(async () => {
    try {
      if (!owner) throw new Error("Connectez-vous pour demander un effacement.");
      const res = await postPrivacyDeleteRequest(owner);
      if (res.alreadyPending && res.status === 'processing') {
        // Rows already erased: the call has just removed the remaining photos.
        toast.success('Photos effacées : la demande sera terminée dans l’heure.');
      } else if (res.alreadyPending) {
        toast.info('Une demande de suppression est déjà en attente.');
      } else {
        toast.success('Demande enregistrée, en attente de traitement. Vos données ne sont pas encore effacées.');
      }
      return res;
    } catch (err) {
      if (err instanceof ApiError && err.code === 'PRIVACY_FILES_DELETE_FAILED') {
        // The request is recorded; only the photos are to be retried.
        toast.error(err.message);
      } else {
        const message = err instanceof Error ? err.message : 'Erreur inconnue';
        toast.error(`Demande impossible : ${message}`);
      }
      throw err;
    }
  }, [owner]);

  return {
    owner, settings,
    isLoading, error, isUpdating,
    updateSettings,
    exportUserData,
    requestDataDeletion,
  };
}
