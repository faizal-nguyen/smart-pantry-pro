-- V11-06 E8, G5: the former privacy functions and their table (20250105000009, hardened by
-- 20260517071100). delete_user_data was replaced by the deletion requests (20260517081500) and
-- has no caller: the code only names it in comments. cleanup_old_data was never scheduled (its
-- cron line is a comment). Both run as SECURITY DEFINER. Production survey of 2026-11-29
-- (supabase/checks/e8-orphan-tables-survey.sql): analytics_events is empty, nothing outside
-- G1-G6 depends on it, and the account deletion and export functions in production are the
-- repository's and name none of these (they go through every public table with a user_id).
-- Structure in the backup of 2026-11-29, restored on trial (scripts/e8-backup-trial.py).
--
-- The guard stops on a cron job that calls one of these, and if the table holds a row: it would
-- not be in the backup. No CASCADE: an object that depends on one of these stops the migration
-- and nothing is dropped. Idempotent.
-- Production order: G1, G3, G4, G2, G5, G6.
-- Rollback: python3 scripts/e8-backup-trial.py <backup> --sql G5, run in the SQL editor.
BEGIN;

DO $$
DECLARE v_table text; v_max bigint; v_rows bigint; v_jobs text;
BEGIN
  FOR v_table, v_max IN SELECT * FROM (VALUES ('analytics_events', 0)) AS t(name, max_rows) LOOP
    IF to_regclass('public.' || v_table) IS NOT NULL THEN
      EXECUTE format('SELECT count(*) FROM public.%I', v_table) INTO v_rows;
      IF v_rows > v_max THEN
        RAISE EXCEPTION 'E8 G5: public.% has % rows, % at the survey of 2026-11-29: they are not in the backup',
          v_table, v_rows, v_max;
      END IF;
    END IF;
  END LOOP;
  -- A cron job is no dependency: it would fail at each run once these are gone.
  IF to_regclass('cron.job') IS NOT NULL THEN
    EXECUTE 'SELECT string_agg(coalesce(jobname, jobid::text), '', '' ORDER BY jobid) FROM cron.job WHERE command ~ $1'
      INTO v_jobs USING '\m(analytics_events|cleanup_old_data|delete_user_data)\M';
    IF v_jobs IS NOT NULL THEN
      RAISE EXCEPTION 'E8 G5: cron jobs call these objects (%): unschedule them first', v_jobs;
    END IF;
  END IF;
END $$;

DROP FUNCTION IF EXISTS public.cleanup_old_data();
DROP FUNCTION IF EXISTS public.delete_user_data(uuid);
DROP TABLE IF EXISTS public.analytics_events;

COMMIT;
