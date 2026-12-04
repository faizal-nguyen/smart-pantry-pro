-- V11-03 E0, reference 2/2 (docs/implementations/V11-03-E0.md): the recipe tables that may be
-- absent from a database. Read-only, safe to run on production at any time; run the whole file at
-- once in the Supabase SQL editor. One JSON value, counts only: never a name, a text or an id.
--
-- Each table is read only when to_regclass finds it: its query is a string, parsed by query_to_xml
-- when that branch runs, so an absent table is reported "present": false without an error.
-- Columns: rows, accounts, max_per_account, and extra / extra2, whose meaning depends on the table:
-- recipe_collections   extra = public collections
-- collection_recipes   extra = rows whose recipe is missing or not owned by the collection's owner
-- user_collections     extra = names used in user_recipes.collections without a user_collections row;
--                      extra2 = user_collections rows that no saved recipe uses
-- catalog_ratings      extra = non-empty review texts
-- recipe_reviews       extra = non-empty comments
-- pantry_product_settings  extra = packagings entered (V11-05 E9)
-- If this file ever fails, run the inner query of each table reported present by
-- v11-03-e0-reference.sql (k_schema.table_*) on its own.
SET TRANSACTION READ ONLY;
WITH t(name, q) AS (VALUES
 ('recipe_collections', $q$SELECT count(*) AS n, count(DISTINCT user_id) AS accounts,
   coalesce((SELECT max(c) FROM (SELECT count(*) AS c FROM public.recipe_collections GROUP BY user_id) g), 0) AS max_per_account,
   count(*) FILTER (WHERE coalesce((to_jsonb(rc)->>'is_public')::boolean, false)) AS extra
   FROM public.recipe_collections rc$q$),
 ('collection_recipes', $q$SELECT count(*) AS n, count(DISTINCT rc.user_id) AS accounts,
   coalesce((SELECT max(c) FROM (SELECT count(*) AS c FROM public.collection_recipes x
     JOIN public.recipe_collections y ON y.id = x.collection_id GROUP BY y.user_id) g), 0) AS max_per_account,
   count(*) FILTER (WHERE NOT EXISTS (SELECT 1 FROM public.recipes r WHERE r.id = cr.recipe_id AND r.user_id = rc.user_id)) AS extra
   FROM public.collection_recipes cr LEFT JOIN public.recipe_collections rc ON rc.id = cr.collection_id$q$),
 ('user_collections', $q$SELECT count(*) AS n, count(DISTINCT user_id) AS accounts,
   coalesce((SELECT max(c) FROM (SELECT count(*) AS c FROM public.user_collections GROUP BY user_id) g), 0) AS max_per_account,
   (SELECT count(*) FROM (SELECT DISTINCT ur.user_id, m.name FROM public.user_recipes ur CROSS JOIN LATERAL jsonb_array_elements_text(
      CASE WHEN jsonb_typeof(to_jsonb(ur)->'collections') = 'array' THEN to_jsonb(ur)->'collections' ELSE '[]'::jsonb END) m(name)) s
    WHERE NOT EXISTS (SELECT 1 FROM public.user_collections uc WHERE uc.user_id = s.user_id AND uc.name = s.name)) AS extra,
   count(*) FILTER (WHERE NOT EXISTS (SELECT 1 FROM public.user_recipes ur WHERE ur.user_id = u.user_id
      AND to_jsonb(ur)->'collections' ? u.name)) AS extra2
   FROM public.user_collections u$q$),
 ('catalog_ratings', $q$SELECT count(*) AS n, count(DISTINCT user_id) AS accounts,
   coalesce((SELECT max(c) FROM (SELECT count(*) AS c FROM public.catalog_ratings GROUP BY user_id) g), 0) AS max_per_account,
   count(*) FILTER (WHERE nullif(btrim(to_jsonb(cr)->>'review_text'), '') IS NOT NULL) AS extra
   FROM public.catalog_ratings cr$q$),
 ('recipe_reviews', $q$SELECT count(*) AS n, count(DISTINCT user_id) AS accounts,
   coalesce((SELECT max(c) FROM (SELECT count(*) AS c FROM public.recipe_reviews GROUP BY user_id) g), 0) AS max_per_account,
   count(*) FILTER (WHERE nullif(btrim(to_jsonb(rr)->>'comment'), '') IS NOT NULL) AS extra
   FROM public.recipe_reviews rr$q$),
 ('pantry_product_settings', $q$SELECT count(*) AS n, count(DISTINCT user_id) AS accounts,
   coalesce((SELECT max(c) FROM (SELECT count(*) AS c FROM public.pantry_product_settings GROUP BY user_id) g), 0) AS max_per_account,
   count(*) FILTER (WHERE to_jsonb(s)->>'equivalence_count_unit' IS NOT NULL) AS extra
   FROM public.pantry_product_settings s$q$)),
x AS MATERIALIZED (
  SELECT name, to_regclass('public.' || name) IS NOT NULL AS present,
         CASE WHEN to_regclass('public.' || name) IS NOT NULL THEN query_to_xml(q, false, false, '') END AS doc
  FROM t)
SELECT json_build_object(
  'query', 'v11-03-e0-optional',
  'read_only', current_setting('transaction_read_only') = 'on',
  'tables', (SELECT json_object_agg(name, json_build_object(
    'present', present,
    'rows', (xpath('/table/row/n/text()', doc))[1]::text::bigint,
    'accounts', (xpath('/table/row/accounts/text()', doc))[1]::text::bigint,
    'max_per_account', (xpath('/table/row/max_per_account/text()', doc))[1]::text::bigint,
    'extra', (xpath('/table/row/extra/text()', doc))[1]::text::bigint,
    'extra2', (xpath('/table/row/extra2/text()', doc))[1]::text::bigint) ORDER BY name) FROM x)
) AS v11_03_e0_optional;
