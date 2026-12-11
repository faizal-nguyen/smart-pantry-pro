-- Refonte, recipe editing (2026-12-11): a recipe and its ingredients saved together, in one transaction.
--
-- The former editor wrote in three steps (the recipe, then delete every ingredient, then insert them
-- again): a failure after the delete left the recipe without ingredients. This function does the same
-- work at once, all or nothing.
--
-- - SECURITY INVOKER: it runs with the rights of the caller, under the existing row-level policies;
--   it grants nothing that a direct write does not.
-- - Only the owner's recipe, and only if it has not changed since it was read (updated_at): an edit
--   made elsewhere in the meantime (another device, the assistant) is never overwritten silently.
-- - Each ingredient keeps its link to the stock (inventory_product_id) while its name stays the same;
--   a new or renamed ingredient is linked like save_recipe links it, by its normalized name.
-- - The photo, tags, visibility and source are not touched here.
-- - The nutrition snapshot is cleared: it no longer matches the ingredients, and is recomputed on read.

CREATE OR REPLACE FUNCTION public.update_recipe_with_ingredients(
  p_recipe_id uuid,
  p_expected_updated_at timestamptz,
  p_recipe jsonb,
  p_ingredients jsonb
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_current_updated timestamptz;
  v_previous jsonb;
  v_ing jsonb;
  v_index integer;
  v_name text;
  v_quantity numeric;
  v_product uuid;
  v_prior jsonb;
  v_updated timestamptz;
  v_int text;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'NOT_AUTHENTICATED'; END IF;

  SELECT updated_at INTO v_current_updated FROM public.recipes WHERE id = p_recipe_id AND user_id = v_user FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'RECIPE_NOT_FOUND'; END IF;
  IF p_expected_updated_at IS NULL OR v_current_updated IS DISTINCT FROM p_expected_updated_at THEN
    RAISE EXCEPTION 'RECIPE_CHANGED';
  END IF;

  -- The recipe: only the fields of the editor, each checked as save_recipe checks it.
  -- Every test is written so that a missing field is refused: in SQL, a test on NULL is never true.
  IF coalesce(jsonb_typeof(p_recipe), 'null') <> 'object'
     OR EXISTS (SELECT 1 FROM jsonb_object_keys(p_recipe) AS k WHERE k NOT IN
       ('name','description','instructions','cuisine_category','meal_type','prep_time','cook_time','rest_time','servings','difficulty'))
     OR coalesce(jsonb_typeof(p_recipe->'name'), 'null') <> 'string' OR nullif(btrim(p_recipe->>'name'), '') IS NULL OR length(btrim(p_recipe->>'name')) > 255
     OR coalesce(jsonb_typeof(p_recipe->'instructions'), 'null') <> 'string' OR length(p_recipe->>'instructions') > 100000
     OR coalesce(jsonb_typeof(p_recipe->'description'), 'null') NOT IN ('string','null') OR length(coalesce(p_recipe->>'description', '')) > 10000
     OR coalesce(jsonb_typeof(p_recipe->'cuisine_category'), 'null') NOT IN ('string','null') OR length(coalesce(p_recipe->>'cuisine_category', '')) > 100
     OR coalesce(jsonb_typeof(p_recipe->'meal_type'), 'null') NOT IN ('string','null') OR length(coalesce(p_recipe->>'meal_type', '')) > 50
  THEN RAISE EXCEPTION 'INVALID_RECIPE'; END IF;
  FOREACH v_int IN ARRAY ARRAY['prep_time','cook_time','rest_time','servings','difficulty'] LOOP
    IF coalesce(jsonb_typeof(p_recipe->v_int), 'null') <> 'number' OR (p_recipe->>v_int)::numeric <> trunc((p_recipe->>v_int)::numeric) THEN
      RAISE EXCEPTION 'INVALID_RECIPE';
    END IF;
  END LOOP;
  IF (p_recipe->>'prep_time')::numeric NOT BETWEEN 0 AND 10080 OR (p_recipe->>'cook_time')::numeric NOT BETWEEN 0 AND 10080
     OR (p_recipe->>'rest_time')::numeric NOT BETWEEN 0 AND 10080 OR (p_recipe->>'servings')::numeric NOT BETWEEN 1 AND 100
     OR (p_recipe->>'difficulty')::numeric NOT BETWEEN 1 AND 5
  THEN RAISE EXCEPTION 'INVALID_RECIPE'; END IF;

  IF coalesce(jsonb_typeof(p_ingredients), 'null') <> 'array' OR jsonb_array_length(p_ingredients) NOT BETWEEN 1 AND 100 THEN
    RAISE EXCEPTION 'INVALID_RECIPE';
  END IF;

  UPDATE public.recipes SET
    name = btrim(p_recipe->>'name'),
    description = nullif(btrim(p_recipe->>'description'), ''),
    instructions = p_recipe->>'instructions',
    cuisine_category = nullif(btrim(p_recipe->>'cuisine_category'), ''),
    meal_type = nullif(btrim(p_recipe->>'meal_type'), ''),
    prep_time = (p_recipe->>'prep_time')::integer,
    cook_time = (p_recipe->>'cook_time')::integer,
    rest_time = (p_recipe->>'rest_time')::integer,
    servings = (p_recipe->>'servings')::integer,
    difficulty = (p_recipe->>'difficulty')::integer,
    nutrition_info = NULL
  WHERE id = p_recipe_id AND user_id = v_user
  RETURNING updated_at INTO v_updated;

  -- The ingredients as they were: their name and their stock link, by id.
  SELECT coalesce(jsonb_object_agg(id::text, jsonb_build_object('name', ingredient_name, 'product', inventory_product_id)), '{}'::jsonb)
    INTO v_previous FROM public.recipe_ingredients WHERE recipe_id = p_recipe_id;
  DELETE FROM public.recipe_ingredients WHERE recipe_id = p_recipe_id;

  FOR v_ing, v_index IN SELECT value, ordinality::integer - 1 FROM jsonb_array_elements(p_ingredients) WITH ORDINALITY LOOP
    IF jsonb_typeof(v_ing) <> 'object'
       OR EXISTS (SELECT 1 FROM jsonb_object_keys(v_ing) AS k WHERE k NOT IN ('id','ingredient_name','quantity','unit','is_essential','notes'))
       OR coalesce(jsonb_typeof(v_ing->'ingredient_name'), 'null') <> 'string'
       OR coalesce(jsonb_typeof(v_ing->'id'), 'null') NOT IN ('string','null')
       OR coalesce(jsonb_typeof(v_ing->'quantity'), 'null') NOT IN ('number','null')
       OR coalesce(jsonb_typeof(v_ing->'unit'), 'null') NOT IN ('string','null') OR length(coalesce(v_ing->>'unit', '')) > 50
       OR coalesce(jsonb_typeof(v_ing->'is_essential'), 'null') NOT IN ('boolean','null')
       OR coalesce(jsonb_typeof(v_ing->'notes'), 'null') NOT IN ('string','null') OR length(coalesce(v_ing->>'notes', '')) > 2000
    THEN RAISE EXCEPTION 'INVALID_INGREDIENT'; END IF;
    v_name := btrim(v_ing->>'ingredient_name');
    IF v_name = '' OR length(v_name) > 255 THEN RAISE EXCEPTION 'INVALID_INGREDIENT'; END IF;
    v_quantity := (v_ing->>'quantity')::numeric;
    -- The column has no fixed scale since 20261008151704: a small imported quantity (0,001) stays valid.
    IF v_quantity IS NOT NULL AND (v_quantity <= 0 OR v_quantity >= 100000000) THEN RAISE EXCEPTION 'INVALID_QUANTITY'; END IF;

    v_product := NULL;
    v_prior := v_previous -> (v_ing->>'id');
    IF v_prior IS NOT NULL AND public.stock_normalize_name(v_prior->>'name') = public.stock_normalize_name(v_name) THEN
      v_product := nullif(v_prior->>'product', '')::uuid;
    END IF;
    IF v_product IS NULL THEN
      SELECT id INTO v_product FROM public.products
        WHERE public.stock_normalize_name(name) = public.stock_normalize_name(v_name) ORDER BY id LIMIT 1;
    END IF;

    INSERT INTO public.recipe_ingredients(recipe_id, ingredient_name, quantity, unit, is_essential, notes, order_index, inventory_product_id)
    VALUES (p_recipe_id, v_name, v_quantity, nullif(btrim(v_ing->>'unit'), ''), coalesce((v_ing->>'is_essential')::boolean, true),
      nullif(btrim(v_ing->>'notes'), ''), v_index, v_product);
  END LOOP;

  RETURN jsonb_build_object('recipe_id', p_recipe_id, 'updated_at', v_updated, 'ingredients', jsonb_array_length(p_ingredients));
END
$$;

REVOKE ALL ON FUNCTION public.update_recipe_with_ingredients(uuid, timestamptz, jsonb, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_recipe_with_ingredients(uuid, timestamptz, jsonb, jsonb) TO authenticated;
