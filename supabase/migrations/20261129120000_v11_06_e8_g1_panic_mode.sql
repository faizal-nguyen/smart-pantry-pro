-- V11-06 E8, G1: the panic mode (20250830000001). No reference in the code since V11-06 E0
-- (docs/implementations/V11-06-E0.md, section 5). Production survey of 2026-11-29
-- (supabase/checks/e8-orphan-tables-survey.sql): the five tables are empty, nothing outside
-- G1-G6 depends on them, no cron job, no Realtime; the four functions have no caller. Rows and
-- structure are in the backup of 2026-11-29 (supabase/checks/e8-orphan-tables-backup.sql),
-- restored on trial (scripts/e8-backup-trial.py).
--
-- The guard compares each table with the backup, by row count and md5 of the rows computed as
-- the backup does: a row added, changed or removed since would be lost, so it stops. It locks
-- each table until COMMIT, so nothing is written between the comparison and the DROP. It also
-- stops on a cron job that names one of these objects, in any case. No CASCADE: an object that
-- depends on one of these stops the migration and nothing is dropped.
-- The triggers go with their tables; update_updated_at_column serves 16 other tables and
-- stays.
-- Idempotent. Production order: G1, G3, G4, G2, G5, G6 (independent groups). If it stops in the
-- SQL editor, run ROLLBACK; before anything else.
-- Rollback: python3 scripts/e8-backup-trial.py <backup> --sql G1, run in the SQL editor.
BEGIN;

DO $$
DECLARE v_table text; v_rows bigint; v_md5 text; v_found_rows bigint; v_found_md5 text; v_jobs text;
BEGIN
  -- Rows rendered as by supabase/checks/e8-orphan-tables-backup.sql: timestamps in UTC (for this
  -- transaction only). Rows and md5 of the backup of 2026-11-29.
  PERFORM set_config('TimeZone', 'UTC', true);
  FOR v_table, v_rows, v_md5 IN SELECT * FROM (VALUES
      ('panic_events', 0, 'd751713988987e9331980363e24189ce'),
      ('pre_computed_solutions', 0, 'd751713988987e9331980363e24189ce'),
      ('panic_preferences', 0, 'd751713988987e9331980363e24189ce'),
      ('quick_action_shortcuts', 0, 'd751713988987e9331980363e24189ce'),
      ('quick_actions_usage', 0, 'd751713988987e9331980363e24189ce')) AS t(name, row_count, md5) LOOP
    IF to_regclass('public.' || v_table) IS NOT NULL THEN
      EXECUTE format('LOCK TABLE public.%I IN ACCESS EXCLUSIVE MODE', v_table);
      EXECUTE format('SELECT count(*), md5(coalesce(jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text), ''[]'')::text) FROM public.%I t',
        v_table) INTO v_found_rows, v_found_md5;
      IF v_found_rows <> v_rows OR v_found_md5 <> v_md5 THEN
        RAISE EXCEPTION 'E8 G1: public.% does not match the backup of 2026-11-29 (% rows, md5 %; in the backup: % rows, md5 %): take a new backup first',
          v_table, v_found_rows, v_found_md5, v_rows, v_md5;
      END IF;
    END IF;
  END LOOP;
  -- A cron job is no dependency: it would fail at each run once these are gone.
  IF to_regclass('cron.job') IS NOT NULL THEN
    EXECUTE 'SELECT string_agg(coalesce(jobname, jobid::text), '', '' ORDER BY jobid) FROM cron.job WHERE command ~* $1'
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
