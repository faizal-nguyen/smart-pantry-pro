-- V11-06 E8, G6: what the recipe seeding of January 2025 left (20250105000003, 20250105000004,
-- 20250105000006). No reference in the code since V11-06 E0 (docs/implementations/V11-06-E0.md,
-- section 5); recipe_price_estimates was written by indian-price-estimator, never deployed.
-- Production survey of 2026-11-29 (supabase/checks/e8-orphan-tables-survey.sql): 16
-- allergen_translations, 76 translation_cache, 11 api_usage_tracking, 17 recipe_price_estimates;
-- nothing outside G1-G6 depends on them. These 120 rows and the structure are in the backup of
-- 2026-11-29, restored on trial with the same md5 (scripts/e8-backup-trial.py).
--
-- The guard compares each table with the backup, by row count and md5 of the rows computed as
-- the backup does: a row added, changed or removed since would be lost, so it stops. It locks
-- each table until COMMIT, so nothing is written between the comparison and the DROP. It also
-- stops on a cron job that names one of these objects, in any case. No CASCADE: an object that
-- depends on one of these stops the migration and nothing is dropped.
-- The view reads api_usage_tracking and goes first; the trigger function goes after its table.
-- recipes keep their rows: the foreign key goes from the estimates to the recipes.
-- Idempotent. Production order: G1, G3, G4, G2, G5, G6 (independent groups). If it stops in the
-- SQL editor, run ROLLBACK; before anything else.
-- Rollback: python3 scripts/e8-backup-trial.py <backup> --sql G6, run in the SQL editor.
BEGIN;

DO $$
DECLARE v_table text; v_rows bigint; v_md5 text; v_found_rows bigint; v_found_md5 text; v_jobs text;
BEGIN
  -- Rows rendered as by supabase/checks/e8-orphan-tables-backup.sql: timestamps in UTC (for this
  -- transaction only). Rows and md5 of the backup of 2026-11-29.
  PERFORM set_config('TimeZone', 'UTC', true);
  FOR v_table, v_rows, v_md5 IN SELECT * FROM (VALUES
      ('allergen_translations', 16, '9341e91ccfa07e6d87a14d8ca35dd40c'),
      ('translation_cache', 76, '83055efd6c274f2ce91187431fdac6ff'),
      ('api_usage_tracking', 11, 'ee8563800059bf714621db85d39b368d'),
      ('recipe_price_estimates', 17, '01a7df1c0e925352a0e52a41f9e81592')) AS t(name, row_count, md5) LOOP
    IF to_regclass('public.' || v_table) IS NOT NULL THEN
      EXECUTE format('LOCK TABLE public.%I IN ACCESS EXCLUSIVE MODE', v_table);
      EXECUTE format('SELECT count(*), md5(coalesce(jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text), ''[]'')::text) FROM public.%I t',
        v_table) INTO v_found_rows, v_found_md5;
      IF v_found_rows <> v_rows OR v_found_md5 <> v_md5 THEN
        RAISE EXCEPTION 'E8 G6: public.% does not match the backup of 2026-11-29 (% rows, md5 %; in the backup: % rows, md5 %): take a new backup first',
          v_table, v_found_rows, v_found_md5, v_rows, v_md5;
      END IF;
    END IF;
  END LOOP;
  -- A cron job is no dependency: it would fail at each run once these are gone.
  IF to_regclass('cron.job') IS NOT NULL THEN
    EXECUTE 'SELECT string_agg(coalesce(jobname, jobid::text), '', '' ORDER BY jobid) FROM cron.job WHERE command ~* $1'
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
