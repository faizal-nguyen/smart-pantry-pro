#!/usr/bin/env python3
"""Real PostgreSQL test of supabase/checks/e8-orphan-tables-backup.sql and of
scripts/e8-backup-trial.py (V11-06 E8), in disposable local databases.

Source: the fixture of test-e8-orphan-tables-db.py (realistic columns and awkward values in the
five tables that hold rows), completed with what the backup must also carry: an identity column,
a generated column, a used serial sequence, an index on a materialized view, forced row level
security, policies, comments, grants with and without grant option, a revoked function grant.
The backup is copied as the Supabase SQL editor does, restored by the trial into another
database, backed up again: both must match. A changed or a missing row must be caught.
"""
import copy
import importlib.util
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import uuid

HERE = Path(__file__).resolve().parent


def module(name, file):
    spec = importlib.util.spec_from_file_location(name, HERE / file)
    loaded = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(loaded)
    return loaded


survey = module("e8_survey_tests", "test-e8-orphan-tables-db.py")
trial = module("e8_backup_trial", "e8-backup-trial.py")
MIGRATIONS = dict(module("e8_migration_tests", "test-e8-migrations-db.py").MIGRATIONS)
SOURCE = "e8_backup_test_" + uuid.uuid4().hex[:12]
USER = "00000000-0000-4000-8000-00000000000a"
checks = 0

EXTRAS = f"""
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN CREATE ROLE service_role NOLOGIN; END IF;
END $$;
CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$ SELECT '{{}}'::jsonb $$;
INSERT INTO auth.users (id) VALUES ('{USER}');
CREATE TABLE public.quick_action_shortcuts (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE, label text NOT NULL,
  label_length integer GENERATED ALWAYS AS (length(label)) STORED);
INSERT INTO public.quick_action_shortcuts (user_id, label) VALUES ('{USER}', 'Pâtes'), ('{USER}', 'Œufs');
INSERT INTO public.panic_preferences (user_id) SELECT NULL FROM generate_series(1, 3);
CREATE INDEX idx_translation_cache_lookup ON public.translation_cache (source_text, source_language, target_language);
CREATE UNIQUE INDEX panic_analytics_daily_date ON public.panic_analytics_daily (date);
ALTER TABLE public.context_rules ADD CONSTRAINT context_rules_rule_type_check CHECK (rule_type IN ('weather', 'schedule'));
ALTER TABLE public.context_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.context_rules FORCE ROW LEVEL SECURITY;
CREATE POLICY "Tout le monde lit les règles" ON public.context_rules FOR SELECT TO authenticated, anon USING (active);
ALTER TABLE public.api_usage_tracking ENABLE ROW LEVEL SECURITY;
CREATE POLICY admin_writes ON public.api_usage_tracking AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK ((auth.jwt() ->> 'role') = 'admin');
COMMENT ON TABLE public.context_rules IS 'Règles du « système contextuel », jamais lues';
COMMENT ON VIEW public.api_cost_monitoring IS 'Coûts d''API';
GRANT SELECT ON public.active_promotions, public.store_partnerships TO anon;
GRANT SELECT, INSERT ON public.context_rules TO authenticated WITH GRANT OPTION;
GRANT UPDATE ON public.context_rules TO authenticated;
GRANT ALL ON public.translation_cache TO service_role;
GRANT SELECT ON public.api_cost_monitoring TO authenticated;
REVOKE EXECUTE ON FUNCTION public.cleanup_old_data() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.cleanup_old_data() TO service_role;
"""
ROWS = {"allergen_translations": 16, "translation_cache": 76, "api_usage_tracking": 11, "recipe_price_estimates": 17,
        "context_rules": 10, "quick_action_shortcuts": 2, "panic_preferences": 3}


def check(label, condition):
    global checks
    assert condition, label
    checks += 1


def relation(backup, name):
    return next(r for r in backup["relations"] if r["name"] == name)


def as_the_editor_copies(backup, directory, name="backup.json"):
    path = Path(directory) / name
    path.write_text(json.dumps([{"e8_backup": backup}], ensure_ascii=False, indent=2))
    return path


def backup_content(backup):
    check("taken read-only, schema-qualified, in UTC", backup["read_only"] is True
          and backup["search_path"] == '""' and backup["timezone"] == "UTC")
    check("22 relations and the 10 functions of the fixture",
          len(backup["relations"]) == 22 and len(backup["functions"]) == 10)
    rows = {r["name"]: r["rows"] for r in backup["relations"] if r["rows"]}
    check("rows of every table that holds some: " + json.dumps(rows), rows == ROWS)
    check("total rows", backup["total_rows"] == sum(ROWS.values()))
    expected = survey.run("SET TimeZone = 'UTC'; SELECT md5(coalesce((SELECT jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text) "
                          "FROM public.translation_cache t), '[]')::text);", database=SOURCE).splitlines()[-1]
    check("md5 of the rows, as recomputed in the source", relation(backup, "translation_cache")["md5"] == expected)
    texts = [row["source_text"] for row in relation(backup, "translation_cache")["data"]]
    check("awkward values kept as they are", "Ligne 1\nseconde ligne $e8$ \\ \"citée\" 🍅" in texts)
    check("views and materialized views: definition, no rows",
          relation(backup, "api_cost_monitoring")["definition"].lstrip().startswith("SELECT")
          and relation(backup, "api_cost_monitoring")["rows"] is None
          and relation(backup, "panic_analytics_daily")["populated"] is False)
    shortcuts = {c["name"]: c for c in relation(backup, "quick_action_shortcuts")["columns"]}
    check("identity and generated columns", shortcuts["id"]["identity"] == "a"
          and shortcuts["label_length"]["generated"] == "s" and shortcuts["label_length"]["default"] == "length(label)")
    sequence = relation(backup, "panic_preferences")["sequences"][0]
    check("a used serial sequence and its value",
          sequence["name"] == "public.panic_preferences_id_seq" and sequence["last_value"] == 3)
    rules = relation(backup, "context_rules")
    check("forced row level security, policy, comment and grants of context_rules",
          rules["force_row_level_security"] is True and rules["policies"][0]["roles"] == ["anon", "authenticated"]
          and rules["comment"].startswith("Règles") and any(item.startswith("authenticated=a*r*w/") for item in rules["acl"]))
    check("defaults are schema-qualified", any(c["default"] == "extensions.uuid_generate_v4()" for c in rules["columns"]))
    check("an IN list on a varchar column is stored with the array cast the reparse moves",
          trial.array_cast_rewrites(backup) == ["context_rules_rule_type_check"])
    stored = "CHECK (((t)::text = ANY ((ARRAY['a'::character varying, 'b''c'::character varying])::text[])))"
    check("the rewrite only moves the cast, values unchanged",
          trial.element_casts(stored) == "CHECK (((t)::text = ANY (ARRAY[('a'::character varying)::text, "
                                         "('b''c'::character varying)::text])))"
          and trial.element_casts("CHECK ((t > 0))") == "CHECK ((t > 0))")
    cleanup = next(f for f in backup["functions"] if f["name"] == "cleanup_old_data")
    check("a revoked function grant", not any(item.startswith("=") for item in cleanup["acl"])
          and any(item.startswith("service_role=X/") for item in cleanup["acl"]))


def restore_round_trip(backup, directory):
    path = as_the_editor_copies(backup, directory)
    check("the editor's copy loads back to the same value", trial.load(path) == backup)
    sql = trial.restore_sql(backup)
    check("the restore is one transaction that drops nothing",
          sql.startswith("BEGIN;") and sql.rstrip().endswith("COMMIT;") and "DROP " not in sql)
    result = trial.trial(trial.load(path))
    restored, differences = result.restored, result.differences
    check("restored from the backup alone, identical: " + json.dumps(differences), differences == {})
    check("same rows after the restore", restored["total_rows"] == backup["total_rows"]
          and relation(restored, "translation_cache")["md5"] == relation(backup, "translation_cache")["md5"])
    result = subprocess.run([sys.executable, str(HERE / "e8-backup-trial.py"), str(path)], text=True, capture_output=True)
    check("the command says so and exits 0", result.returncode == 0 and "restore identical to the backup" in result.stdout)


def maintain_grant(backup):
    """Production runs PostgreSQL 17, whose grants include MAINTAIN ('m'); the local server is 16."""
    later = copy.deepcopy(backup)
    rules = relation(later, "context_rules")
    rules["acl"] = rules["acl"] + [f"anon=rm/{rules['owner']}"]
    check("the restore SQL keeps MAINTAIN for PostgreSQL 17",
          'GRANT MAINTAIN, SELECT ON TABLE public."context_rules" TO "anon";' in trial.restore_sql(later))
    result = trial.trial(later)
    differences, ignored = result.differences, result.ignored
    check("a local PostgreSQL 16 trial leaves MAINTAIN out, says so, and compares the rest",
          ignored == frozenset("m") and differences == {})


def one_group_and_the_migrations(backup):
    sql = trial.restore_sql(backup, groups={"G2"})
    check("--sql G2 rebuilds G2 alone", 'CREATE TABLE public."context_rules"' in sql
          and "translation_cache" not in sql and "panic" not in sql)
    try:
        trial.trial(backup, [MIGRATIONS["G1"]])
        stopped = ""
    except RuntimeError as error:
        stopped = str(error)
    check("on the restored copy the row guard stops G1 (rows the survey did not count)",
          "E8 G1: public.panic_preferences has 3 rows, 0 at the survey" in stopped)
    left = trial.trial(backup, [MIGRATIONS[group] for group in ("G3", "G4", "G2", "G5", "G6")]).after_migrations
    check("the five other migrations, each run twice, leave G1 alone: " + json.dumps(left),
          left["relations"] == sorted(f'public."{name}"' for name in survey_g1_relations())
          and left["functions"] == ["public.cleanup_expired_solutions()", "public.get_user_panic_patterns(uuid)",
                                    "public.increment_solution_access(uuid)", "public.refresh_panic_analytics()"]
          and left["recipes"] == ("5", "5"))


def survey_g1_relations():
    return ["panic_analytics_daily", "panic_events", "panic_preferences", "pre_computed_solutions",
            "quick_action_shortcuts", "quick_actions_usage"]


def damage_is_caught(backup, directory):
    changed = copy.deepcopy(backup)
    relation(changed, "translation_cache")["data"][0]["translated_text"] = "modifié"
    differences = trial.trial(changed).differences
    check("a changed row is caught", "md5" in differences.get("relation translation_cache", []))
    missing = copy.deepcopy(backup)
    relation(missing, "context_rules")["data"].pop()
    differences = trial.trial(missing).differences
    check("a missing row is caught", {"rows", "md5"} <= set(differences.get("relation context_rules", []))
          and "total_rows" in differences)
    path = as_the_editor_copies(changed, directory, "changed.json")
    result = subprocess.run([sys.executable, str(HERE / "e8-backup-trial.py"), str(path)], text=True, capture_output=True)
    check("the command exits 1 on a damaged backup", result.returncode == 1 and "MD5 DIFFERS" in result.stdout)
    wrong = Path(directory) / "wrong.json"
    wrong.write_text(json.dumps({**backup, "search_path": "public"}))
    try:
        trial.load(wrong)
        loaded = True
    except ValueError:
        loaded = False
    check("a backup taken with a search_path is refused", not loaded)


def main():
    survey.run(f"CREATE DATABASE {SOURCE};", database="postgres")
    try:
        survey.run(survey.FIXTURE, database=SOURCE)
        survey.run(EXTRAS, database=SOURCE)
        backup = trial.take_backup(SOURCE)
        backup_content(backup)
        with tempfile.TemporaryDirectory() as directory:
            restore_round_trip(backup, directory)
            maintain_grant(backup)
            one_group_and_the_migrations(backup)
            damage_is_caught(backup, directory)
    finally:
        survey.run(f"DROP DATABASE IF EXISTS {SOURCE} WITH (FORCE);", database="postgres")
    print(f"E8 backup DB checks passed: {checks}")


if __name__ == "__main__":
    main()
