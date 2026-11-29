-- V11-06 E8, G1: the panic mode (20250830000001). No reference in the code since V11-06 E0
-- (docs/implementations/V11-06-E0.md, section 5). Production survey of 2026-11-29
-- (supabase/checks/e8-orphan-tables-survey.sql): the five tables are empty, nothing outside
-- G1-G6 depends on them, no cron job, no Realtime; the four functions have no caller. Rows and
-- structure are in the backup of 2026-11-29 (supabase/checks/e8-orphan-tables-backup.sql),
-- restored on trial (scripts/e8-backup-trial.py).
--
-- The guard stops on a cron job that calls one of these, and if a table holds more rows than at
-- the survey: they would not be in the backup. No CASCADE: an object that depends on one of
-- these stops the migration and nothing is dropped. The triggers go with their tables; update_updated_at_column serves 16 other tables
-- and stays. Idempotent. Production order: G1, G3, G4, G2, G5, G6 (independent groups).
-- Rollback: python3 scripts/e8-backup-trial.py <backup> --sql G1, run in the SQL editor.
BEGIN;

DO $$
DECLARE v_table text; v_max bigint; v_rows bigint; v_jobs text;
BEGIN
  FOR v_table, v_max IN SELECT * FROM (VALUES ('panic_events', 0), ('pre_computed_solutions', 0),
      ('panic_preferences', 0), ('quick_action_shortcuts', 0), ('quick_actions_usage', 0)) AS t(name, max_rows) LOOP
    IF to_regclass('public.' || v_table) IS NOT NULL THEN
      EXECUTE format('SELECT count(*) FROM public.%I', v_table) INTO v_rows;
      IF v_rows > v_max THEN
        RAISE EXCEPTION 'E8 G1: public.% has % rows, % at the survey of 2026-11-29: they are not in the backup',
          v_table, v_rows, v_max;
      END IF;
    END IF;
  END LOOP;
  -- A cron job is no dependency: it would fail at each run once these are gone.
  IF to_regclass('cron.job') IS NOT NULL THEN
    EXECUTE 'SELECT string_agg(coalesce(jobname, jobid::text), '', '' ORDER BY jobid) FROM cron.job WHERE command ~ $1'
      INTO v_jobs USING '\m(panic_analytics_daily|panic_events|pre_computed_solutions|panic_preferences|quick_action_shortcuts|quick_actions_usage|cleanup_expired_solutions|increment_solution_access|get_user_panic_patterns|refresh_panic_analytics)\M';
    IF v_jobs IS NOT NULL THEN
      RAISE EXCEPTION 'E8 G1: cron jobs call these objects (%): unschedule them first', v_jobs;
    END IF;
  END IF;
END $$;

-- The materialized view reads panic_events.
DROP MATERIALIZED VIEW IF EXISTS public.panic_analytics_daily;
DROP FUNCTION IF EXISTS public.refresh_panic_analytics();
DROP FUNCTION IF EXISTS public.cleanup_expired_solutions();
DROP FUNCTION IF EXISTS public.increment_solution_access(uuid);
DROP FUNCTION IF EXISTS public.get_user_panic_patterns(uuid);
DROP TABLE IF EXISTS public.panic_events, public.pre_computed_solutions, public.panic_preferences,
  public.quick_action_shortcuts, public.quick_actions_usage;

COMMIT;
