-- V11-06 E8, G3: the former household tables (20250830000003), replaced by V11-02. No
-- reference in the code since V11-06 E0 (docs/implementations/V11-06-E0.md, section 5; the word
-- "families" there means recipe families). Production survey of 2026-11-29
-- (supabase/checks/e8-orphan-tables-survey.sql): the three tables are empty, their foreign keys
-- point only to auth.users and to each other, nothing outside G1-G6 depends on them. Structure
-- in the backup of 2026-11-29, restored on trial (scripts/e8-backup-trial.py).
--
-- S2 kept the account deletion away from families rows (their cascades reach other members):
-- here there is no row. The guard stops on a cron job that calls one of these, and if a
-- table holds a row: it would not be in the backup.
-- One DROP for the three: their foreign keys and policies point to each other. No CASCADE: an
-- object outside G1-G6 that depends on one of these stops the migration and nothing is
-- dropped. update_updated_at_column stays. Idempotent. Production order: G1, G3, G4, G2, G5, G6.
-- Rollback: python3 scripts/e8-backup-trial.py <backup> --sql G3, run in the SQL editor.
BEGIN;

DO $$
DECLARE v_table text; v_max bigint; v_rows bigint; v_jobs text;
BEGIN
  FOR v_table, v_max IN SELECT * FROM (VALUES ('families', 0), ('family_members', 0),
      ('family_conflict_resolutions', 0)) AS t(name, max_rows) LOOP
    IF to_regclass('public.' || v_table) IS NOT NULL THEN
      EXECUTE format('SELECT count(*) FROM public.%I', v_table) INTO v_rows;
      IF v_rows > v_max THEN
        RAISE EXCEPTION 'E8 G3: public.% has % rows, % at the survey of 2026-11-29: they are not in the backup',
          v_table, v_rows, v_max;
      END IF;
    END IF;
  END LOOP;
  -- A cron job is no dependency: it would fail at each run once these are gone.
  IF to_regclass('cron.job') IS NOT NULL THEN
    EXECUTE 'SELECT string_agg(coalesce(jobname, jobid::text), '', '' ORDER BY jobid) FROM cron.job WHERE command ~ $1'
      INTO v_jobs USING '\m(families|family_members|family_conflict_resolutions)\M';
    IF v_jobs IS NOT NULL THEN
      RAISE EXCEPTION 'E8 G3: cron jobs call these objects (%): unschedule them first', v_jobs;
    END IF;
  END IF;
END $$;

DROP TABLE IF EXISTS public.family_conflict_resolutions, public.family_members, public.families;

COMMIT;
