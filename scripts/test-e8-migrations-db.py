#!/usr/bin/env python3
"""Real PostgreSQL test of the six V11-06 E8 migrations (G1 to G6), in disposable local databases.

Starts from the fixture of test-e8-orphan-tables-db.py (production shape of the G objects, kept
tables, shared trigger functions, the rows counted on 2026-11-29), plus quick_action_shortcuts,
policies shaped like production's, two accounts and the repository's deletion and export
functions. Applies the six migrations in production order (G1, G3, G4, G2, G5, G6), each twice:
each removes its group and only it, the survey then finds no G object, kept tables and shared
functions are intact, deletion and export still work. The guards compare each table with the
backup (rows and md5): the fixture's rows are not production's, so the tests fit the guards to a
backup of the fixture, as the migrations were fitted to the backup of 2026-11-29. A row added,
changed or removed since, a cron job naming an object of the group (in any case), or an object
outside G1-G6 that depends on a G object (no CASCADE) stops the migration: the group is left
as it was.
"""
import importlib.util
import json
from pathlib import Path
import re
import subprocess
import uuid

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent


def module(name, file):
    spec = importlib.util.spec_from_file_location(name, HERE / file)
    loaded = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(loaded)
    return loaded


survey = module("e8_survey_tests", "test-e8-orphan-tables-db.py")
trial = module("e8_backup_trial", "e8-backup-trial.py")

MIGRATIONS = [(group, ROOT / "supabase/migrations" / name) for group, name in [
    ("G1", "20261129120000_v11_06_e8_g1_panic_mode.sql"),
    ("G3", "20261129120100_v11_06_e8_g3_old_household.sql"),
    ("G4", "20261129120200_v11_06_e8_g4_old_meal_planning.sql"),
    ("G2", "20261129120300_v11_06_e8_g2_contextual_system.sql"),
    ("G5", "20261129120400_v11_06_e8_g5_old_privacy.sql"),
    ("G6", "20261129120500_v11_06_e8_g6_recipe_seeding.sql"),
]]
GROUPS = {
    "G1": (["panic_analytics_daily", "panic_events", "pre_computed_solutions", "panic_preferences",
            "quick_action_shortcuts", "quick_actions_usage"],
           ["cleanup_expired_solutions", "increment_solution_access", "get_user_panic_patterns", "refresh_panic_analytics"]),
    "G2": (["active_promotions", "store_partnerships", "context_cache", "contextual_user_preferences", "context_rules"],
           ["cleanup_context_cache", "calculate_weather_impact"]),
    "G3": (["families", "family_members", "family_conflict_resolutions"], []),
    "G4": (["meal_planning_templates", "meal_planning_analytics"], []),
    "G5": (["analytics_events"], ["cleanup_old_data", "delete_user_data"]),
    "G6": (["api_cost_monitoring", "allergen_translations", "translation_cache", "api_usage_tracking", "recipe_price_estimates"],
           ["detect_allergens", "estimate_api_cost", "update_recipe_price_estimates_updated_at"]),
}
VIEWS = {"panic_analytics_daily", "api_cost_monitoring"}
CRON_NAMES = re.compile(r"USING '\\m\(([\w|]+)\)\\M'")
A = "00000000-0000-4000-8000-00000000000a"
B = "00000000-0000-4000-8000-00000000000b"
checks = 0

EXTRAS = f"""
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
CREATE TABLE public.quick_action_shortcuts (id uuid PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE, label text);
CREATE UNIQUE INDEX panic_analytics_daily_date ON public.panic_analytics_daily (date);
ALTER TABLE public.recipes ADD COLUMN user_id uuid;
ALTER TABLE public.families ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Family members can view family" ON public.families FOR SELECT
  USING (auth.uid() IN (SELECT m.user_id FROM public.family_members m WHERE m.family_id = families.id));
ALTER TABLE public.recipe_price_estimates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view recipe price estimates" ON public.recipe_price_estimates FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.recipes r WHERE r.id = recipe_id AND r.user_id = auth.uid()));
INSERT INTO auth.users (id) VALUES ('{A}'), ('{B}');
INSERT INTO public.recipe_conversations (id, user_id) VALUES (101, '{A}'), (102, '{A}'), (103, '{B}');
INSERT INTO public.weekly_meal_plans (user_id) VALUES ('{A}'), ('{B}');
"""


def check(label, condition):
    global checks
    assert condition, label
    checks += 1


def run(sql, database, error=None):
    return survey.run(sql, database=database, error=error)


def tables(group):
    return [name for name in GROUPS[group][0] if name not in VIEWS]


def fitted(path, backup, wrong=None):
    """The migration with its guards fitted to this backup; wrong: a table given a false md5."""
    text = trial.fit_guards(path.read_text(), backup)
    if wrong:
        text, found = re.subn(rf"\('{wrong}', (\d+), '[0-9a-f]{{32}}'\)", rf"('{wrong}', \1, '{'0' * 32}')", text)
        assert found == 1, wrong
    return text


def apply(path, database, error=None, backup=None, wrong=None):
    """Runs a migration file as it is, or fitted to a backup of the test database."""
    text = fitted(path, backup, wrong) if backup else path.read_text()
    result = subprocess.run(survey.command(database), input=text, text=True, capture_output=True)
    if error:
        assert result.returncode != 0 and error in result.stderr, result.stderr or result.stdout
        return result.stderr
    assert result.returncode == 0, result.stderr
    return result.stdout


def present(database, group):
    relations, functions = GROUPS[group]
    names = ", ".join(f"'{name}'" for name in functions) or "NULL"
    sql = ("SELECT " + " + ".join(f"(to_regclass('public.{name}') IS NOT NULL)::int" for name in relations)
           + f" + (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace "
           f"WHERE n.nspname = 'public' AND p.proname IN ({names}))::int;")
    return int(run(sql, database).splitlines()[-1])


def survey_report(database):
    result = subprocess.run(survey.command(database) + ["-c", survey.SURVEY.read_text()], text=True, capture_output=True)
    assert result.returncode == 0, result.stderr
    return json.loads(result.stdout)


def as_user(user, sql, database):
    return run(f"SELECT set_config('request.jwt.claim.sub', '{user}', false); {sql}", database).splitlines()[-1]


def new_database(*parts):
    database = "e8_migrations_" + uuid.uuid4().hex[:12]
    run(f"CREATE DATABASE {database};", "postgres")
    for sql in parts:
        run(sql, database)
    return database


def key_functions(database):
    for schema, name in (("private", "delete_user_rows"), ("public", "export_user_data")):
        _, statement, _ = survey.last_definition(schema, name)
        run("SET check_function_bodies = off;\n" + statement, database)


def no_cascade_in_the_migrations():
    for group, path in MIGRATIONS:
        code = [line.split("--", 1)[0] for line in path.read_text().splitlines()]
        check(f"{group}: no CASCADE, every drop guarded by IF EXISTS",
              not any("CASCADE" in line.upper() for line in code)
              and all("IF EXISTS" in line.upper() for line in code if line.lstrip().upper().startswith("DROP ")))


def migrations_remove_g1_to_g6():
    # Production has no cron job calling a G object (survey of 2026-11-29): the fixture's goes.
    database = new_database(survey.FIXTURE, EXTRAS, "DELETE FROM cron.job WHERE jobname = 'cleanup-old-data';")
    try:
        key_functions(database)
        before = json.loads(as_user(A, f"SELECT public.export_user_data('{A}');", database))
        check("before: the export lists the G tables with a user_id",
              {"analytics_events", "panic_events", "family_members", "contextual_user_preferences"} <= set(before))
        backup = trial.take_backup(database)
        g2 = present(database, "G2")
        message = apply(dict(MIGRATIONS)["G2"], database, error="does not match the backup")
        check("as written, the guards stop on the fixture: its rows are not those of the backup of 2026-11-29",
              "E8 G2: public.context_rules does not match the backup of 2026-11-29 (10 rows" in message
              and present(database, "G2") == g2)
        report = survey_report(database)
        kept_before = report["kept_tables"]
        check("before: only calculate_weather_impact is missing, nothing blocks",
              report["missing"] == ["calculate_weather_impact"] and report["blocking_dependents"] is None)
        done = []
        for group, path in MIGRATIONS:
            apply(path, database, backup=backup)
            done.append(group)
            check(f"{group} removes its group", present(database, group) == 0)
            check(f"{group} leaves the other groups", all(present(database, other) > 0 for other in GROUPS if other not in done))
            apply(path, database, backup=backup)
            check(f"{group} runs a second time without error", present(database, group) == 0)
        report = survey_report(database)
        everything =sorted(name for relations, functions in GROUPS.values() for name in relations + functions)
        check("after: the survey finds no G object", report["missing"] == everything
              and all(report[key] is None for key in ("blocking_dependents", "foreign_keys", "triggers", "citing_functions",
                                                      "cron_jobs", "realtime")))
        check("kept tables untouched", report["kept_tables"] == kept_before)
        check("shared trigger functions and their triggers stay", run(
            "SELECT count(*) FROM pg_trigger WHERE NOT tgisinternal AND tgname IN "
            "('update_seasonal_products_updated_at', 'update_weekly_meal_plans_updated_at') AND tgfoid IN "
            "('public.update_updated_at_column()'::regprocedure, 'public.update_meal_planning_updated_at()'::regprocedure);",
            database).splitlines()[-1] == "2")
        check("recipes keep their rows", run("SELECT count(*) FROM public.recipes;", database).splitlines()[-1] == "5")
        after = json.loads(as_user(A, f"SELECT public.export_user_data('{A}');", database))
        check("after: the export runs, without the G tables, with A's rows",
              not ({"analytics_events", "panic_events", "family_members"} & set(after))
              and len(after["recipe_conversations"]) == 2 and len(after["weekly_meal_plans"]) == 1)
        run(f"SELECT private.delete_user_rows('{A}');", database)
        check("after: the deletion runs, removes A's rows and keeps B's", run(
            f"SELECT (SELECT count(*) FROM public.recipe_conversations WHERE user_id = '{A}')::text || ',' || "
            f"(SELECT count(*) FROM public.recipe_conversations WHERE user_id = '{B}') || ',' || "
            f"(SELECT count(*) FROM public.weekly_meal_plans);", database).splitlines()[-1] == "0,1,1")
    finally:
        run(f"DROP DATABASE IF EXISTS {database} WITH (FORCE);", "postgres")


def guards_name_the_whole_group():
    for group, path in MIGRATIONS:
        text = path.read_text()
        check(f"{group}: the row guard lists every table of the group, with rows and md5",
              sorted(trial.guard_values(text)) == sorted(tables(group)))
        names = CRON_NAMES.search(text)
        check(f"{group}: the cron guard names every object of the group",
              names is not None and sorted(names.group(1).split("|")) == sorted(GROUPS[group][0] + GROUPS[group][1]))
        guard = text[text.index("DO $$"):text.index("END $$;")]
        check(f"{group}: each table is locked before it is read, cron searched in any case",
              guard.index("LOCK TABLE") < guard.index("count(*)") and "command ~* $1" in guard)


def guards_check_the_backup():
    database = new_database(survey.FIXTURE, EXTRAS, "DELETE FROM cron.job WHERE jobname = 'cleanup-old-data';")
    try:
        paths = dict(MIGRATIONS)
        backup = trial.take_backup(database)
        before = {group: present(database, group) for group in GROUPS}
        run("UPDATE public.context_rules SET priority = priority + 1 "
            "WHERE id = (SELECT id FROM public.context_rules ORDER BY rule_name LIMIT 1);", database)
        message = apply(paths["G2"], database, error="E8 G2", backup=backup)
        check("a row changed since the backup stops its group, at the same count: " + message.strip().splitlines()[0],
              "public.context_rules does not match the backup of 2026-11-29 (10 rows, md5 " in message)
        run("DELETE FROM public.translation_cache WHERE id = (SELECT min(id::text)::uuid FROM public.translation_cache);",
            database)
        message = apply(paths["G6"], database, error="E8 G6", backup=backup)
        check("a row removed since the backup stops its group",
              "public.translation_cache does not match the backup of 2026-11-29 (75 rows" in message)
        run(f"INSERT INTO public.panic_events (user_id) VALUES ('{A}');", database)
        message = apply(paths["G1"], database, error="E8 G1", backup=backup)
        check("a row in a table that had none stops its group",
              "public.panic_events does not match the backup of 2026-11-29 (1 rows" in message)
        check("and each leaves its group whole", all(present(database, group) == before[group] for group in GROUPS))

        backup = trial.take_backup(database)
        for group, path in MIGRATIONS:
            stopped = [table for table in tables(group)
                       if f"public.{table} does not match the backup" in apply(path, database, error=f"E8 {group}",
                                                                               backup=backup, wrong=table)]
            check(f"{group}: each table of the guard is compared with the backup", stopped == tables(group))
            for name in GROUPS[group][0] + GROUPS[group][1]:
                run(f"INSERT INTO cron.job (jobname, schedule, command) VALUES ('capitals', '0 3 * * *', "
                    f"'SELECT Public.{name.upper()}();');", database)
                message = apply(path, database, error=f"E8 {group}", backup=backup)
                run("DELETE FROM cron.job WHERE jobname = 'capitals';", database)
                check(f"{group}: a cron job naming {name}, in capitals, stops it",
                      "cron jobs call these objects (capitals)" in message)
            check(f"{group}: still whole", present(database, group) == before[group])
        apply(paths["G5"], database, backup=backup)
        check("once nothing differs and no job calls it, the group goes", present(database, "G5") == 0)
    finally:
        run(f"DROP DATABASE IF EXISTS {database} WITH (FORCE);", "postgres")


def dependents_stop_the_drop():
    database = new_database(survey.FIXTURE, EXTRAS, survey.BLOCKING, "DELETE FROM cron.job WHERE jobname = 'cleanup-old-data';")
    try:
        paths = dict(MIGRATIONS)
        backup = trial.take_backup(database)
        before = {group: present(database, group) for group in GROUPS}
        for group in ("G1", "G2", "G3", "G6"):
            apply(paths[group], database, error="because other objects depend on", backup=backup)
            check(f"{group}: an object outside G1-G6 depends on it, nothing is dropped", present(database, group) == before[group])
        for group in ("G4", "G5"):
            apply(paths[group], database, backup=backup)
            check(f"{group}: nothing depends on it, it goes", present(database, group) == 0)
    finally:
        run(f"DROP DATABASE IF EXISTS {database} WITH (FORCE);", "postgres")


def main():
    no_cascade_in_the_migrations()
    guards_name_the_whole_group()
    migrations_remove_g1_to_g6()
    guards_check_the_backup()
    dependents_stop_the_drop()
    print(f"E8 migrations DB checks passed: {checks}")


if __name__ == "__main__":
    main()
