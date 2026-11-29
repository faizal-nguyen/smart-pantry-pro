-- V11-06 E8 backup of G1-G6 before their removal: read-only, safe to run on production at
-- any time. Run the whole file at once in the Supabase SQL editor, then save the JSON value
-- outside the repository and outside /tmp (macOS empties it): on the free plan Supabase
-- keeps no backup, this file is the only copy.
--
-- It holds, for the 22 relations of supabase/checks/e8-orphan-tables-survey.sql:
-- - data: the rows of the 20 tables, as jsonb, ordered by their text; "md5" is md5 of
--   that array's text: recomputed after a restore, an equal md5 means equal rows;
-- - the structure to rebuild them without the original migrations: columns (collation,
--   comment), constraints, indexes, triggers and their state, row level security, policies,
--   grants, owned sequences and their grants, storage options, replica identity, Realtime
--   publications, comments (also of constraints, indexes, triggers, policies), view
--   definitions; and the 9 G functions (definition, grants, comment);
-- - uncovered: what exists on a relation and the restore does not rebuild (statistics targets,
--   storage, compression and grants of a column, extended statistics, rules, inheritance,
--   security labels, unlogged table, tablespace, options of the toast table). Null everywhere:
--   the restore is complete.
-- scripts/e8-backup-trial.py restores it into a disposable local database and checks it.
-- search_path is empty and TimeZone UTC for this transaction only: every definition is
-- schema-qualified and every timestamp rendered the same way.
SET TRANSACTION READ ONLY;
SET LOCAL search_path = '';
SET LOCAL TimeZone = 'UTC';
WITH
targets(grp, name) AS (VALUES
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
-- Named one by one: a table missing since the survey stops the backup.
data(name, rows) AS (
  SELECT 'panic_events', (SELECT jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text) FROM public.panic_events t)
  UNION ALL SELECT 'pre_computed_solutions', (SELECT jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text) FROM public.pre_computed_solutions t)
  UNION ALL SELECT 'panic_preferences', (SELECT jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text) FROM public.panic_preferences t)
  UNION ALL SELECT 'quick_action_shortcuts', (SELECT jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text) FROM public.quick_action_shortcuts t)
  UNION ALL SELECT 'quick_actions_usage', (SELECT jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text) FROM public.quick_actions_usage t)
  UNION ALL SELECT 'active_promotions', (SELECT jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text) FROM public.active_promotions t)
  UNION ALL SELECT 'store_partnerships', (SELECT jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text) FROM public.store_partnerships t)
  UNION ALL SELECT 'context_cache', (SELECT jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text) FROM public.context_cache t)
  UNION ALL SELECT 'contextual_user_preferences', (SELECT jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text) FROM public.contextual_user_preferences t)
  UNION ALL SELECT 'context_rules', (SELECT jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text) FROM public.context_rules t)
  UNION ALL SELECT 'families', (SELECT jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text) FROM public.families t)
  UNION ALL SELECT 'family_members', (SELECT jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text) FROM public.family_members t)
  UNION ALL SELECT 'family_conflict_resolutions', (SELECT jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text) FROM public.family_conflict_resolutions t)
  UNION ALL SELECT 'meal_planning_templates', (SELECT jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text) FROM public.meal_planning_templates t)
  UNION ALL SELECT 'meal_planning_analytics', (SELECT jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text) FROM public.meal_planning_analytics t)
  UNION ALL SELECT 'analytics_events', (SELECT jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text) FROM public.analytics_events t)
  UNION ALL SELECT 'allergen_translations', (SELECT jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text) FROM public.allergen_translations t)
  UNION ALL SELECT 'translation_cache', (SELECT jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text) FROM public.translation_cache t)
  UNION ALL SELECT 'api_usage_tracking', (SELECT jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text) FROM public.api_usage_tracking t)
  UNION ALL SELECT 'recipe_price_estimates', (SELECT jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text) FROM public.recipe_price_estimates t)
),
relations AS (
  SELECT t.grp, t.name, c.oid, c.relkind, c.relispopulated, c.relrowsecurity, c.relforcerowsecurity,
    c.relowner, c.relacl, c.reloptions, c.relreplident, c.relpersistence, c.reltablespace, c.reltoastrelid, d.rows
  FROM targets t
  JOIN pg_class c ON c.oid = to_regclass('public.' || t.name)
  LEFT JOIN data d ON d.name = t.name
),
relation_entries AS (
  SELECT r.grp, r.name, json_build_object(
    'group', r.grp,
    'name', r.name,
    'kind', CASE r.relkind WHEN 'r' THEN 'table' WHEN 'v' THEN 'view' WHEN 'm' THEN 'materialized view'
      ELSE r.relkind::text END,
    'rows', CASE WHEN r.relkind = 'r' THEN jsonb_array_length(coalesce(r.rows, '[]')) END,
    'md5', CASE WHEN r.relkind = 'r' THEN md5(coalesce(r.rows, '[]')::text) END,
    'owner', r.relowner::regrole::text,
    'acl', to_json(r.relacl::text[]),
    'row_level_security', r.relrowsecurity,
    'force_row_level_security', r.relforcerowsecurity,
    'comment', obj_description(r.oid, 'pg_class'),
    'populated', CASE WHEN r.relkind = 'm' THEN r.relispopulated END,
    'definition', CASE WHEN r.relkind IN ('v', 'm') THEN pg_get_viewdef(r.oid, true) END,
    'options', to_json(r.reloptions),
    'replica_identity', CASE WHEN r.relkind = 'r' AND r.relreplident <> 'd' THEN r.relreplident::text END,
    'replica_index', (SELECT ic.relname::text FROM pg_index i JOIN pg_class ic ON ic.oid = i.indexrelid
      WHERE i.indrelid = r.oid AND i.indisreplident),
    'columns', (SELECT json_agg(json_build_object(
        'name', a.attname, 'type', format_type(a.atttypid, a.atttypmod), 'not_null', a.attnotnull,
        'default', pg_get_expr(ad.adbin, ad.adrelid),
        'identity', nullif(a.attidentity::text, ''), 'generated', nullif(a.attgenerated::text, ''),
        'collation', CASE WHEN a.attcollation <> ty.typcollation THEN a.attcollation::regcollation::text END,
        'comment', col_description(r.oid, a.attnum)) ORDER BY a.attnum)
      FROM pg_attribute a JOIN pg_type ty ON ty.oid = a.atttypid
      LEFT JOIN pg_attrdef ad ON ad.adrelid = a.attrelid AND ad.adnum = a.attnum
      WHERE a.attrelid = r.oid AND a.attnum > 0 AND NOT a.attisdropped),
    'sequences', (SELECT json_agg(json_build_object(
        'name', s.oid::regclass::text, 'column', a.attname, 'identity', d.deptype = 'i',
        'data_type', q.data_type::text, 'start', q.start_value, 'increment', q.increment_by,
        'min', q.min_value, 'max', q.max_value, 'cache', q.cache_size, 'cycle', q.cycle,
        'last_value', q.last_value, 'owner', s.relowner::regrole::text, 'acl', to_json(s.relacl::text[]))
        ORDER BY s.relname)
      FROM pg_depend d
      JOIN pg_class s ON s.oid = d.objid AND s.relkind = 'S'
      JOIN pg_namespace sn ON sn.oid = s.relnamespace
      JOIN pg_sequences q ON q.schemaname = sn.nspname AND q.sequencename = s.relname
      LEFT JOIN pg_attribute a ON a.attrelid = d.refobjid AND a.attnum = d.refobjsubid
      WHERE d.classid = 'pg_class'::regclass AND d.refclassid = 'pg_class'::regclass
        AND d.refobjid = r.oid AND d.deptype IN ('a', 'i')),
    'constraints', (SELECT json_agg(json_build_object(
        'name', c.conname, 'type', c.contype::text, 'definition', pg_get_constraintdef(c.oid)) ORDER BY c.contype, c.conname)
      FROM pg_constraint c WHERE c.conrelid = r.oid AND c.contype IN ('p', 'u', 'c', 'f', 'x')),
    'indexes', (SELECT json_agg(pg_get_indexdef(i.indexrelid) ORDER BY pg_get_indexdef(i.indexrelid))
      FROM pg_index i WHERE i.indrelid = r.oid AND NOT EXISTS (SELECT 1 FROM pg_constraint c
        WHERE c.conrelid = r.oid AND c.conindid = i.indexrelid AND c.contype IN ('p', 'u', 'x'))),
    'triggers', (SELECT json_agg(pg_get_triggerdef(g.oid) ORDER BY g.tgname)
      FROM pg_trigger g WHERE g.tgrelid = r.oid AND NOT g.tgisinternal),
    'trigger_states', (SELECT json_agg(json_build_object('name', g.tgname, 'enabled', g.tgenabled::text) ORDER BY g.tgname)
      FROM pg_trigger g WHERE g.tgrelid = r.oid AND NOT g.tgisinternal AND g.tgenabled <> 'O'),
    'publications', (SELECT json_agg(p.pubname::text ORDER BY p.pubname)
      FROM pg_publication_rel pr JOIN pg_publication p ON p.oid = pr.prpubid WHERE pr.prrelid = r.oid),
    'object_comments', (SELECT json_agg(json_build_object('kind', x.kind, 'name', x.name, 'comment', x.comment)
        ORDER BY x.kind, x.name)
      FROM (SELECT 'constraint' AS kind, c.conname::text AS name, obj_description(c.oid, 'pg_constraint') AS comment
            FROM pg_constraint c WHERE c.conrelid = r.oid
            UNION ALL SELECT 'index', ic.relname::text, obj_description(i.indexrelid, 'pg_class')
            FROM pg_index i JOIN pg_class ic ON ic.oid = i.indexrelid WHERE i.indrelid = r.oid
            UNION ALL SELECT 'trigger', g.tgname::text, obj_description(g.oid, 'pg_trigger')
            FROM pg_trigger g WHERE g.tgrelid = r.oid AND NOT g.tgisinternal
            UNION ALL SELECT 'policy', pl.polname::text, obj_description(pl.oid, 'pg_policy')
            FROM pg_policy pl WHERE pl.polrelid = r.oid) x
      WHERE x.comment IS NOT NULL),
    'policies', (SELECT json_agg(json_build_object(
        'name', p.policyname, 'permissive', p.permissive, 'command', p.cmd, 'roles', p.roles,
        'using', p.qual, 'with_check', p.with_check) ORDER BY p.policyname)
      FROM pg_policies p WHERE p.schemaname = 'public' AND p.tablename = r.name),
    'uncovered', (SELECT json_agg(u.entry ORDER BY u.entry) FROM (
        SELECT 'column ' || a.attname || ': ' || x.what AS entry
        FROM pg_attribute a JOIN pg_type ty ON ty.oid = a.atttypid
        CROSS JOIN LATERAL (VALUES
          (coalesce(a.attstattarget, -1) <> -1, 'statistics target'),
          (a.attstorage <> ty.typstorage, 'storage'),
          (a.attcompression::text <> '', 'compression'),
          (a.attacl IS NOT NULL, 'column grants')) x(found, what)
        WHERE a.attrelid = r.oid AND a.attnum > 0 AND NOT a.attisdropped AND x.found
        UNION ALL SELECT 'extended statistics ' || s.stxname FROM pg_statistic_ext s WHERE s.stxrelid = r.oid
        UNION ALL SELECT 'rule ' || w.rulename FROM pg_rewrite w WHERE w.ev_class = r.oid AND w.rulename <> '_RETURN'
        UNION ALL SELECT 'inheritance' FROM pg_inherits h WHERE r.oid IN (h.inhrelid, h.inhparent)
        UNION ALL SELECT 'security label ' || l.provider FROM pg_seclabel l
          WHERE l.classoid = 'pg_class'::regclass AND l.objoid = r.oid
        UNION ALL SELECT 'unlogged' WHERE r.relpersistence = 'u'
        UNION ALL SELECT 'tablespace' WHERE r.reltablespace <> 0
        UNION ALL SELECT 'toast options' FROM pg_class tc WHERE tc.oid = r.reltoastrelid AND tc.reloptions IS NOT NULL) u),
    'data', r.rows
  ) AS entry
  FROM relations r
),
function_entries AS (
  SELECT t.grp, p.oid::regprocedure::text AS signature, json_build_object(
    'group', t.grp, 'name', t.name, 'signature', p.oid::regprocedure::text,
    'owner', p.proowner::regrole::text, 'acl', to_json(p.proacl::text[]),
    'comment', obj_description(p.oid, 'pg_proc'),
    'definition', pg_get_functiondef(p.oid)) AS entry
  FROM function_targets t
  JOIN pg_proc p ON p.proname = t.name
  JOIN pg_namespace s ON s.oid = p.pronamespace AND s.nspname = 'public'
)
SELECT json_build_object(
  'backup', 'V11-06 E8 G1-G6',
  'format', 2,
  'read_only', current_setting('transaction_read_only')::boolean,
  'search_path', current_setting('search_path'),
  'timezone', current_setting('TimeZone'),
  'taken_at', now(),
  'server_version', current_setting('server_version'),
  'total_rows', (SELECT sum(jsonb_array_length(coalesce(rows, '[]'))) FROM data),
  'relations', (SELECT json_agg(entry ORDER BY grp, name) FROM relation_entries),
  'functions', (SELECT json_agg(entry ORDER BY grp, signature) FROM function_entries)
) AS e8_backup;
