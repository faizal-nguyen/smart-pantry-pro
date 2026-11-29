/**
 * PRP-235 PR5 — Settings privacy routes.
 *
 * Expose 4 endpoints user-scoped pour gérer la confidentialité et
 * le RGPD :
 *
 *   GET   /api/v1/settings/privacy        → lit user_privacy_settings
 *   PATCH /api/v1/settings/privacy        → upsert settings (partiel)
 *   POST  /api/v1/settings/export         → JSON GDPR via RPC durci
 *   POST  /api/v1/settings/delete-request → INSERT data_deletion_requests
 *   GET   /api/v1/settings/delete-request → état de la dernière demande
 *
 * Sécurité :
 *   - `createAuthMiddleware` pose req.user.id + req.supabaseClient (RLS).
 *   - `userRateLimit` : conservatif pour les 2 ops sensibles (export
 *     10/h free / 60/h premium ; delete-request 3/h free / 10/h premium).
 *   - Les RPC `export_user_data` / `delete_user_data` ont été durcis
 *     en migration `20260517071100` (guard `auth.uid() = p_user_id`) ;
 *     `delete_user_data`, sans appelant, est supprimé par V11-06 E8
 *     (`20261129120400`).
 *
 * Décision : pas de wrapper destructeur direct. Le bouton
 * « Supprimer » côté UI crée un row `data_deletion_requests` (status
 * `pending`) et efface tout de suite ses fichiers Storage
 * (`deleteUserFiles`) ; le job pg_cron horaire `process-deletion-requests`
 * (migration 20261106140000) efface ensuite toutes ses lignes. Il ne
 * termine la demande que si ses fichiers ont disparu de Storage ; sinon
 * elle reste `processing` (FILES_REMAINING) jusqu'à un nouvel essai réussi
 * (migration 20261122140000).
 */
import { Router } from 'express';
import { z } from 'zod';
import type { SupabaseClient } from '@supabase/supabase-js';

import { ok, fail } from '../utils/responses.js';
import { userRateLimit } from '../middleware/userRateLimit.js';
import { deleteUserFiles } from '../services/privacy/deleteUserFiles.js';
import type { Database } from '../types/supabase.js';

// `Database` ne contient pas les tables `user_privacy_settings` ni
// `data_deletion_requests` (générées via PRP-220 inventory/recipes
// seulement). On utilise un client `unknown` pour ces 2 tables —
// la sécurité est portée par RLS + middleware auth + Zod, pas par
// les types.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type LooseClient = SupabaseClient<any, any, any>;

const HOUR = 3_600_000;
/**
 * V11-06 S1: the export now holds every table of the account and is returned in one response, which
 * Vercel caps at 4.5 MB. Past 4 MB (room for the envelope), it is refused in words rather than failing.
 */
const EXPORT_MAX_BYTES = 4_000_000;
const EXPORT_TOO_LARGE = 'Ton export dépasse 4 Mo, la taille qu’une réponse peut porter : il n’est pas encore possible depuis l’application.';

// PRP-235 §5.2 — shape canonique côté API. Tolérant aux valeurs
// partielles côté PATCH (z.object().partial() en bas).
const PrivacySettingsSchema = z.object({
  hasConsent: z.boolean(),
  consentDate: z.string().datetime().optional(),
  allowAnalytics: z.boolean(),
  saveHistory: z.boolean(),
  assistantMemoryEnabled: z.boolean(),
  allowImageProcessing: z.boolean(),
  shareAnonymizedData: z.boolean(),
  batterySaver: z.boolean(),
  autoDeleteAfter: z.number().int().min(0).max(365).optional(),
  dataRetention: z.enum(['minimal', 'standard', 'full']).default('standard'),
});

type PrivacySettings = z.infer<typeof PrivacySettingsSchema>;

const PrivacySettingsPatchSchema = PrivacySettingsSchema.partial().strict();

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

interface DeletionRequestRow {
  id: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  requested_at: string;
  completed_at: string | null;
  error: string | null;
}

/** Set by process_pending_deletion_requests while the user's files remain. */
const FILES_REMAINING = 'FILES_REMAINING';

function toDeletionRequestView(row: DeletionRequestRow) {
  return {
    id: row.id,
    status: row.status,
    requestedAt: row.requested_at,
    completedAt: row.completed_at,
    filesPending: row.status === 'processing' && row.error === FILES_REMAINING,
  };
}

export function createSettingsPrivacyRouter(
  adminClient: SupabaseClient<Database>,
): Router {
  const router = Router();

  const readLimiter = userRateLimit({
    key: 'settings.privacy.read',
    freeMax: 60,
    premiumMax: 600,
    windowMs: HOUR,
  });
  const patchLimiter = userRateLimit({
    key: 'settings.privacy.patch',
    freeMax: 30,
    premiumMax: 300,
    windowMs: HOUR,
  });
  const exportLimiter = userRateLimit({
    key: 'settings.privacy.export',
    freeMax: 10,
    premiumMax: 60,
    windowMs: HOUR,
  });
  const deleteLimiter = userRateLimit({
    key: 'settings.privacy.delete-request',
    freeMax: 3,
    premiumMax: 10,
    windowMs: HOUR,
  });

  // ---- GET /privacy ------------------------------------------------
  router.get('/privacy', readLimiter, async (req, res) => {
    if (!req.user?.id || !req.supabaseClient) {
      return fail(res, 'Unauthorized', 401, 'UNAUTHORIZED');
    }
    try {
      // `user_privacy_settings` n'est pas dans le `Database` typé
      // généré (PRP-220 inventory/recipes/shopping/...). On cast en
      // `any` localement — RLS + Zod côté input couvrent la sûreté.
      const userClient = req.supabaseClient as unknown as LooseClient;
      const { data, error } = await userClient
        .from('user_privacy_settings')
        .select('settings, consent_date')
        .eq('user_id', req.user.id)
        .maybeSingle();
      if (error) throw error;

      // Pas de row encore → renvoyer DEFAULT_SETTINGS. PATCH créera
      // la row via upsert lors du premier toggle.
      const row = data as { settings: unknown; consent_date: string | null } | null;
      const settings = PrivacySettingsSchema.parse({ ...DEFAULT_SETTINGS, ...((row?.settings as Partial<PrivacySettings>) ?? {}) });
      if (row?.consent_date) settings.consentDate = row.consent_date;

      return ok(res, { settings }, 'OK', 'PRIVACY_SETTINGS_OK');
    } catch (err) {
      console.error('[settings.privacy.GET] failed');
      return fail(res, 'Internal error', 500, 'PRIVACY_READ_FAILED');
    }
  });

  // ---- PATCH /privacy ----------------------------------------------
  router.patch('/privacy', patchLimiter, async (req, res) => {
    if (!req.user?.id || !req.supabaseClient) {
      return fail(res, 'Unauthorized', 401, 'UNAUTHORIZED');
    }
    const parsed = PrivacySettingsPatchSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      return fail(res, 'Invalid body', 400, 'INVALID_BODY');
    }

    try {
      // Cast `any` : voir commentaire GET /privacy plus haut.
      const userClient = req.supabaseClient as unknown as LooseClient;

      const { data, error } = await userClient.rpc('patch_assistant_privacy_settings', { p_patch: parsed.data });
      if (error) throw error;
      if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('PRIVACY_RECEIPT_UNAVAILABLE');
      const merged = PrivacySettingsSchema.parse({ ...DEFAULT_SETTINGS, ...(data ?? {}) });

      return ok(res, { settings: merged }, 'OK', 'PRIVACY_PATCH_OK');
    } catch (err) {
      console.error('[settings.privacy.PATCH] failed');
      return fail(res, 'Internal error', 500, 'PRIVACY_PATCH_FAILED');
    }
  });

  // ---- POST /export ------------------------------------------------
  router.post('/export', exportLimiter, async (req, res) => {
    if (!req.user?.id || !req.supabaseClient) {
      return fail(res, 'Unauthorized', 401, 'UNAUTHORIZED');
    }
    try {
      const userClient = req.supabaseClient as unknown as LooseClient;
      // RPC durci en hotfix 20260517071100 — guard auth.uid() interne.
      const { data, error } = await userClient.rpc('export_user_data', {
        p_user_id: req.user.id,
      });
      if (error) throw error;
      const personalization=await userClient.rpc('export_nutrition_personalization');
      if (personalization.error || !personalization.data) throw new Error('PERSONALIZATION_EXPORT_UNAVAILABLE');
      const memory = await userClient.rpc('export_assistant_memory');
      if (memory.error || !memory.data) throw new Error('MEMORY_EXPORT_UNAVAILABLE');
      const exported={ ...(data ?? {}),personalization:personalization.data,assistant_memory:memory.data };
      if (Buffer.byteLength(JSON.stringify(exported))>EXPORT_MAX_BYTES) return fail(res,EXPORT_TOO_LARGE,413,'PRIVACY_EXPORT_TOO_LARGE');
      return ok(res,exported,'OK','PRIVACY_EXPORT_OK');
    } catch (err) {
      console.error('[settings.privacy.export] failed');
      return fail(res, 'Internal error', 500, 'PRIVACY_EXPORT_FAILED');
    }
  });

  // ---- GET /delete-request -----------------------------------------
  // Latest request of the user. `filesPending`: rows erased, files still
  // in Storage, so the request stays open. The SQL error itself stays internal.
  router.get('/delete-request', readLimiter, async (req, res) => {
    if (!req.user?.id || !req.supabaseClient) {
      return fail(res, 'Unauthorized', 401, 'UNAUTHORIZED');
    }
    try {
      const userClient = req.supabaseClient as unknown as LooseClient;
      const { data, error } = await userClient
        .from('data_deletion_requests')
        .select('id, status, requested_at, completed_at, error')
        .eq('user_id', req.user.id)
        .order('requested_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      const row = data as DeletionRequestRow | null;
      return ok(res, { request: row ? toDeletionRequestView(row) : null }, 'OK', 'PRIVACY_DELETE_STATUS_OK');
    } catch (err) {
      console.error('[settings.privacy.delete-request.GET] failed');
      return fail(res, 'Internal error', 500, 'PRIVACY_DELETE_STATUS_FAILED');
    }
  });

  // ---- POST /delete-request ----------------------------------------
  router.post('/delete-request', deleteLimiter, async (req, res) => {
    if (!req.user?.id || !req.supabaseClient) {
      return fail(res, 'Unauthorized', 401, 'UNAUTHORIZED');
    }
    try {
      const userClient = req.supabaseClient as unknown as LooseClient;

      // Vérifie qu'il n'y a pas déjà une demande pending active —
      // évite de spammer la table.
      const { data: existing, error: readErr } = await userClient
        .from('data_deletion_requests')
        .select('id, status, requested_at')
        .eq('user_id', req.user.id)
        .in('status', ['pending', 'processing'])
        .maybeSingle();
      if (readErr) throw readErr;

      let row = existing as { id: string; status: string; requested_at: string } | null;
      const alreadyPending = !!row;
      if (!row) {
        const { data: inserted, error: insertErr } = await userClient
          .from('data_deletion_requests')
          .insert({ user_id: req.user.id, status: 'pending' })
          .select('id, status, requested_at')
          .single();
        if (insertErr) throw insertErr;
        row = inserted as { id: string; status: string; requested_at: string };
      }

      // Files are erased now, through the Storage API (the hourly SQL job
      // can only delete rows). Also on a pending request, so a failed
      // removal is redone by asking again.
      try {
        await deleteUserFiles(adminClient as unknown as LooseClient, req.user.id);
      } catch (error) {
        console.error('[settings.privacy.delete-request] files not deleted:', error instanceof Error ? error.name : 'unknown');
        // The request is recorded: the hourly job will not complete it while these files remain.
        return fail(res, 'Demande enregistrée, mais tes photos n’ont pas pu être effacées : réessaie dans un instant.', 502, 'PRIVACY_FILES_DELETE_FAILED');
      }

      return ok(
        res,
        { id: row.id, status: row.status, requestedAt: row.requested_at, alreadyPending },
        alreadyPending ? 'OK' : 'Demande enregistrée',
        alreadyPending ? 'PRIVACY_DELETE_PENDING' : 'PRIVACY_DELETE_REQUESTED',
      );
    } catch (err) {
      console.error('[settings.privacy.delete-request] failed');
      return fail(res, 'Internal error', 500, 'PRIVACY_DELETE_FAILED');
    }
  });

  return router;
}
