-- V11-06 E8, G2: the contextual system and the store promotions (20250830000003, rules seeded by
-- 20250830000004). No reference in the code since V11-06 E0 (docs/implementations/V11-06-E0.md,
-- section 5). Production survey of 2026-11-29 (supabase/checks/e8-orphan-tables-survey.sql):
-- context_rules holds 10 rows, the four other tables none; nothing outside G1-G6 depends on
-- them. The 10 rules and the structure are in the backup of 2026-11-29, restored on trial with
-- the same md5 (scripts/e8-backup-trial.py).
--
-- cleanup_context_cache and calculate_weather_impact come from 20250830000002, which production
-- never ran (absent at the survey): dropped only where a database was rebuilt from the
-- migrations. The guard stops on a cron job that calls one of these, and if a table holds more
-- rows than at the survey: they would not be in the backup. One DROP for the five: active_promotions references store_partnerships. No
-- CASCADE: an object that depends on one of these stops the migration and nothing is dropped.
-- update_updated_at_column stays. supabase/checks/security-ownership.sql no longer lists
-- active_promotions and store_partnerships. Idempotent. Production order: G1, G3, G4, G2, G5, G6.
-- Rollback: python3 scripts/e8-backup-trial.py <backup> --sql G2, run in the SQL editor.
BEGIN;

DO $$
DECLARE v_table text; v_max bigint; v_rows bigint; v_jobs text;
BEGIN
  FOR v_table, v_max IN SELECT * FROM (VALUES ('active_promotions', 0), ('store_partnerships', 0),
      ('context_cache', 0), ('contextual_user_preferences', 0), ('context_rules', 10)) AS t(name, max_rows) LOOP
    IF to_regclass('public.' || v_table) IS NOT NULL THEN
      EXECUTE format('SELECT count(*) FROM public.%I', v_table) INTO v_rows;
      IF v_rows > v_max THEN
        RAISE EXCEPTION 'E8 G2: public.% has % rows, % at the survey of 2026-11-29: they are not in the backup',
          v_table, v_rows, v_max;
      END IF;
    END IF;
  END LOOP;
  -- A cron job is no dependency: it would fail at each run once these are gone.
  IF to_regclass('cron.job') IS NOT NULL THEN
    EXECUTE 'SELECT string_agg(coalesce(jobname, jobid::text), '', '' ORDER BY jobid) FROM cron.job WHERE command ~ $1'
      INTO v_jobs USING '\m(active_promotions|store_partnerships|context_cache|contextual_user_preferences|context_rules|cleanup_context_cache|calculate_weather_impact)\M';
    IF v_jobs IS NOT NULL THEN
      RAISE EXCEPTION 'E8 G2: cron jobs call these objects (%): unschedule them first', v_jobs;
    END IF;
  END IF;
END $$;

DROP FUNCTION IF EXISTS public.cleanup_context_cache();
DROP FUNCTION IF EXISTS public.calculate_weather_impact(jsonb);
DROP TABLE IF EXISTS public.active_promotions, public.store_partnerships, public.context_cache,
  public.contextual_user_preferences, public.context_rules;

COMMIT;
