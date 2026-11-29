#!/usr/bin/env python3
"""Real PostgreSQL test of supabase/checks/e8-orphan-tables-survey.sql (V11-06 E8),
in a disposable local database.

The fixture holds the G1-G6 objects in their production shape (two left out, to be
reported missing), objects kept on purpose, and six objects outside G1-G6 that depend
on a G object: the survey must report exactly those as blocking. The four deletion and
export functions are loaded from their last migration: the survey must find them equal
to the repository, then report a changed body and an extra overload. Uses the local
test server described in docs/implementations/V10-01.md (Unix socket only, never TCP,
never an existing database).
"""
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import uuid

ROOT = Path(__file__).resolve().parents[1]
PSQL = os.environ.get("V10_TEST_PSQL", "/opt/homebrew/opt/postgresql@16/bin/psql")
SOCKET = "/private/tmp/smart-grocery-v10-pg"
PORT = "55438"
DATABASE = "e8_test_" + uuid.uuid4().hex[:12]
SURVEY = ROOT / "supabase/checks/e8-orphan-tables-survey.sql"
MIGRATIONS = ROOT / "supabase/migrations"
KEY_FUNCTIONS = [
    ("public", "process_pending_deletion_requests", "integer"),
    ("private", "delete_user_rows", "uuid"),
    ("public", "export_user_data", "uuid"),
    ("public", "export_assistant_memory", ""),
    ("private", "export_assistant_memory", ""),
]
checks = 0

FIXTURE = r"""
CREATE SCHEMA extensions;
CREATE EXTENSION "uuid-ossp" SCHEMA extensions;
CREATE SCHEMA auth;
CREATE TABLE auth.users (id uuid PRIMARY KEY);
CREATE SCHEMA private;
CREATE SCHEMA cron;
CREATE TABLE cron.job (jobid bigserial PRIMARY KEY, schedule text, command text, nodename text DEFAULT 'localhost',
  nodeport integer DEFAULT 5432, database text DEFAULT current_database(), username text DEFAULT current_user,
  active boolean DEFAULT true, jobname text);
CREATE PUBLICATION supabase_realtime;

CREATE FUNCTION public.update_updated_at_column() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END $$;
CREATE FUNCTION public.update_meal_planning_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END $$;

-- Kept tables.
CREATE TABLE public.recipes (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), updated_at timestamptz);
CREATE TABLE public.weekly_meal_plans (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, updated_at timestamptz);
CREATE TABLE public.seasonal_products (id serial PRIMARY KEY, updated_at timestamptz);
CREATE TABLE public.emergency_meal_templates (id serial PRIMARY KEY);
CREATE TABLE public.recipe_corrections_log (id serial PRIMARY KEY);
CREATE TABLE public.ingredient_substitutions (id serial PRIMARY KEY);
CREATE TABLE public.recipe_policy_skipped_log (id serial PRIMARY KEY);
CREATE TABLE public.recipe_conversations (id serial PRIMARY KEY, user_id uuid);
CREATE TABLE public.assistant_memory_state (id serial PRIMARY KEY);
CREATE TABLE public.assistant_summary_claims (id serial PRIMARY KEY);
CREATE TABLE public.recipe_discovery_batches (id serial PRIMARY KEY);
CREATE TRIGGER update_seasonal_products_updated_at BEFORE UPDATE ON public.seasonal_products
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_weekly_meal_plans_updated_at BEFORE UPDATE ON public.weekly_meal_plans
  FOR EACH ROW EXECUTE FUNCTION public.update_meal_planning_updated_at();

-- G1, without quick_action_shortcuts.
CREATE TABLE public.panic_events (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE, success boolean, created_at timestamptz DEFAULT now(),
  updated_at timestamptz);
CREATE TABLE public.pre_computed_solutions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid,
  access_count integer DEFAULT 0, valid_until timestamptz, updated_at timestamptz);
CREATE TABLE public.panic_preferences (id serial PRIMARY KEY, user_id uuid, updated_at timestamptz);
CREATE TABLE public.quick_actions_usage (id serial PRIMARY KEY, user_id uuid);
CREATE MATERIALIZED VIEW public.panic_analytics_daily AS
  SELECT date(created_at) AS date, count(*) AS total_panics FROM public.panic_events GROUP BY 1 WITH NO DATA;
CREATE TRIGGER update_panic_events_updated_at BEFORE UPDATE ON public.panic_events
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE FUNCTION public.cleanup_expired_solutions() RETURNS void LANGUAGE plpgsql AS $$
BEGIN DELETE FROM pre_computed_solutions WHERE valid_until < now(); END $$;
CREATE FUNCTION public.increment_solution_access(solution_id uuid) RETURNS void LANGUAGE plpgsql AS $$
BEGIN UPDATE pre_computed_solutions SET access_count = access_count + 1 WHERE id = solution_id; END $$;
CREATE FUNCTION public.get_user_panic_patterns(target_user_id uuid) RETURNS jsonb LANGUAGE plpgsql AS $$
BEGIN RETURN (SELECT jsonb_agg(p) FROM panic_events p WHERE p.user_id = target_user_id); END $$;
CREATE FUNCTION public.refresh_panic_analytics() RETURNS void LANGUAGE plpgsql AS $$
BEGIN REFRESH MATERIALIZED VIEW public.panic_analytics_daily; END $$;

-- G2, without calculate_weather_impact.
CREATE TABLE public.store_partnerships (id serial PRIMARY KEY, updated_at timestamptz);
CREATE TABLE public.active_promotions (id serial PRIMARY KEY,
  store_id integer REFERENCES public.store_partnerships(id) ON DELETE CASCADE);
CREATE TABLE public.context_cache (id serial PRIMARY KEY, expires_at timestamptz);
CREATE TABLE public.contextual_user_preferences (id serial PRIMARY KEY, user_id uuid);
CREATE TABLE public.context_rules (id uuid PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
  rule_name varchar(100) NOT NULL UNIQUE, rule_type varchar(50) NOT NULL, trigger_conditions jsonb NOT NULL,
  adaptations jsonb NOT NULL, priority integer DEFAULT 5, confidence_threshold decimal(3,2) DEFAULT 0.7,
  active boolean DEFAULT true, family_mode_enabled boolean DEFAULT false, family_consensus_required boolean DEFAULT false,
  created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now());
CREATE TRIGGER update_store_partnerships_updated_at BEFORE UPDATE ON public.store_partnerships
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE FUNCTION public.cleanup_context_cache() RETURNS void LANGUAGE plpgsql AS $$
BEGIN DELETE FROM context_cache WHERE expires_at < now(); END $$;

-- G3.
CREATE TABLE public.families (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), updated_at timestamptz);
CREATE TABLE public.family_members (id serial PRIMARY KEY,
  family_id uuid REFERENCES public.families(id) ON DELETE CASCADE, user_id uuid);
CREATE TABLE public.family_conflict_resolutions (id serial PRIMARY KEY,
  family_id uuid REFERENCES public.families(id) ON DELETE CASCADE);
CREATE TRIGGER update_families_updated_at BEFORE UPDATE ON public.families
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
ALTER TABLE public.family_members ENABLE ROW LEVEL SECURITY;
CREATE POLICY family_view ON public.family_members
  USING (EXISTS (SELECT 1 FROM public.families f WHERE f.id = family_id));

-- G4.
CREATE TABLE public.meal_planning_templates (id serial PRIMARY KEY, updated_at timestamptz);
CREATE TABLE public.meal_planning_analytics (id serial PRIMARY KEY, user_id uuid);
CREATE TRIGGER update_meal_planning_templates_updated_at BEFORE UPDATE ON public.meal_planning_templates
  FOR EACH ROW EXECUTE FUNCTION public.update_meal_planning_updated_at();

-- G5.
CREATE TABLE public.analytics_events (id serial PRIMARY KEY, user_id uuid, created_at timestamptz DEFAULT now());
CREATE FUNCTION public.cleanup_old_data() RETURNS void LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN DELETE FROM public.analytics_events WHERE created_at < now() - interval '90 days'; END $$;
CREATE FUNCTION public.delete_user_data(p_user_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN DELETE FROM public.analytics_events WHERE user_id = p_user_id; END $$;

-- G6.
CREATE TABLE public.allergen_translations (id uuid PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
  allergen_key varchar(50) NOT NULL, language_code char(2) NOT NULL, translation varchar(100) NOT NULL,
  common_ingredients text[] DEFAULT '{}', severity_level integer CHECK (severity_level >= 1 AND severity_level <= 5),
  created_at timestamp DEFAULT now(), UNIQUE (allergen_key, language_code));
CREATE TABLE public.translation_cache (id uuid PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
  source_text text NOT NULL, source_language char(2) NOT NULL, target_language char(2) NOT NULL,
  translated_text text NOT NULL, context varchar(50), created_at timestamp DEFAULT now(),
  expires_at timestamp DEFAULT now() + interval '90 days',
  UNIQUE (source_text, source_language, target_language, context));
CREATE TABLE public.api_usage_tracking (id uuid PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
  service varchar(50) NOT NULL, cost decimal(10,4) NOT NULL, tokens_used integer, endpoint varchar(200),
  "timestamp" timestamp DEFAULT now(), batch_size integer DEFAULT 1, success boolean DEFAULT true, error_message text);
CREATE TABLE public.recipe_price_estimates (id uuid PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
  recipe_id uuid NOT NULL REFERENCES public.recipes(id) ON DELETE CASCADE, ingredient_estimates jsonb NOT NULL,
  total_estimated_cost decimal(10,2) NOT NULL, estimate_source varchar(50) NOT NULL, currency varchar(3) DEFAULT 'EUR',
  created_at timestamp DEFAULT now(), updated_at timestamp DEFAULT now());
CREATE VIEW public.api_cost_monitoring AS
  SELECT service, sum(cost) AS daily_cost FROM public.api_usage_tracking GROUP BY service;
CREATE FUNCTION public.detect_allergens(ingredient_list text[]) RETURNS text[] LANGUAGE plpgsql AS $$
BEGIN RETURN ARRAY(SELECT allergen_key FROM allergen_translations WHERE language_code = 'fr'); END $$;
CREATE FUNCTION public.estimate_api_cost(p_service varchar, p_operation varchar, p_batch_size integer DEFAULT 1)
  RETURNS numeric LANGUAGE plpgsql AS $$ BEGIN RETURN 0.001 * p_batch_size; END $$;
CREATE FUNCTION public.update_recipe_price_estimates_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END $$;
CREATE TRIGGER update_recipe_price_estimates_timestamp BEFORE UPDATE ON public.recipe_price_estimates
  FOR EACH ROW EXECUTE FUNCTION public.update_recipe_price_estimates_updated_at();

-- Rows as counted in production (E0), with values a copy can damage (quotes, accents, new lines,
-- a dollar tag, an emoji, nulls), cron jobs and Realtime.
INSERT INTO public.allergen_translations (allergen_key, language_code, translation, common_ingredients, severity_level, created_at)
  SELECT 'allergène_' || i, 'fr', 'Traduction « ' || i || ' » de l''œuf', ARRAY['beurre d''arachide', 'noix $' || i],
    1 + i % 5, timestamp '2025-01-05 10:00:00' + i * interval '1 minute' FROM generate_series(1, 16) i;
INSERT INTO public.translation_cache (source_text, source_language, target_language, translated_text, context, created_at, expires_at)
  SELECT 'Ligne ' || i || E'\nseconde ligne $e8$ \\ "citée" 🍅', 'en', 'fr', 'Texte traduit n°' || i,
    CASE WHEN i % 3 = 0 THEN NULL ELSE 'ingredient' END, timestamp '2025-01-05 10:00:00.123456',
    timestamp '2025-04-05 10:00:00' FROM generate_series(1, 76) i;
INSERT INTO public.api_usage_tracking (service, cost, tokens_used, endpoint, "timestamp", batch_size, success, error_message)
  SELECT 'openai', 0.0125 * i, CASE WHEN i % 2 = 0 THEN NULL ELSE i * 100 END, '/v1/chat/completions',
    timestamp '2025-01-06 08:00:00' + i * interval '1 hour', i, i % 4 <> 0,
    CASE WHEN i % 4 = 0 THEN 'quota "dépassé"' END FROM generate_series(1, 11) i;
INSERT INTO public.recipes (id) SELECT format('30000000-0000-4000-8000-%s', lpad(i::text, 12, '0'))::uuid FROM generate_series(1, 5) i;
INSERT INTO public.recipe_price_estimates (recipe_id, ingredient_estimates, total_estimated_cost, estimate_source, created_at, updated_at)
  SELECT format('30000000-0000-4000-8000-%s', lpad((1 + i % 5)::text, 12, '0'))::uuid,
    jsonb_build_object('items', jsonb_build_array(jsonb_build_object('nom', 'tomate', 'prix', 1.5 * i)), 'note', 'l''été'),
    12.34 + i, 'standard', timestamp '2025-01-07 09:00:00', timestamp '2025-01-08 09:00:00' FROM generate_series(1, 17) i;
INSERT INTO public.context_rules (rule_name, rule_type, trigger_conditions, adaptations, priority, created_at, updated_at)
  SELECT 'règle ' || i, 'weather', jsonb_build_object('temp_max', i, 'saison', 'été'), '[{"action": "soupe"}]', i,
    timestamptz '2025-08-30 12:00:00+02' + i * interval '1 day', timestamptz '2025-08-30 12:00:00+02'
    FROM generate_series(1, 10) i;
INSERT INTO public.recipe_corrections_log (id) SELECT i FROM generate_series(1, 114) i;
INSERT INTO public.recipe_conversations (id) SELECT i FROM generate_series(1, 10) i;
INSERT INTO cron.job (jobname, schedule, command) VALUES
  ('cleanup-old-data', '0 2 * * *', 'SELECT public.cleanup_old_data();'),
  ('process-deletion-requests', '0 * * * *', 'SELECT public.process_pending_deletion_requests(10);');
ALTER PUBLICATION supabase_realtime ADD TABLE public.panic_events, public.weekly_meal_plans;
"""

# Outside G1-G6, each depends on a G object: a DROP without CASCADE would fail.
BLOCKING = r"""
CREATE VIEW public.kept_rules_view AS SELECT count(*) AS n FROM public.context_rules;
CREATE TABLE public.kept_family_links (id serial PRIMARY KEY, family_id uuid REFERENCES public.families(id));
ALTER TABLE public.weekly_meal_plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY family_plans ON public.weekly_meal_plans
  USING (EXISTS (SELECT 1 FROM public.family_members m WHERE m.user_id = weekly_meal_plans.user_id));
CREATE TRIGGER kept_recipes_timestamp BEFORE UPDATE ON public.recipes
  FOR EACH ROW EXECUTE FUNCTION public.update_recipe_price_estimates_updated_at();
CREATE FUNCTION public.kept_atomic_count() RETURNS bigint LANGUAGE sql
  BEGIN ATOMIC SELECT count(*) FROM public.translation_cache; END;
CREATE FUNCTION public.kept_row_type(e public.panic_events) RETURNS boolean LANGUAGE sql AS $$ SELECT e.success $$;
-- A plain SQL body records no dependency: only the text search finds it.
CREATE FUNCTION public.kept_plain_sql() RETURNS bigint LANGUAGE sql AS $$ SELECT count(*) FROM public.meal_planning_analytics $$;
"""
REMOVE_BLOCKING = """
DROP VIEW public.kept_rules_view; DROP TABLE public.kept_family_links; DROP POLICY family_plans ON public.weekly_meal_plans;
DROP TRIGGER kept_recipes_timestamp ON public.recipes; DROP FUNCTION public.kept_atomic_count();
DROP FUNCTION public.kept_row_type(public.panic_events);
"""


def command(database=DATABASE):
    return [PSQL, "-X", "-q", "-A", "-t", "-h", SOCKET, "-p", PORT, "-d", database, "-v", "ON_ERROR_STOP=1"]


def run(sql, *, database=DATABASE, error=None):
    result = subprocess.run(command(database), input=sql, text=True, capture_output=True)
    if error:
        assert result.returncode != 0 and error in result.stderr, result.stderr or result.stdout
        return result.stderr
    assert result.returncode == 0, result.stderr
    return result.stdout.strip()


def check(label, condition):
    global checks
    assert condition, label
    checks += 1


def survey(one_query=True):
    """One query, as the Supabase SQL editor sends it; or statement by statement (-f)."""
    extra = ["-c", SURVEY.read_text()] if one_query else ["-f", str(SURVEY)]
    result = subprocess.run(command() + extra, text=True, capture_output=True)
    assert result.returncode == 0, result.stderr
    return json.loads(result.stdout)


def last_definition(schema, name):
    """(migration, CREATE statement, md5 of the body) of the last definition in the repository."""
    header = re.compile(r'CREATE\s+(?:OR\s+REPLACE\s+)?FUNCTION\s+(?:"?(\w+)"?\.)?"?' + name + r'"?\s*\(', re.I)
    found = None
    for path in sorted(MIGRATIONS.glob("*.sql")):
        text = path.read_text()
        for match in header.finditer(text):
            if (match.group(1) or "public").lower() != schema:
                continue
            tag = re.compile(r"\bAS\s+(\$\w*\$)", re.I).search(text, match.end())
            body_end = text.index(tag.group(1), tag.end())
            end = text.index(";", body_end + len(tag.group(1)))
            body = text[tag.end():body_end]
            found = (path.name, text[match.start():end + 1], hashlib.md5(body.encode()).hexdigest())
    return found


def survey_expectations():
    pattern = re.compile(r"\('(\w+)\.(\w+)\(([\w ]*)\)', '([0-9a-f]{32})', '(\d{14})'\)")
    return {(schema, name, args): (md5, migration) for schema, name, args, md5, migration in pattern.findall(SURVEY.read_text())}


def by(items, key):
    return {item[key]: item for item in items or []}


def key_functions_match_the_repository():
    expected = survey_expectations()
    check("the survey lists the five key functions", sorted(expected) == sorted(KEY_FUNCTIONS))
    for schema, name, args in KEY_FUNCTIONS:
        migration, statement, md5 = last_definition(schema, name)
        check(f"{schema}.{name}: the survey holds the last body ({migration})",
              expected[(schema, name, args)] == (md5, migration[:14]))
        run("SET check_function_bodies = off;\n" + statement)
    report = survey()
    for item in report["key_functions"]:
        check(f"{item['signature']} is the repository's body and cites no G object",
              item["present"] and item["same_as_repo"] and item["cites"] is None)
    check("no other overload", report["key_function_overloads"] is None)
    return report


def inventory(report):
    check("the survey ran read-only", report["read_only"] is True)
    check("missing objects are named", report["missing"] == ["calculate_weather_impact", "quick_action_shortcuts"])
    relations = by(report["relations"], "name")
    check("22 relations", len(relations) == 22)
    check("row counts", {name: relations[name]["rows"] for name in
                         ("allergen_translations", "translation_cache", "api_usage_tracking", "context_rules", "families")}
          == {"allergen_translations": 16, "translation_cache": 76, "api_usage_tracking": 11, "context_rules": 10,
              "families": 0})
    check("absent relation", relations["quick_action_shortcuts"] == {
        "group": "G1", "name": "quick_action_shortcuts", "kind": "absent", "rows": None})
    check("view, not counted", relations["api_cost_monitoring"]["kind"] == "view"
          and relations["api_cost_monitoring"]["rows"] is None)
    check("unpopulated materialized view, not counted",
          relations["panic_analytics_daily"]["kind"] == "materialized view, not populated"
          and relations["panic_analytics_daily"]["rows"] is None)
    functions = by(report["functions"], "name")
    check("11 functions", len(functions) == 11)
    check("absent function", functions["calculate_weather_impact"]["signature"] is None)
    check("security definer reported", functions["cleanup_old_data"]["security_definer"] is True
          and functions["detect_allergens"]["security_definer"] is False)
    kept = by(report["kept_tables"], "name")
    check("kept tables counted", len(kept) == 9 and all(item["present"] for item in kept.values())
          and kept["recipe_corrections_log"]["rows"] == 114 and kept["recipe_conversations"]["rows"] == 10)


def dependencies(report):
    blocking = by(report["blocking_dependents"], "object")
    check("exactly the six objects outside G1-G6 block: " + json.dumps(sorted(blocking)), sorted(blocking) == [
        "constraint kept_family_links_family_id_fkey on table kept_family_links",
        "function kept_atomic_count()",
        "function kept_row_type(panic_events)",
        "policy family_plans on table weekly_meal_plans",
        "rule _RETURN on view kept_rules_view",
        "trigger kept_recipes_timestamp on table recipes",
    ])
    check("each names what it depends on",
          "table families" in blocking["constraint kept_family_links_family_id_fkey on table kept_family_links"]["depends_on"]
          and blocking["function kept_row_type(panic_events)"]["depends_on"] == ["type panic_events"]
          and blocking["trigger kept_recipes_timestamp on table recipes"]["depends_on"]
          == ["function update_recipe_price_estimates_updated_at()"])

    keys = {(item["from"], item["to"]): (item["from_group"], item["to_group"], item["on_delete"])
            for item in report["foreign_keys"]}
    check("foreign keys in and out", keys == {
        ("panic_events", "auth.users"): ("G1", None, "cascade"),
        ("active_promotions", "store_partnerships"): ("G2", "G2", "cascade"),
        ("family_members", "families"): ("G3", "G3", "cascade"),
        ("family_conflict_resolutions", "families"): ("G3", "G3", "cascade"),
        ("recipe_price_estimates", "recipes"): ("G6", None, "cascade"),
        ("kept_family_links", "families"): (None, "G3", "no action"),
    })

    triggers = by(report["triggers"], "name")
    check("six triggers", len(triggers) == 6)
    check("a shared function is reported as serving other tables",
          triggers["update_panic_events_updated_at"]["function_other_tables"] == 1
          and triggers["update_meal_planning_templates_updated_at"]["function_other_tables"] == 1
          and triggers["update_panic_events_updated_at"]["function_in_g"] is False)
    check("a G trigger function used on a kept table",
          triggers["update_recipe_price_estimates_timestamp"]["function_in_g"] is True
          and triggers["update_recipe_price_estimates_timestamp"]["function_other_tables"] == 1
          and triggers["kept_recipes_timestamp"]["table_group"] is None)

    citing = by(report["citing_functions"], "function")
    check("bodies naming a G object: " + json.dumps(sorted(citing)), sorted(citing) == [
        "cleanup_context_cache()", "cleanup_expired_solutions()", "cleanup_old_data()", "delete_user_data(uuid)",
        "detect_allergens(text[])", "get_user_panic_patterns(uuid)", "increment_solution_access(uuid)",
        "kept_plain_sql()", "refresh_panic_analytics()",
    ])
    check("a kept plain SQL body is found by its text", citing["kept_plain_sql()"] == {
        "function": "kept_plain_sql()", "in_g": False, "cites": ["meal_planning_analytics"]})
    check("G bodies are marked", citing["refresh_panic_analytics()"]["in_g"] is True
          and citing["refresh_panic_analytics()"]["cites"] == ["panic_analytics_daily"])
    check("only the cron job naming a G object", [job["jobname"] for job in report["cron_jobs"]] == ["cleanup-old-data"])
    check("only G tables in Realtime", report["realtime"] == ["supabase_realtime:panic_events"])


def unquoted_capitals():
    """PostgreSQL folds unquoted names to lower case: the text searches do too."""
    run("""
      INSERT INTO cron.job (jobname, schedule, command) VALUES ('capitals', '0 3 * * *', 'SELECT Public.CLEANUP_OLD_DATA();');
      CREATE FUNCTION public.kept_capitals() RETURNS bigint LANGUAGE sql AS $$ SELECT count(*) FROM PUBLIC.Families $$;
    """)
    report = survey()
    run("DELETE FROM cron.job WHERE jobname = 'capitals'; DROP FUNCTION public.kept_capitals();")
    check("a cron job naming a G object in capitals",
          [job["jobname"] for job in report["cron_jobs"]] == ["cleanup-old-data", "capitals"])
    check("a body naming a G object in capitals", by(report["citing_functions"], "function").get("kept_capitals()") == {
        "function": "kept_capitals()", "in_g": False, "cites": ["families"]})


def read_only():
    statement_by_statement = survey(one_query=False)
    check("statement by statement the transaction is not read-only, and says so",
          statement_by_statement["read_only"] is False)
    one_query = survey()
    check("same report either way", {**statement_by_statement, "read_only": True} == one_query)
    result = subprocess.run(command() + ["-c", "SET TRANSACTION READ ONLY; CREATE TABLE public.e8_probe ();"],
                            text=True, capture_output=True)
    check("sent as one query, the read-only transaction refuses a write",
          result.returncode != 0 and "read-only transaction" in result.stderr)
    check("nothing was written", run("SELECT to_regclass('public.e8_probe') IS NULL;") == "t")


def drift():
    run("""
      CREATE OR REPLACE FUNCTION public.export_user_data(p_user_id uuid) RETURNS jsonb LANGUAGE plpgsql AS $$
      BEGIN RETURN (SELECT jsonb_agg(e) FROM public.analytics_events e WHERE e.user_id = p_user_id); END $$;
      CREATE FUNCTION public.export_user_data(p_user_id text) RETURNS jsonb LANGUAGE sql AS $$ SELECT '{}'::jsonb $$;
    """)
    report = survey()
    item = by(report["key_functions"], "signature")["public.export_user_data(uuid)"]
    check("a changed body is reported, with the G object it cites",
          item["present"] and item["same_as_repo"] is False and item["cites"] == ["analytics_events"])
    check("an extra overload is reported", report["key_function_overloads"] == ["export_user_data(text)"])
    check("and the body is among the citing functions",
          by(report["citing_functions"], "function")["export_user_data(uuid)"]["in_g"] is False)


def main():
    run(f"CREATE DATABASE {DATABASE};", database="postgres")
    try:
        run(FIXTURE)
        run(BLOCKING)
        report = key_functions_match_the_repository()
        inventory(report)
        dependencies(report)
        unquoted_capitals()
        read_only()
        run(REMOVE_BLOCKING)
        check("without them nothing blocks", survey()["blocking_dependents"] is None)
        drift()
    finally:
        run(f"DROP DATABASE IF EXISTS {DATABASE} WITH (FORCE);", database="postgres")
    print(f"E8 survey DB checks passed: {checks}")


if __name__ == "__main__":
    main()
