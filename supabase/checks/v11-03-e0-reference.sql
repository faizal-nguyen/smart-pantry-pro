-- V11-03 E0, reference 1/2 (docs/implementations/V11-03-E0.md): read-only, safe to run on
-- production at any time. Run the whole file at once in the Supabase SQL editor: SET TRANSACTION
-- READ ONLY then one SELECT returning one JSON value. It returns only counts, booleans and keys
-- written here: never a title, a name, a note, an e-mail or an identifier.
--
-- What V11-03 E1 to E4 need before choosing (PRP V11-03 §11 E0):
-- a_comptes, b_perimetre: recipes per origin and per account, cards with and without the catalog
--   duplicates, engine caps reached, PostgREST max rows;
-- c_facettes_recipes: stored facets (coverage, staleness, assistant recipes);
-- d_durees, e_difficulte: where the catalog's 0 and 3 come from (all defaults at once);
-- f_repas_cuisine, g_recherche, h_ingredients: what filters and search can rely on;
-- i_collections_notes_favoris: D5 candidates (rating >= 4 not in favorites), favorites by source;
-- j_historique_stock: lifecycle history against the 20 000-row cap, journal, lot quality;
-- k_schema: columns, tables and read policies as they are in this database.
-- Optional columns are read through to_jsonb(row)->>'column': an absent column reads NULL, and a
-- number or a boolean is cast only when the JSON value has that type, so a column of another type
-- added outside the migrations reads NULL instead of failing the query. Tables that may be absent
-- are in v11-03-e0-optional.sql.
SET TRANSACTION READ ONLY;
WITH
acc AS (SELECT id FROM auth.users),
rec AS (
  SELECT r.id, (x.j->>'user_id')::uuid AS user_id, x.j,
    coalesce(CASE WHEN jsonb_typeof(x.j->'is_public') = 'boolean' THEN (x.j->>'is_public')::boolean END, false) AS is_public,
    CASE WHEN jsonb_typeof(x.j->'recipe_facets') = 'object' THEN x.j->'recipe_facets' END AS facets,
    CASE WHEN jsonb_typeof(x.j->'prep_time') = 'number' THEN (x.j->>'prep_time')::numeric END AS prep,
    CASE WHEN jsonb_typeof(x.j->'cook_time') = 'number' THEN (x.j->>'cook_time')::numeric END AS cook,
    CASE WHEN jsonb_typeof(x.j->'rest_time') = 'number' THEN (x.j->>'rest_time')::numeric END AS rest,
    CASE WHEN jsonb_typeof(x.j->'difficulty') = 'number' THEN (x.j->>'difficulty')::numeric::int END AS difficulty,
    translate(lower(nullif(btrim(x.j->>'meal_type'), '')), 'éèêëàâäîïôöùûüç_', 'eeeeaaaiioouuuc-') AS meal,
    lower(nullif(btrim(x.j->>'cuisine_category'), '')) AS cuisine,
    CASE WHEN jsonb_typeof(x.j->'tags') = 'array' THEN jsonb_array_length(x.j->'tags') ELSE 0 END AS n_tags,
    (x.j->>'created_at')::timestamptz AS created_at, (x.j->>'updated_at')::timestamptz AS updated_at
  FROM public.recipes r CROSS JOIN LATERAL (SELECT to_jsonb(r) AS j) x),
ing AS (
  SELECT ri.recipe_id, count(*) AS n, count(to_jsonb(ri)->>'inventory_product_id') AS linked
  FROM public.recipe_ingredients ri GROUP BY ri.recipe_id),
rec2 AS (
  SELECT rec.*, coalesce(ing.n, 0) AS n_ing, coalesce(ing.linked, 0) AS n_linked,
    rec.prep + rec.cook + coalesce(rec.rest, 0) AS total,
    CASE WHEN rec.prep IS NULL OR rec.cook IS NULL THEN 'unknown'
         WHEN rec.prep + rec.cook + coalesce(rec.rest, 0) = 0 THEN 'zero' ELSE 'known' END AS dur
  FROM rec LEFT JOIN ing ON ing.recipe_id = rec.id),
cat AS (
  SELECT c.id, x.j,
    coalesce(CASE WHEN jsonb_typeof(x.j->'verified_status') = 'boolean' THEN (x.j->>'verified_status')::boolean END, false) AS visible,
    CASE WHEN jsonb_typeof(x.j->'prep_time') = 'number' THEN (x.j->>'prep_time')::numeric END AS prep,
    CASE WHEN jsonb_typeof(x.j->'cook_time') = 'number' THEN (x.j->>'cook_time')::numeric END AS cook,
    CASE WHEN jsonb_typeof(x.j->'rest_time') = 'number' THEN (x.j->>'rest_time')::numeric END AS rest,
    CASE WHEN jsonb_typeof(x.j->'difficulty') = 'number' THEN (x.j->>'difficulty')::numeric::int END AS difficulty,
    CASE WHEN jsonb_typeof(x.j->'servings') = 'number' THEN (x.j->>'servings')::numeric::int END AS servings,
    x.j->'ingredients_json' AS ingr,
    coalesce(x.j->>'search_vector', '') <> '' AS has_sv,
    nullif(btrim(x.j->>'description'), '') IS NOT NULL AS has_description,
    nullif(btrim(x.j->>'meal_type'), '') IS NOT NULL AS has_meal,
    nullif(btrim(x.j->>'cuisine_category'), '') IS NOT NULL AS has_cuisine,
    nullif(btrim(x.j->>'meal_style'), '') IS NOT NULL AS has_style,
    CASE WHEN jsonb_typeof(x.j->'tags') = 'array' THEN x.j->'tags' ELSE '[]'::jsonb END AS tags,
    CASE WHEN x.j->>'source' IS NULL THEN 'none'
         WHEN lower(x.j->>'source') IN ('partnership', 'scraping', 'proprietary', 'community') THEN lower(x.j->>'source')
         ELSE 'other' END AS src
  FROM public.recipes_catalog c CROSS JOIN LATERAL (SELECT to_jsonb(c) AS j) x),
cat2 AS (
  SELECT cat.*,
    CASE WHEN prep IS NULL OR cook IS NULL THEN 'unknown' WHEN prep + cook + coalesce(rest, 0) = 0 THEN 'zero' ELSE 'known' END AS dur,
    prep + cook + coalesce(rest, 0) AS total,
    (coalesce(prep, 0) = 0 AND coalesce(cook, 0) = 0 AND coalesce(rest, 0) = 0
      AND difficulty IS NOT DISTINCT FROM 3 AND servings IS NOT DISTINCT FROM 4) AS default_signature,
    CASE WHEN jsonb_typeof(ingr) = 'array' THEN jsonb_array_length(ingr) END AS n_ing
  FROM cat),
lib AS (
  SELECT ur.id, (x.j->>'user_id')::uuid AS user_id, x.j,
    (x.j->>'recipe_id')::uuid AS catalog_id,
    coalesce(CASE WHEN jsonb_typeof(x.j->'is_from_catalog') = 'boolean' THEN (x.j->>'is_from_catalog')::boolean END, true) AND x.j->>'recipe_id' IS NOT NULL AS from_catalog,
    CASE WHEN jsonb_typeof(x.j->'personal_rating') = 'number' THEN (x.j->>'personal_rating')::numeric::int END AS rating,
    nullif(btrim(x.j->>'personal_notes'), '') IS NOT NULL AS has_notes,
    CASE WHEN jsonb_typeof(x.j->'collections') = 'array' THEN x.j->'collections' ELSE '[]'::jsonb END AS cols,
    CASE WHEN jsonb_typeof(x.j->'personal_tags') = 'array' THEN jsonb_array_length(x.j->'personal_tags') ELSE 0 END AS n_ptags,
    CASE WHEN coalesce(jsonb_typeof(y.o), 'null') <> 'null' THEN 'override'
         WHEN coalesce(jsonb_typeof(y.cu), 'null') <> 'null' THEN 'custom' ELSE 'catalog' END AS ing_source,
    CASE WHEN coalesce(jsonb_typeof(y.o), 'null') <> 'null' THEN CASE WHEN jsonb_typeof(y.o) = 'array' THEN jsonb_array_length(y.o) ELSE 0 END
         WHEN coalesce(jsonb_typeof(y.cu), 'null') <> 'null' THEN CASE WHEN jsonb_typeof(y.cu) = 'array' THEN jsonb_array_length(y.cu) ELSE 0 END
    END AS n_own_ing,
    coalesce(CASE WHEN jsonb_typeof(x.j->'times_cooked') = 'number' THEN (x.j->>'times_cooked')::numeric::int END, 0) AS times_cooked
  FROM public.user_recipes ur
  CROSS JOIN LATERAL (SELECT to_jsonb(ur) AS j) x
  CROSS JOIN LATERAL (SELECT x.j->'custom_modifications'->'ingredients_override' AS o, x.j->'custom_ingredients_json' AS cu) y),
lib2 AS (
  SELECT lib.*, coalesce(cat2.visible, false) AS cat_visible, cat2.dur AS cat_dur,
    coalesce(cat2.has_description, false) AS cat_has_description,
    CASE WHEN lib.ing_source = 'catalog' THEN CASE WHEN coalesce(cat2.visible, false) THEN coalesce(cat2.n_ing, 0) ELSE 0 END
         ELSE lib.n_own_ing END AS n_eff_ing
  FROM lib LEFT JOIN cat2 ON lib.from_catalog AND cat2.id = lib.catalog_id),
fav AS (
  SELECT f.user_id, f.recipe_id, f.recipe_source,
    (f.recipe_source IN ('recipes', 'auto') AND EXISTS (SELECT 1 FROM rec WHERE rec.id = f.recipe_id
        AND (rec.user_id = f.user_id OR rec.is_public)))
    OR (f.recipe_source IN ('user_recipes', 'auto') AND EXISTS (SELECT 1 FROM lib WHERE lib.id = f.recipe_id AND lib.user_id = f.user_id))
    OR (f.recipe_source IN ('recipes_catalog', 'auto') AND EXISTS (SELECT 1 FROM cat WHERE cat.id = f.recipe_id AND cat.visible)) AS resolvable
  FROM public.routine_recipe_favorites f),
lc AS (
  SELECT user_id, metadata->>'action' AS action, created_at
  FROM public.recipe_interactions WHERE metadata @> '{"library_lifecycle":true}'::jsonb),
cv AS (SELECT count(*) AS n FROM cat WHERE visible),
pa AS (
  SELECT a.id,
    (SELECT count(*) FROM rec WHERE rec.user_id = a.id) AS own,
    (SELECT count(*) FROM rec WHERE rec.is_public AND rec.user_id IS DISTINCT FROM a.id) AS public_others,
    (SELECT count(*) FROM lib WHERE lib.user_id = a.id) AS library,
    (SELECT count(*) FROM lib2 WHERE lib2.user_id = a.id AND lib2.from_catalog) AS saved,
    (SELECT count(DISTINCT lib2.catalog_id) FROM lib2 WHERE lib2.user_id = a.id AND lib2.from_catalog AND lib2.cat_visible) AS saved_visible,
    (SELECT count(*) FROM lib2 WHERE lib2.user_id = a.id AND lib2.from_catalog AND NOT lib2.cat_visible) AS saved_not_visible,
    (SELECT count(*) - count(DISTINCT lib2.catalog_id) FROM lib2 WHERE lib2.user_id = a.id AND lib2.from_catalog) AS saved_twice,
    (SELECT count(*) FROM lib WHERE lib.user_id = a.id AND lib.rating >= 4
       AND NOT EXISTS (SELECT 1 FROM fav WHERE fav.user_id = a.id AND fav.recipe_id = lib.id)) AS d5,
    (SELECT count(*) FROM fav WHERE fav.user_id = a.id) AS favs,
    (SELECT count(DISTINCT m.name) FROM lib, jsonb_array_elements_text(lib.cols) AS m(name) WHERE lib.user_id = a.id) AS collection_names,
    (SELECT count(DISTINCT to_jsonb(ri)->>'inventory_product_id') FROM public.recipe_ingredients ri JOIN rec ON rec.id = ri.recipe_id
       WHERE rec.user_id = a.id OR rec.is_public) AS linked_products,
    (SELECT count(*) FROM lc WHERE lc.user_id = a.id) AS lc_rows,
    (SELECT count(*) FROM lc WHERE lc.user_id = a.id AND lc.created_at > now() - interval '30 days') AS lc_30d,
    (SELECT count(*) FROM public.recipe_interactions i WHERE i.user_id = a.id) AS interactions,
    (SELECT count(*) FROM public.cooking_journal_entries e WHERE e.user_id = a.id AND to_jsonb(e)->>'voided_at' IS NULL) AS journal,
    (SELECT count(*) FROM public.inventory v WHERE v.user_id = a.id) AS lots
  FROM acc a)
SELECT json_build_object(
 'query', 'v11-03-e0-reference',
 'read_only', current_setting('transaction_read_only') = 'on',
 'a_comptes', json_build_object(
   'accounts', (SELECT count(*) FROM acc),
   'with_own_recipes', (SELECT count(*) FROM pa WHERE own > 0),
   'with_user_recipes', (SELECT count(*) FROM pa WHERE library > 0),
   'with_lots', (SELECT count(*) FROM pa WHERE lots > 0),
   'owning_public_recipes', (SELECT count(DISTINCT user_id) FROM rec WHERE is_public),
   'recipes_owner_not_an_account', (SELECT count(*) FROM rec WHERE NOT EXISTS (SELECT 1 FROM acc WHERE acc.id = rec.user_id))),
 'b_perimetre', json_build_object(
   'recipes_rows', (SELECT count(*) FROM rec),
   'recipes_public', (SELECT count(*) FROM rec WHERE is_public),
   'own_max', (SELECT max(own) FROM pa),
   'public_of_others_max', (SELECT max(public_others) FROM pa),
   'user_recipes_rows', (SELECT count(*) FROM lib),
   'user_recipes_max', (SELECT max(library) FROM pa),
   'user_recipes_custom_max', (SELECT max(library - saved) FROM pa),
   'catalog_rows', (SELECT count(*) FROM cat),
   'catalog_visible', (SELECT n FROM cv),
   'saved_catalog_max', (SELECT max(saved) FROM pa),
   'saved_catalog_visible_max', (SELECT max(saved_visible) FROM pa),
   'saved_catalog_not_visible_max', (SELECT max(saved_not_visible) FROM pa),
   'saved_catalog_twice_max', (SELECT max(saved_twice) FROM pa),
   'cards_today_max', (SELECT max(own + public_others + library + cv.n) FROM pa CROSS JOIN cv),
   'cards_dedup_max', (SELECT max(own + public_others + library + cv.n - saved_visible) FROM pa CROSS JOIN cv),
   'cards_personal_max', (SELECT max(own + library) FROM pa),
   'engine_own_over_1000', (SELECT count(*) FROM pa WHERE own > 1000),
   'engine_user_recipes_over_1000', (SELECT count(*) FROM pa WHERE library > 1000),
   'engine_catalog_over_200', (SELECT n > 200 FROM cv),
   'client_recipes_read_max', (SELECT max(own + public_others) FROM pa),
   'postgrest_db_max_rows', (SELECT substring(c FROM '=(.*)$') FROM pg_roles r CROSS JOIN LATERAL unnest(r.rolconfig) c
                             WHERE r.rolname = 'authenticator' AND c LIKE 'pgrst.db_max_rows=%' LIMIT 1)),
 'c_facettes_recipes', (SELECT json_build_object(
   'facets_object', count(*) FILTER (WHERE facets IS NOT NULL AND facets <> '{}'::jsonb),
   'with_ingredients', count(*) FILTER (WHERE n_ing > 0),
   'families_nonempty', count(*) FILTER (WHERE jsonb_typeof(facets->'protein_families') = 'array' AND jsonb_array_length(facets->'protein_families') > 0),
   'with_ingredients_no_families_key', count(*) FILTER (WHERE n_ing > 0 AND NOT coalesce(facets ? 'protein_families', false)),
   'generated_pr3', count(*) FILTER (WHERE facets->>'generated_by' LIKE 'prp-239-pr3%'),
   'generated_prd_assistant', count(*) FILTER (WHERE facets->>'generated_by' = 'prp-239-prd'),
   'generated_other', count(*) FILTER (WHERE facets->>'generated_by' NOT LIKE 'prp-239-pr3%' AND facets->>'generated_by' <> 'prp-239-prd'),
   'no_generator', count(*) FILTER (WHERE facets->>'generated_by' IS NULL),
   'updated_after_generation', count(*) FILTER (WHERE facets->>'generated_at' ~ '^\d{4}-\d{2}-\d{2}T'
        AND updated_at > (facets->>'generated_at')::timestamptz + interval '1 minute'),
   'created_after_last_pr3', count(*) FILTER (WHERE created_at > (SELECT max((r2.facets->>'generated_at')::timestamptz) FROM rec r2
        WHERE r2.facets->>'generated_by' LIKE 'prp-239-pr3%' AND r2.facets->>'generated_at' ~ '^\d{4}-\d{2}-\d{2}T')),
   'source_assistant_chef', count(*) FILTER (WHERE j->>'source_type' = 'assistant_chef'),
   'vegetarien_flag_without_ingredients', count(*) FILTER (WHERE n_ing = 0 AND facets->'dietary_flags' ? 'vegetarien')) FROM rec2),
 'd_durees', json_build_object(
   'recipes', (SELECT json_build_object(
      'known', count(*) FILTER (WHERE dur = 'known'), 'zero', count(*) FILTER (WHERE dur = 'zero'),
      'unknown', count(*) FILTER (WHERE dur = 'unknown'),
      'zero_created_before_2026_11_06', count(*) FILTER (WHERE dur = 'zero' AND created_at < '2026-11-06'),
      'le_15', count(*) FILTER (WHERE dur = 'known' AND total <= 15),
      'le_30', count(*) FILTER (WHERE dur = 'known' AND total > 15 AND total <= 30),
      'le_60', count(*) FILTER (WHERE dur = 'known' AND total > 30 AND total <= 60),
      'gt_60', count(*) FILTER (WHERE dur = 'known' AND total > 60)) FROM rec2),
   'catalog_visible', (SELECT json_build_object(
      'known', count(*) FILTER (WHERE dur = 'known'), 'zero', count(*) FILTER (WHERE dur = 'zero'),
      'unknown', count(*) FILTER (WHERE dur = 'unknown'), 'default_signature', count(*) FILTER (WHERE default_signature),
      'le_15', count(*) FILTER (WHERE dur = 'known' AND total <= 15),
      'le_30', count(*) FILTER (WHERE dur = 'known' AND total > 15 AND total <= 30),
      'le_60', count(*) FILTER (WHERE dur = 'known' AND total > 30 AND total <= 60),
      'gt_60', count(*) FILTER (WHERE dur = 'known' AND total > 60),
      'zero_by_source', json_build_object(
        'partnership', count(*) FILTER (WHERE dur = 'zero' AND src = 'partnership'),
        'scraping', count(*) FILTER (WHERE dur = 'zero' AND src = 'scraping'),
        'proprietary', count(*) FILTER (WHERE dur = 'zero' AND src = 'proprietary'),
        'community', count(*) FILTER (WHERE dur = 'zero' AND src = 'community'),
        'other', count(*) FILTER (WHERE dur = 'zero' AND src = 'other'),
        'none', count(*) FILTER (WHERE dur = 'zero' AND src = 'none'))) FROM cat2 WHERE visible),
   'user_recipes', (SELECT json_build_object(
      'custom_structurally_unknown', count(*) FILTER (WHERE NOT from_catalog),
      'catalog_known', count(*) FILTER (WHERE cat_visible AND cat_dur = 'known'),
      'catalog_zero', count(*) FILTER (WHERE cat_visible AND cat_dur = 'zero'),
      'catalog_not_visible', count(*) FILTER (WHERE from_catalog AND NOT cat_visible)) FROM lib2)),
 'e_difficulte', json_build_object(
   'recipes', (SELECT json_build_object(
      'd1', count(*) FILTER (WHERE difficulty = 1), 'd2', count(*) FILTER (WHERE difficulty = 2),
      'd3', count(*) FILTER (WHERE difficulty = 3), 'd4', count(*) FILTER (WHERE difficulty = 4),
      'd5', count(*) FILTER (WHERE difficulty = 5), 'null', count(*) FILTER (WHERE difficulty IS NULL)) FROM rec),
   'catalog_visible', (SELECT json_build_object(
      'd1', count(*) FILTER (WHERE difficulty = 1), 'd2', count(*) FILTER (WHERE difficulty = 2),
      'd3', count(*) FILTER (WHERE difficulty = 3), 'd4', count(*) FILTER (WHERE difficulty = 4),
      'd5', count(*) FILTER (WHERE difficulty = 5), 'null', count(*) FILTER (WHERE difficulty IS NULL),
      'd3_default_signature', count(*) FILTER (WHERE difficulty = 3 AND default_signature)) FROM cat2 WHERE visible)),
 'f_repas_cuisine', json_build_object(
   'recipes_meal_known', (SELECT count(*) FROM rec WHERE meal IS NOT NULL),
   'recipes_meal_distinct', (SELECT count(DISTINCT meal) FROM rec),
   'recipes_meal_lunch', (SELECT count(*) FROM rec WHERE meal IN ('lunch', 'dejeuner')),
   'recipes_meal_dinner', (SELECT count(*) FROM rec WHERE meal IN ('dinner', 'diner')),
   'recipes_meal_main_other', (SELECT count(*) FROM rec WHERE meal IN ('main', 'plat')),
   'recipes_meal_breakfast_group', (SELECT count(*) FROM rec WHERE meal IN ('breakfast', 'petit-dejeuner', 'brunch')),
   'recipes_meal_snack_group', (SELECT count(*) FROM rec WHERE meal IN ('snack', 'appetizer', 'starter', 'entree', 'dessert',
       'drink', 'boisson', 'gouter', 'apero', 'side', 'side-dish', 'side dish', 'accompagnement', 'sauce')),
   'recipes_cuisine_known', (SELECT count(*) FROM rec WHERE cuisine IS NOT NULL),
   'recipes_cuisine_distinct', (SELECT count(DISTINCT cuisine) FROM rec),
   'catalog_meal_known', (SELECT count(*) FROM cat WHERE visible AND has_meal),
   'catalog_cuisine_known', (SELECT count(*) FROM cat WHERE visible AND has_cuisine),
   'catalog_meal_style_known', (SELECT count(*) FROM cat WHERE visible AND has_style),
   'catalog_tags_nonempty', (SELECT count(*) FROM cat WHERE visible AND jsonb_array_length(tags) > 0),
   'catalog_meal_word_in_tags', (SELECT count(*) FROM cat WHERE visible AND EXISTS (SELECT 1 FROM jsonb_array_elements_text(cat.tags) t
       WHERE translate(lower(btrim(t)), 'éèêëàâäîïôöùûüç_', 'eeeeaaaiioouuuc-') IN ('dinner', 'lunch', 'main', 'diner', 'dejeuner', 'plat',
       'breakfast', 'petit-dejeuner', 'brunch', 'snack', 'appetizer', 'starter', 'entree', 'dessert', 'gouter', 'apero', 'accompagnement')))),
 'g_recherche', json_build_object(
   'catalog_visible_search_vector', (SELECT count(*) FROM cat WHERE visible AND has_sv),
   'catalog_search_trigger', EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid = to_regclass('public.recipes_catalog') AND NOT tgisinternal
       AND tgname = 'trigger_update_recipe_search_vector'),
   'catalog_search_gin_index', EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'public' AND tablename = 'recipes_catalog'
       AND indexdef ILIKE '%using gin%search_vector%'),
   'trigram_indexes_recipe_tables', (SELECT count(*) FROM pg_indexes WHERE schemaname = 'public'
       AND tablename IN ('recipes', 'user_recipes', 'recipes_catalog', 'recipe_ingredients') AND indexdef ILIKE '%gin_trgm_ops%'),
   'ext_pg_trgm', EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_trgm'),
   'ext_unaccent', EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'unaccent'),
   'recipes_tags_nonempty', (SELECT count(*) FROM rec WHERE n_tags > 0),
   'user_recipes_personal_tags_nonempty', (SELECT count(*) FROM lib WHERE n_ptags > 0)),
 'h_ingredients', json_build_object(
   'recipes_without_rows', (SELECT count(*) FROM rec2 WHERE n_ing = 0),
   'recipes_p50', (SELECT percentile_disc(0.5) WITHIN GROUP (ORDER BY n_ing) FROM rec2 WHERE n_ing > 0),
   'recipes_p95', (SELECT percentile_disc(0.95) WITHIN GROUP (ORDER BY n_ing) FROM rec2 WHERE n_ing > 0),
   'recipes_max', (SELECT max(n_ing) FROM rec2),
   'rows_total', (SELECT coalesce(sum(n_ing), 0) FROM rec2),
   'rows_linked_product', (SELECT coalesce(sum(n_linked), 0) FROM rec2),
   'linked_products_visible_max', (SELECT max(linked_products) FROM pa),
   'catalog_not_array', (SELECT count(*) FROM cat2 WHERE visible AND coalesce(jsonb_typeof(ingr), 'null') <> 'array'),
   'catalog_empty', (SELECT count(*) FROM cat2 WHERE visible AND n_ing = 0),
   'catalog_p50', (SELECT percentile_disc(0.5) WITHIN GROUP (ORDER BY n_ing) FROM cat2 WHERE visible AND n_ing > 0),
   'catalog_p95', (SELECT percentile_disc(0.95) WITHIN GROUP (ORDER BY n_ing) FROM cat2 WHERE visible AND n_ing > 0),
   'catalog_elements', (SELECT json_build_object(
       'total', count(*),
       'object_name', count(*) FILTER (WHERE jsonb_typeof(e) = 'object' AND e ? 'name'),
       'object_ingredient_name', count(*) FILTER (WHERE jsonb_typeof(e) = 'object' AND e ? 'ingredient_name'),
       'string', count(*) FILTER (WHERE jsonb_typeof(e) = 'string'),
       'with_quantity', count(*) FILTER (WHERE jsonb_typeof(e) = 'object' AND (e ? 'quantity' OR e ? 'amount')),
       'with_product_id', count(*) FILTER (WHERE jsonb_typeof(e) = 'object' AND (e ? 'product_id' OR e ? 'inventory_product_id')))
     FROM cat2 c CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(c.ingr) = 'array' THEN c.ingr ELSE '[]'::jsonb END) e
     WHERE c.visible),
   'user_recipes_source', (SELECT json_build_object(
       'override', count(*) FILTER (WHERE ing_source = 'override'),
       'custom', count(*) FILTER (WHERE ing_source = 'custom'),
       'catalog_visible', count(*) FILTER (WHERE ing_source = 'catalog' AND cat_visible),
       'none', count(*) FILTER (WHERE ing_source = 'catalog' AND NOT cat_visible),
       'effective_without_ingredients', count(*) FILTER (WHERE coalesce(n_eff_ing, 0) = 0)) FROM lib2)),
 'i_collections_notes_favoris', json_build_object(
   'user_recipes_with_collections', (SELECT count(*) FROM lib WHERE jsonb_array_length(cols) > 0),
   'collection_memberships', (SELECT coalesce(sum(jsonb_array_length(cols)), 0) FROM lib),
   'collection_names_max_per_account', (SELECT max(collection_names) FROM pa),
   'rating', (SELECT json_build_object(
       'r1', count(*) FILTER (WHERE rating = 1), 'r2', count(*) FILTER (WHERE rating = 2), 'r3', count(*) FILTER (WHERE rating = 3),
       'r4', count(*) FILTER (WHERE rating = 4), 'r5', count(*) FILTER (WHERE rating = 5), 'null', count(*) FILTER (WHERE rating IS NULL)) FROM lib),
   'd5_candidates_total', (SELECT coalesce(sum(d5), 0) FROM pa),
   'd5_candidates_max', (SELECT max(d5) FROM pa),
   'd5_candidates_fav_on_catalog_id', (SELECT count(*) FROM lib WHERE rating >= 4
       AND NOT EXISTS (SELECT 1 FROM fav WHERE fav.user_id = lib.user_id AND fav.recipe_id = lib.id)
       AND EXISTS (SELECT 1 FROM fav WHERE fav.user_id = lib.user_id AND fav.recipe_id = lib.catalog_id)),
   'personal_notes_nonempty', (SELECT count(*) FROM lib WHERE has_notes),
   'personal_notes_shown_as_description', (SELECT count(*) FROM lib2 WHERE has_notes AND NOT (from_catalog AND cat_visible AND cat_has_description)),
   'personal_notes_hidden_today', (SELECT count(*) FROM lib2 WHERE has_notes AND from_catalog AND cat_visible AND cat_has_description),
   'favorites_total', (SELECT count(*) FROM fav),
   'favorites_max_per_account', (SELECT max(favs) FROM pa),
   'favorites_by_source', (SELECT json_build_object(
       'auto', count(*) FILTER (WHERE recipe_source = 'auto'), 'recipes', count(*) FILTER (WHERE recipe_source = 'recipes'),
       'user_recipes', count(*) FILTER (WHERE recipe_source = 'user_recipes'),
       'recipes_catalog', count(*) FILTER (WHERE recipe_source = 'recipes_catalog')) FROM fav),
   'favorites_unresolvable', (SELECT count(*) FROM fav WHERE NOT resolvable),
   'favorites_catalog_id_with_saved_copy', (SELECT count(*) FROM fav
       WHERE EXISTS (SELECT 1 FROM lib WHERE lib.user_id = fav.user_id AND lib.catalog_id = fav.recipe_id)),
   'recipes_is_favorite_true', (SELECT count(*) FROM rec WHERE coalesce(CASE WHEN jsonb_typeof(j->'is_favorite') = 'boolean' THEN (j->>'is_favorite')::boolean END, false)),
   'user_recipes_times_cooked_positive', (SELECT count(*) FROM lib WHERE times_cooked > 0)),
 'j_historique_stock', json_build_object(
   'lifecycle_rows_total', (SELECT count(*) FROM lc),
   'lifecycle_rows_max', (SELECT max(lc_rows) FROM pa),
   'lifecycle_rows_30d_max', (SELECT max(lc_30d) FROM pa),
   'lifecycle_days_to_20000_min', (SELECT min(floor((20000 - lc_rows) / (lc_30d / 30.0))) FROM pa WHERE lc_30d > 0),
   'lifecycle_by_action', (SELECT json_build_object(
       'queue', count(*) FILTER (WHERE action = 'queue'), 'unqueue', count(*) FILTER (WHERE action = 'unqueue'),
       'shown', count(*) FILTER (WHERE action = 'shown'), 'viewed', count(*) FILTER (WHERE action = 'viewed'),
       'cooked', count(*) FILTER (WHERE action = 'cooked'),
       'other', count(*) FILTER (WHERE action IS NULL OR action NOT IN ('queue', 'unqueue', 'shown', 'viewed', 'cooked'))) FROM lc),
   'lifecycle_first_row_age_days', (SELECT floor(extract(epoch FROM now() - min(created_at)) / 86400) FROM lc),
   'interactions_rows_max', (SELECT max(interactions) FROM pa),
   'journal_active_total', (SELECT count(*) FROM public.cooking_journal_entries e WHERE to_jsonb(e)->>'voided_at' IS NULL),
   'journal_voided_total', (SELECT count(*) FROM public.cooking_journal_entries e WHERE to_jsonb(e)->>'voided_at' IS NOT NULL),
   'journal_active_max', (SELECT max(journal) FROM pa),
   'journal_accounts_over_200', (SELECT count(*) FROM pa WHERE journal > 200),
   'lots_total', (SELECT count(*) FROM public.inventory),
   'lots_max', (SELECT max(lots) FROM pa),
   'lots_quality', (SELECT json_build_object(
       'measured', count(*) FILTER (WHERE q = 'measured'), 'estimated', count(*) FILTER (WHERE q = 'estimated'),
       'unknown', count(*) FILTER (WHERE q = 'unknown'),
       'dated_known_kind', count(*) FILTER (WHERE dk <> 'unknown' AND has_date),
       'measured_and_dated', count(*) FILTER (WHERE q = 'measured' AND dk <> 'unknown' AND has_date))
     FROM (SELECT coalesce(to_jsonb(v)->>'quantity_quality', 'unknown') AS q, coalesce(to_jsonb(v)->>'date_kind', 'unknown') AS dk,
                  to_jsonb(v)->>'expiry_date' IS NOT NULL AS has_date FROM public.inventory v) s)),
 'k_schema', json_build_object(
   'catalog_col_meal_type', EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'recipes_catalog' AND column_name = 'meal_type'),
   'catalog_col_cuisine_category', EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'recipes_catalog' AND column_name = 'cuisine_category'),
   'catalog_col_verified_status', EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'recipes_catalog' AND column_name = 'verified_status'),
   'catalog_col_recipe_facets', EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'recipes_catalog' AND column_name = 'recipe_facets'),
   'user_recipes_col_recipe_facets', EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'user_recipes' AND column_name = 'recipe_facets'),
   'user_recipes_col_collections', EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'user_recipes' AND column_name = 'collections'),
   'recipes_col_recipe_facets', EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'recipes' AND column_name = 'recipe_facets'),
   'recipes_col_is_favorite', EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'recipes' AND column_name = 'is_favorite'),
   'table_recipe_collections', to_regclass('public.recipe_collections') IS NOT NULL,
   'table_collection_recipes', to_regclass('public.collection_recipes') IS NOT NULL,
   'table_user_collections', to_regclass('public.user_collections') IS NOT NULL,
   'table_catalog_ratings', to_regclass('public.catalog_ratings') IS NOT NULL,
   'table_recipe_reviews', to_regclass('public.recipe_reviews') IS NOT NULL,
   'table_pantry_product_settings', to_regclass('public.pantry_product_settings') IS NOT NULL,
   'catalog_read_policies', (SELECT count(*) FROM pg_policies WHERE schemaname = 'public' AND tablename = 'recipes_catalog'
       AND cmd IN ('SELECT', 'ALL') AND permissive = 'PERMISSIVE'),
   'catalog_read_policy_open', coalesce((SELECT bool_or(qual = 'true') FROM pg_policies WHERE schemaname = 'public'
       AND tablename = 'recipes_catalog' AND cmd IN ('SELECT', 'ALL') AND permissive = 'PERMISSIVE'), false),
   'catalog_read_policy_verified', coalesce((SELECT bool_or(qual ILIKE '%verified_status%') FROM pg_policies WHERE schemaname = 'public'
       AND tablename = 'recipes_catalog' AND cmd IN ('SELECT', 'ALL')), false),
   'recipes_read_policies', (SELECT count(*) FROM pg_policies WHERE schemaname = 'public' AND tablename = 'recipes'
       AND cmd IN ('SELECT', 'ALL') AND permissive = 'PERMISSIVE'),
   'recipes_read_policy_open', coalesce((SELECT bool_or(qual = 'true') FROM pg_policies WHERE schemaname = 'public'
       AND tablename = 'recipes' AND cmd IN ('SELECT', 'ALL') AND permissive = 'PERMISSIVE'), false),
   'user_recipes_unique_saved_index', EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'public' AND tablename = 'user_recipes'
       AND indexdef ILIKE 'CREATE UNIQUE INDEX%recipe_id%'))
) AS v11_03_e0_reference;
