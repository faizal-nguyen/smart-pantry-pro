-- V11-06 E8 survey of the orphan objects G1 to G6 (docs/implementations/V11-06-E0.md
-- section 5): read-only, safe to run on production at any time. Run the whole file at
-- once in the Supabase SQL editor: SET TRANSACTION READ ONLY then one SELECT, which reads
-- the catalogs, counts rows and returns one JSON value ("read_only" says whether the
-- transaction was read-only). It returns no row content.
--
-- What E8 needs before writing its six migrations:
-- - key_functions: the deletion and export functions are the repository's last bodies and
--   cite no G object (dropping analytics_events must not break account deletion);
-- - relations, functions, missing: what exists, with exact row counts;
-- - blocking_dependents: objects outside G1-G6 that depend on a G object (view, foreign
--   key, policy, trigger, function, default): a DROP without CASCADE fails on each;
-- - foreign_keys, triggers (function_other_tables > 0: the function serves other tables
--   and stays), citing_functions (bodies naming a G object), cron_jobs, realtime;
-- - kept_tables: row counts to compare after the migrations.
-- A null list means nothing found.
SET TRANSACTION READ ONLY;
WITH
relation_targets(grp, name) AS (VALUES
  ('G1', 'panic_events'), ('G1', 'pre_computed_solutions'), ('G1', 'panic_preferences'),
  ('G1', 'quick_action_shortcuts'), ('G1', 'quick_actions_usage'), ('G1', 'panic_analytics_daily'),
  ('G2', 'active_promotions'), ('G2', 'store_partnerships'), ('G2', 'context_cache'),
  ('G2', 'contextual_user_preferences'), ('G2', 'context_rules'),
  ('G3', 'families'), ('G3', 'family_members'), ('G3', 'family_conflict_resolutions'),
  ('G4', 'meal_planning_templates'), ('G4', 'meal_planning_analytics'),
  ('G5', 'analytics_events'),
  ('G6', 'allergen_translations'), ('G6', 'translation_cache'), ('G6', 'api_usage_tracking'),
  ('G6', 'recipe_price_estimates'), ('G6', 'api_cost_monitoring')
),
function_targets(grp, name) AS (VALUES
  ('G1', 'cleanup_expired_solutions'), ('G1', 'increment_solution_access'),
  ('G1', 'get_user_panic_patterns'), ('G1', 'refresh_panic_analytics'),
  ('G2', 'cleanup_context_cache'), ('G2', 'calculate_weather_impact'),
  ('G5', 'cleanup_old_data'), ('G5', 'delete_user_data'),
  ('G6', 'detect_allergens'), ('G6', 'estimate_api_cost'),
  ('G6', 'update_recipe_price_estimates_updated_at')
),
-- Kept on purpose (G7, G8, tables live through SQL, neighbours from the same migrations).
kept_targets(name) AS (VALUES
  ('recipe_corrections_log'), ('ingredient_substitutions'), ('recipe_policy_skipped_log'),
  ('recipe_conversations'), ('assistant_memory_state'), ('assistant_summary_claims'),
  ('recipe_discovery_batches'), ('emergency_meal_templates'), ('seasonal_products')
),
-- md5 of the last body of each in the repository (pg_proc.prosrc).
key_targets(signature, repo_md5, repo_migration) AS (VALUES
  ('public.process_pending_deletion_requests(integer)', '57906154bd67c9fa29ad8c813c38f93b', '20261122140000'),
  ('private.delete_user_rows(uuid)', 'c1c0f509c8fdf5f3ffd7b23b1abbab46', '20261127160000'),
  ('public.export_user_data(uuid)', '7aeea95b8e5fdba4a8ac3414051c24fc', '20261127160000'),
  ('public.export_assistant_memory()', '7fe82b9a7b32fc273f6ddbd713c7d671', '20261011184535'),
  ('private.export_assistant_memory()', 'f753916bb0ede48ee249d5c9304f270a', '20261011184535')
),
target_names AS (SELECT name FROM relation_targets UNION SELECT name FROM function_targets),
relations AS (
  SELECT t.grp, t.name, c.oid, c.relkind, c.reltype, c.relispopulated
  FROM relation_targets t LEFT JOIN pg_class c ON c.oid = to_regclass('public.' || t.name)
),
functions AS (
  SELECT t.grp, t.name, p.oid, p.prosecdef
  FROM function_targets t
  LEFT JOIN (pg_proc p JOIN pg_namespace s ON s.oid = p.pronamespace AND s.nspname = 'public')
    ON p.proname = t.name
),
relation_oids AS (SELECT oid FROM relations WHERE oid IS NOT NULL),
function_oids AS (SELECT oid FROM functions WHERE oid IS NOT NULL),
-- The G objects, their row types (and array types), and what the relations own
-- (indexes, sequences, toast tables).
target_objects(classid, objid) AS (
  SELECT 'pg_class'::regclass::oid, oid FROM relation_oids
  UNION SELECT 'pg_type'::regclass::oid, reltype FROM relations WHERE reltype <> 0
  UNION SELECT 'pg_type'::regclass::oid, y.typarray FROM pg_type y
    WHERE y.oid IN (SELECT reltype FROM relations WHERE reltype <> 0) AND y.typarray <> 0
  UNION SELECT 'pg_proc'::regclass::oid, oid FROM function_oids
  UNION SELECT 'pg_class'::regclass::oid, d.objid FROM pg_depend d
    WHERE d.classid = 'pg_class'::regclass::oid AND d.refclassid = 'pg_class'::regclass::oid
      AND d.refobjid IN (SELECT oid FROM relation_oids) AND d.deptype IN ('a', 'i')
),
-- Normal dependencies on them, with the relation that owns the dependent object.
dependents AS (
  SELECT DISTINCT d.classid, d.objid, d.objsubid, d.refclassid, d.refobjid,
    CASE d.classid
      WHEN 'pg_rewrite'::regclass::oid THEN (SELECT r.ev_class FROM pg_rewrite r WHERE r.oid = d.objid)
      WHEN 'pg_constraint'::regclass::oid THEN (SELECT nullif(c.conrelid, 0) FROM pg_constraint c WHERE c.oid = d.objid)
      WHEN 'pg_trigger'::regclass::oid THEN (SELECT g.tgrelid FROM pg_trigger g WHERE g.oid = d.objid)
      WHEN 'pg_policy'::regclass::oid THEN (SELECT o.polrelid FROM pg_policy o WHERE o.oid = d.objid)
      WHEN 'pg_attrdef'::regclass::oid THEN (SELECT a.adrelid FROM pg_attrdef a WHERE a.oid = d.objid)
      WHEN 'pg_class'::regclass::oid THEN coalesce((SELECT i.indrelid FROM pg_index i WHERE i.indexrelid = d.objid), d.objid)
      WHEN 'pg_type'::regclass::oid THEN (SELECT nullif(y.typrelid, 0) FROM pg_type y WHERE y.oid = d.objid)
    END AS owner
  FROM pg_depend d
  JOIN target_objects t ON t.classid = d.refclassid AND t.objid = d.refobjid
  WHERE d.deptype = 'n'
),
blocking AS (
  SELECT pg_describe_object(classid, objid, objsubid) AS object,
    json_agg(DISTINCT pg_describe_object(refclassid, refobjid, 0) ORDER BY pg_describe_object(refclassid, refobjid, 0)) AS depends_on
  FROM dependents
  WHERE (owner IS NULL OR owner NOT IN (SELECT oid FROM relation_oids))
    AND NOT (classid = 'pg_proc'::regclass::oid AND objid IN (SELECT oid FROM function_oids))
  GROUP BY 1
),
foreign_keys AS (
  SELECT c.conname::text AS name, c.conrelid::regclass::text AS from_table, c.confrelid::regclass::text AS to_table,
    CASE c.confdeltype WHEN 'a' THEN 'no action' WHEN 'r' THEN 'restrict' WHEN 'c' THEN 'cascade'
      WHEN 'n' THEN 'set null' WHEN 'd' THEN 'set default' END AS on_delete,
    (SELECT r.grp FROM relations r WHERE r.oid = c.conrelid) AS from_group,
    (SELECT r.grp FROM relations r WHERE r.oid = c.confrelid) AS to_group
  FROM pg_constraint c
  WHERE c.contype = 'f'
    AND (c.conrelid IN (SELECT oid FROM relation_oids) OR c.confrelid IN (SELECT oid FROM relation_oids))
),
triggers AS (
  SELECT g.tgrelid::regclass::text AS on_table, g.tgname::text AS name, g.tgfoid::regprocedure::text AS function,
    (SELECT r.grp FROM relations r WHERE r.oid = g.tgrelid) AS table_group,
    g.tgfoid IN (SELECT oid FROM function_oids) AS function_in_g,
    (SELECT count(DISTINCT o.tgrelid) FROM pg_trigger o
      WHERE o.tgfoid = g.tgfoid AND NOT o.tgisinternal
        AND o.tgrelid NOT IN (SELECT oid FROM relation_oids)) AS function_other_tables
  FROM pg_trigger g
  WHERE NOT g.tgisinternal
    AND (g.tgrelid IN (SELECT oid FROM relation_oids) OR g.tgfoid IN (SELECT oid FROM function_oids))
),
-- Bodies that name a G object (plpgsql and plain SQL bodies record no dependency). The text
-- searches ignore case: PostgreSQL folds unquoted names to lower case.
citing AS (
  SELECT p.oid::regprocedure::text AS function, p.oid IN (SELECT oid FROM function_oids) AS in_g,
    json_agg(DISTINCT x.name ORDER BY x.name) AS cites
  FROM pg_proc p
  JOIN pg_namespace s ON s.oid = p.pronamespace
  JOIN target_names x ON p.prosrc ~* ('\m' || x.name || '\M') AND NOT (s.nspname = 'public' AND p.proname = x.name)
  WHERE s.nspname NOT IN ('pg_catalog', 'information_schema')
    AND NOT EXISTS (SELECT 1 FROM pg_depend e
      WHERE e.classid = 'pg_proc'::regclass::oid AND e.objid = p.oid AND e.deptype = 'e')
  GROUP BY p.oid
),
cron_jobs AS (
  SELECT j.jobid, j.jobname, j.schedule, j.active, j.command FROM cron.job j
  WHERE EXISTS (SELECT 1 FROM target_names x WHERE j.command ~* ('\m' || x.name || '\M'))
),
realtime AS (
  SELECT p.pubname || ':' || p.tablename AS entry FROM pg_publication_tables p
  WHERE p.schemaname = 'public' AND p.tablename IN (SELECT name FROM relation_targets)
),
keys AS (
  SELECT k.signature, k.repo_migration, p.oid IS NOT NULL AS present, md5(p.prosrc) AS prod_md5,
    md5(p.prosrc) = k.repo_md5 AS same_as_repo,
    (SELECT json_agg(x.name ORDER BY x.name) FROM target_names x WHERE p.prosrc ~* ('\m' || x.name || '\M')) AS cites
  FROM key_targets k LEFT JOIN pg_proc p ON p.oid = to_regprocedure(k.signature)
),
key_overloads AS (
  SELECT p.oid::regprocedure::text AS signature FROM pg_proc p
  JOIN pg_namespace s ON s.oid = p.pronamespace
  WHERE s.nspname IN ('public', 'private')
    AND p.proname IN ('process_pending_deletion_requests', 'delete_user_rows', 'export_user_data', 'export_assistant_memory')
    AND p.oid NOT IN (SELECT to_regprocedure(signature) FROM key_targets WHERE to_regprocedure(signature) IS NOT NULL)
),
relation_rows AS (
  SELECT r.grp, r.name,
    CASE r.relkind WHEN 'r' THEN 'table' WHEN 'p' THEN 'table' WHEN 'v' THEN 'view'
      WHEN 'm' THEN CASE WHEN r.relispopulated THEN 'materialized view' ELSE 'materialized view, not populated' END
      ELSE coalesce(r.relkind::text, 'absent') END AS kind,
    CASE WHEN r.relkind IN ('r', 'p') OR (r.relkind = 'm' AND r.relispopulated) THEN
      (xpath('/row/n/text()', query_to_xml(format('SELECT count(*) AS n FROM %s', r.oid::regclass), false, true, '')))[1]::text::bigint
    END AS row_count
  FROM relations r
),
kept_rows AS (
  SELECT k.name, c.oid IS NOT NULL AS present,
    CASE WHEN c.relkind IN ('r', 'p') THEN
      (xpath('/row/n/text()', query_to_xml(format('SELECT count(*) AS n FROM %s', c.oid::regclass), false, true, '')))[1]::text::bigint
    END AS row_count
  FROM kept_targets k LEFT JOIN pg_class c ON c.oid = to_regclass('public.' || k.name)
)
SELECT json_build_object(
  'survey', 'V11-06 E8 G1-G6',
  'read_only', current_setting('transaction_read_only')::boolean,
  'missing', (SELECT json_agg(name ORDER BY name) FROM (
    SELECT name FROM relations WHERE oid IS NULL UNION SELECT name FROM functions WHERE oid IS NULL) m),
  'key_functions', (SELECT json_agg(json_build_object('signature', signature, 'present', present,
    'same_as_repo', same_as_repo, 'repo_migration', repo_migration, 'prod_md5', prod_md5, 'cites', cites)
    ORDER BY signature) FROM keys),
  'key_function_overloads', (SELECT json_agg(signature ORDER BY signature) FROM key_overloads),
  'relations', (SELECT json_agg(json_build_object('group', grp, 'name', name, 'kind', kind, 'rows', row_count)
    ORDER BY grp, name) FROM relation_rows),
  'functions', (SELECT json_agg(json_build_object('group', grp, 'name', name,
    'signature', oid::regprocedure::text, 'security_definer', prosecdef) ORDER BY grp, name, oid) FROM functions),
  'blocking_dependents', (SELECT json_agg(json_build_object('object', object, 'depends_on', depends_on)
    ORDER BY object) FROM blocking),
  'foreign_keys', (SELECT json_agg(json_build_object('name', name, 'from', from_table, 'from_group', from_group,
    'to', to_table, 'to_group', to_group, 'on_delete', on_delete) ORDER BY from_table, name) FROM foreign_keys),
  'triggers', (SELECT json_agg(json_build_object('table', on_table, 'table_group', table_group, 'name', name,
    'function', function, 'function_in_g', function_in_g, 'function_other_tables', function_other_tables)
    ORDER BY on_table, name) FROM triggers),
  'citing_functions', (SELECT json_agg(json_build_object('function', function, 'in_g', in_g, 'cites', cites)
    ORDER BY function) FROM citing),
  'cron_jobs', (SELECT json_agg(json_build_object('jobid', jobid, 'jobname', jobname, 'schedule', schedule,
    'active', active, 'command', command) ORDER BY jobid) FROM cron_jobs),
  'realtime', (SELECT json_agg(entry ORDER BY entry) FROM realtime),
  'kept_tables', (SELECT json_agg(json_build_object('name', name, 'present', present, 'rows', row_count)
    ORDER BY name) FROM kept_rows)
) AS e8_survey;
