-- V11-06 E8, G4: two tables of the former meal planning (20250829000001). No reference in the
-- code since V11-06 E0 (docs/implementations/V11-06-E0.md, section 5). Production survey of
-- 2026-11-29 (supabase/checks/e8-orphan-tables-survey.sql): both empty, nothing outside G1-G6
-- depends on them. Structure in the backup of 2026-11-29, restored on trial
-- (scripts/e8-backup-trial.py).
--
-- The guard stops on a cron job that calls one of these, and if a table holds a row: it would
-- not be in the backup. No CASCADE: an object that depends on one of these stops the migration
-- and nothing is dropped. The trigger of
-- meal_planning_templates goes with it; update_meal_planning_updated_at serves weekly_meal_plans
-- and user_meal_preferences and stays. Idempotent. Production order: G1, G3, G4, G2, G5, G6.
-- Rollback: python3 scripts/e8-backup-trial.py <backup> --sql G4, run in the SQL editor.
BEGIN;

DO $$
DECLARE v_table text; v_max bigint; v_rows bigint; v_jobs text;
BEGIN
  FOR v_table, v_max IN SELECT * FROM (VALUES ('meal_planning_templates', 0),
      ('meal_planning_analytics', 0)) AS t(name, max_rows) LOOP
    IF to_regclass('public.' || v_table) IS NOT NULL THEN
      EXECUTE format('SELECT count(*) FROM public.%I', v_table) INTO v_rows;
      IF v_rows > v_max THEN
        RAISE EXCEPTION 'E8 G4: public.% has % rows, % at the survey of 2026-11-29: they are not in the backup',
          v_table, v_rows, v_max;
      END IF;
    END IF;
  END LOOP;
  -- A cron job is no dependency: it would fail at each run once these are gone.
  IF to_regclass('cron.job') IS NOT NULL THEN
    EXECUTE 'SELECT string_agg(coalesce(jobname, jobid::text), '', '' ORDER BY jobid) FROM cron.job WHERE command ~ $1'
      INTO v_jobs USING '\m(meal_planning_templates|meal_planning_analytics)\M';
    IF v_jobs IS NOT NULL THEN
      RAISE EXCEPTION 'E8 G4: cron jobs call these objects (%): unschedule them first', v_jobs;
    END IF;
  END IF;
END $$;

DROP TABLE IF EXISTS public.meal_planning_templates, public.meal_planning_analytics;

COMMIT;
