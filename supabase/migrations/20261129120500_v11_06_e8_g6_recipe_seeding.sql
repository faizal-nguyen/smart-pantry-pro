-- V11-06 E8, G6: what the recipe seeding of January 2025 left (20250105000003, 20250105000004,
-- 20250105000006). No reference in the code since V11-06 E0 (docs/implementations/V11-06-E0.md,
-- section 5); recipe_price_estimates was written by indian-price-estimator, never deployed.
-- Production survey of 2026-11-29 (supabase/checks/e8-orphan-tables-survey.sql): 16
-- allergen_translations, 76 translation_cache, 11 api_usage_tracking, 17 recipe_price_estimates;
-- nothing outside G1-G6 depends on them. These 120 rows and the structure are in the backup of
-- 2026-11-29, restored on trial with the same md5 (scripts/e8-backup-trial.py).
--
-- The guard stops on a cron job that calls one of these, and if a table holds more rows than at
-- the survey: they would not be in the backup. The view reads api_usage_tracking and goes first; the trigger function goes after its
-- table. recipes keep their rows: the foreign key goes from the estimates to the recipes. No
-- CASCADE: an object that depends on one of these stops the migration and nothing is dropped.
-- Idempotent. Production order: G1, G3, G4, G2, G5, G6.
-- Rollback: python3 scripts/e8-backup-trial.py <backup> --sql G6, run in the SQL editor.
BEGIN;

DO $$
DECLARE v_table text; v_max bigint; v_rows bigint; v_jobs text;
BEGIN
  FOR v_table, v_max IN SELECT * FROM (VALUES ('allergen_translations', 16), ('translation_cache', 76),
      ('api_usage_tracking', 11), ('recipe_price_estimates', 17)) AS t(name, max_rows) LOOP
    IF to_regclass('public.' || v_table) IS NOT NULL THEN
      EXECUTE format('SELECT count(*) FROM public.%I', v_table) INTO v_rows;
      IF v_rows > v_max THEN
        RAISE EXCEPTION 'E8 G6: public.% has % rows, % at the survey of 2026-11-29: they are not in the backup',
          v_table, v_rows, v_max;
      END IF;
    END IF;
  END LOOP;
  -- A cron job is no dependency: it would fail at each run once these are gone.
  IF to_regclass('cron.job') IS NOT NULL THEN
    EXECUTE 'SELECT string_agg(coalesce(jobname, jobid::text), '', '' ORDER BY jobid) FROM cron.job WHERE command ~ $1'
      INTO v_jobs USING '\m(api_cost_monitoring|allergen_translations|translation_cache|api_usage_tracking|recipe_price_estimates|detect_allergens|estimate_api_cost|update_recipe_price_estimates_updated_at)\M';
    IF v_jobs IS NOT NULL THEN
      RAISE EXCEPTION 'E8 G6: cron jobs call these objects (%): unschedule them first', v_jobs;
    END IF;
  END IF;
END $$;

DROP VIEW IF EXISTS public.api_cost_monitoring;
DROP FUNCTION IF EXISTS public.detect_allergens(text[]);
DROP FUNCTION IF EXISTS public.estimate_api_cost(character varying, character varying, integer);
DROP TABLE IF EXISTS public.allergen_translations, public.translation_cache, public.api_usage_tracking,
  public.recipe_price_estimates;
DROP FUNCTION IF EXISTS public.update_recipe_price_estimates_updated_at();

COMMIT;
