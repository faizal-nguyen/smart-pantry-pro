#!/usr/bin/env python3
"""Real PostgreSQL test of the six V11-06 E8 migrations (G1 to G6), in disposable local databases.

Starts from the fixture of test-e8-orphan-tables-db.py (production shape of the G objects, kept
tables, shared trigger functions, the rows counted on 2026-11-29), plus quick_action_shortcuts,
policies shaped like production's, two accounts and the repository's deletion and export
functions. Applies the six migrations in production order (G1, G3, G4, G2, G5, G6), each twice:
each removes its group and only it, the survey then finds no G object, kept tables and shared
functions are intact, deletion and export still work. The row guard stops a migration on a row
added since the survey, and an object outside G1-G6 that depends on a G object stops it (no
CASCADE): either way the group is left as it was.
"""
import importlib.util
import json
from pathlib import Path
import subprocess
import uuid

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
spec = importlib.util.spec_from_file_location("e8_survey_tests", HERE / "test-e8-orphan-tables-db.py")
survey = importlib.util.module_from_spec(spec)
spec.loader.exec_module(survey)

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


def apply(path, database, error=None):
    result = subprocess.run(survey.command(database) + ["-f", str(path)], text=True, capture_output=True)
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
        report = survey_report(database)
        kept_before = report["kept_tables"]
        check("before: only calculate_weather_impact is missing, nothing blocks",
              report["missing"] == ["calculate_weather_impact"] and report["blocking_dependents"] is None)
        done = []
        for group, path in MIGRATIONS:
            apply(path, database)
            done.append(group)
            check(f"{group} removes its group", present(database, group) == 0)
            check(f"{group} leaves the other groups", all(present(database, other) > 0 for other in GROUPS if other not in done))
            apply(path, database)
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


def guards_leave_the_group_as_it_was():
    database = new_database(survey.FIXTURE, EXTRAS)
    try:
        paths = dict(MIGRATIONS)
        before = {group: present(database, group) for group in GROUPS}
        run("INSERT INTO public.context_rules (rule_name, rule_type, trigger_conditions, adaptations) "
            "VALUES ('nouvelle', 'weather', '{}', '[]');", database)
        message = apply(paths["G2"], database, error="E8 G2")
        check("a row added to a table that had some stops its group: " + message.strip().splitlines()[0],
              "public.context_rules has 11 rows, 10 at the survey of 2026-11-29" in message)
        check("and leaves the group whole", present(database, "G2") == before["G2"])
        run(f"INSERT INTO public.panic_events (user_id) VALUES ('{A}');", database)
        message = apply(paths["G1"], database, error="E8 G1")
        check("a row in a table that had none stops its group",
              "public.panic_events has 1 rows, 0 at the survey of 2026-11-29" in message
              and present(database, "G1") == before["G1"])
        message = apply(paths["G5"], database, error="E8 G5")
        check("a cron job calling one of its functions stops its group",
              "cron jobs call these objects (cleanup-old-data)" in message and present(database, "G5") == before["G5"])
        run("DELETE FROM cron.job WHERE jobname = 'cleanup-old-data';", database)
        apply(paths["G5"], database)
        check("once the job is unscheduled, the group goes", present(database, "G5") == 0)
    finally:
        run(f"DROP DATABASE IF EXISTS {database} WITH (FORCE);", "postgres")


def dependents_stop_the_drop():
    database = new_database(survey.FIXTURE, EXTRAS, survey.BLOCKING, "DELETE FROM cron.job WHERE jobname = 'cleanup-old-data';")
    try:
        paths = dict(MIGRATIONS)
        before = {group: present(database, group) for group in GROUPS}
        for group in ("G1", "G2", "G3", "G6"):
            apply(paths[group], database, error="because other objects depend on")
            check(f"{group}: an object outside G1-G6 depends on it, nothing is dropped", present(database, group) == before[group])
        for group in ("G4", "G5"):
            apply(paths[group], database)
            check(f"{group}: nothing depends on it, it goes", present(database, group) == 0)
    finally:
        run(f"DROP DATABASE IF EXISTS {database} WITH (FORCE);", "postgres")


def main():
    no_cascade_in_the_migrations()
    migrations_remove_g1_to_g6()
    guards_leave_the_group_as_it_was()
    dependents_stop_the_drop()
    print(f"E8 migrations DB checks passed: {checks}")


if __name__ == "__main__":
    main()
