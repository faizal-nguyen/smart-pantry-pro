-- V11-05 E9 (decided 2026-12-02): the packaging of a product, for this account.
--
-- Production on 2026-12-02: 80 of 151 lots counted in a packaging (contenant, bouteille, boîte…),
-- 50 of their products met by a recipe in grams or litres; no printed label known. Decision D11:
-- a packaging is entered by the account for the exact product (« 1 bouteille = 75 cl »), never
-- guessed; the weight of a piece stays out.
-- * pantry_product_settings: equivalence_count_unit (a unit without conversion: not a mass, a
--   volume or a piece), equivalence_quantity (above 0, at most 100000) and equivalence_unit (a
--   mass or a volume), all three or none; a packaging alone makes a setting useful. Trimmed.
-- * private.stock_quantity_for: stock_quantity_in_unit, then, when the units do not convert, the
--   packaging both ways (boîte to grams, grams to boîte). Pure. Mirrors convertQuantityFor in
--   packages/shared/src/quantities.ts; both read packages/shared/src/__fixtures__/unit-conversion-cases.json.
-- * consume_recipe takes equivalences: [{product_id, settings_version}], the packagings its preview
--   used. Each is locked and checked on its version, used or not; a lot of another product never
--   uses it; one that would apply but was set since the preview, or changed, is EQUIVALENCE_CHANGED.
--   Without packaging, nothing changes.
-- * A packaging set, changed or removed refreshes the stock caches of its account (meal ideas).
-- * stock_routine_capabilities() becomes 11: the API sends equivalences to a database that reads them.
-- No setting or lot is written by this migration. execute_stock_command is the body of its last
-- definition (20261201150000) with only these additions. Idempotent.
BEGIN;

ALTER TABLE public.pantry_product_settings ADD COLUMN IF NOT EXISTS equivalence_count_unit text;
ALTER TABLE public.pantry_product_settings ADD COLUMN IF NOT EXISTS equivalence_quantity numeric;
ALTER TABLE public.pantry_product_settings ADD COLUMN IF NOT EXISTS equivalence_unit text;
ALTER TABLE public.pantry_product_settings DROP CONSTRAINT IF EXISTS pantry_product_settings_equivalence;
ALTER TABLE public.pantry_product_settings ADD CONSTRAINT pantry_product_settings_equivalence CHECK (
  (equivalence_count_unit IS NULL AND equivalence_quantity IS NULL AND equivalence_unit IS NULL)
  OR (equivalence_count_unit IS NOT NULL AND equivalence_quantity IS NOT NULL AND equivalence_unit IS NOT NULL
    AND length(equivalence_count_unit) BETWEEN 1 AND 40 AND public.stock_unit_key(equivalence_count_unit)<>''
    AND public.stock_unit(public.stock_unit_name(equivalence_count_unit)) IS NULL
    AND equivalence_quantity>0 AND equivalence_quantity<=100000
    -- coalesce: an unknown unit gives NULL, which a CHECK would let through.
    AND coalesce(public.stock_unit(public.stock_unit_name(equivalence_unit))->>0,'') IN ('mass','volume')));
ALTER TABLE public.pantry_product_settings DROP CONSTRAINT IF EXISTS pantry_product_settings_useful;
ALTER TABLE public.pantry_product_settings ADD CONSTRAINT pantry_product_settings_useful
  CHECK (is_staple OR min_quantity IS NOT NULL OR opened_shelf_life_days IS NOT NULL OR conservation_hidden OR equivalence_count_unit IS NOT NULL);
GRANT INSERT (equivalence_count_unit, equivalence_quantity, equivalence_unit) ON public.pantry_product_settings TO authenticated;
GRANT UPDATE (equivalence_count_unit, equivalence_quantity, equivalence_unit) ON public.pantry_product_settings TO authenticated;

-- Body of 20261130150100; the units of the packaging are trimmed too.
CREATE OR REPLACE FUNCTION private.pantry_product_settings_write() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
  NEW.min_unit := btrim(NEW.min_unit);
  NEW.equivalence_count_unit := btrim(NEW.equivalence_count_unit);
  NEW.equivalence_unit := btrim(NEW.equivalence_unit);
  IF TG_OP = 'UPDATE' THEN
    NEW.settings_version := OLD.settings_version + 1;
    NEW.updated_at := now();
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION private.pantry_product_settings_write() FROM PUBLIC, anon, authenticated;

-- A packaging feeds what the stock covers (meal ideas): its account's caches are refreshed when one
-- is set, changed or removed, never for another setting (a staple, a minimum, a marker).
DROP TRIGGER IF EXISTS v11_pantry_settings_cache ON public.pantry_product_settings;
DROP TRIGGER IF EXISTS v11_pantry_packaging_cache_insert ON public.pantry_product_settings;
DROP TRIGGER IF EXISTS v11_pantry_packaging_cache_update ON public.pantry_product_settings;
DROP TRIGGER IF EXISTS v11_pantry_packaging_cache_delete ON public.pantry_product_settings;
CREATE TRIGGER v11_pantry_packaging_cache_insert AFTER INSERT ON public.pantry_product_settings
  FOR EACH ROW WHEN (NEW.equivalence_count_unit IS NOT NULL) EXECUTE FUNCTION private.invalidate_stock_caches();
CREATE TRIGGER v11_pantry_packaging_cache_update AFTER UPDATE ON public.pantry_product_settings
  FOR EACH ROW WHEN ((OLD.equivalence_count_unit,OLD.equivalence_quantity,OLD.equivalence_unit)
    IS DISTINCT FROM (NEW.equivalence_count_unit,NEW.equivalence_quantity,NEW.equivalence_unit))
  EXECUTE FUNCTION private.invalidate_stock_caches();
CREATE TRIGGER v11_pantry_packaging_cache_delete AFTER DELETE ON public.pantry_product_settings
  FOR EACH ROW WHEN (OLD.equivalence_count_unit IS NOT NULL) EXECUTE FUNCTION private.invalidate_stock_caches();

-- A quantity in another unit: the units' own conversion, else the packaging {count_unit, quantity,
-- unit} of the product, both ways. Same codes as stock_quantity_in_unit; no chain of packagings.
CREATE OR REPLACE FUNCTION private.stock_quantity_for(p_quantity numeric,p_from text,p_to text,p_equivalence jsonb) RETURNS numeric
LANGUAGE plpgsql IMMUTABLE SECURITY INVOKER SET search_path='' AS $$
BEGIN
  RETURN public.stock_quantity_in_unit(p_quantity,p_from,p_to);
EXCEPTION WHEN raise_exception THEN
  IF SQLERRM NOT IN ('UNIT_UNKNOWN','UNIT_INCOMPATIBLE') OR p_equivalence IS NULL OR jsonb_typeof(p_equivalence)<>'object' THEN RAISE; END IF;
  IF public.stock_unit(public.stock_unit_name(p_from)) IS NULL AND public.stock_unit_key(p_from)=public.stock_unit_key(p_equivalence->>'count_unit') THEN
    RETURN public.stock_quantity_in_unit(p_quantity*(p_equivalence->>'quantity')::numeric,p_equivalence->>'unit',p_to);
  END IF;
  IF public.stock_unit(public.stock_unit_name(p_to)) IS NULL AND public.stock_unit_key(p_to)=public.stock_unit_key(p_equivalence->>'count_unit') THEN
    RETURN round(public.stock_quantity_in_unit(p_quantity,p_from,p_equivalence->>'unit')/(p_equivalence->>'quantity')::numeric,9);
  END IF;
  RAISE;
END $$;
REVOKE ALL ON FUNCTION private.stock_quantity_for(numeric,text,text,jsonb) FROM PUBLIC,anon,authenticated;

-- Body of 20261201150000; the packagings declared by consume_recipe (V11-05 E9).
CREATE OR REPLACE FUNCTION private.execute_stock_command(p_command jsonb,p_allocations jsonb DEFAULT '[]') RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
  v_user uuid:=auth.uid(); v_id uuid; v_type text; v_payload jsonb; v_previous public.stock_commands%ROWTYPE;
  v_adjust jsonb; v_seen integer[]; v_item jsonb; v_ing jsonb; v_recipe jsonb; v_plan jsonb; v_result jsonb;
  v_inventory public.inventory%ROWTYPE; v_shopping public.shopping_list%ROWTYPE;
  v_movement public.stock_movements%ROWTYPE; v_product public.products%ROWTYPE;
  v_new_id uuid; v_recipe_id uuid; v_journal_id uuid; v_wrapper_id uuid; v_original_id uuid;
  v_quantity numeric; v_required numeric; v_total numeric; v_tolerance numeric; v_next numeric; v_unit text;
  v_version bigint; v_index integer; v_count integer; v_multiplier numeric;
  v_inventory_ids jsonb:='[]'; v_shopping_ids jsonb:='[]'; v_tables jsonb:='[]';
  v_date date; v_week date; v_plan_id uuid; v_ingredients jsonb;
  v_entry public.meal_plan_entries%ROWTYPE; v_replaced jsonb; v_change jsonb; v_shopping_changes jsonb;
  v_meal_entry uuid; v_entry_version bigint; v_leftovers jsonb; v_menu_edit jsonb;
  v_action text; v_waste_id uuid; v_waste_ids jsonb:='[]';
  v_equivalences jsonb:='{}'; v_equivalence jsonb; v_allocations jsonb:='[]'; v_setting public.pantry_product_settings%ROWTYPE;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'UNAUTHORIZED' USING ERRCODE='28000'; END IF;
  IF p_command IS NULL OR jsonb_typeof(p_command)<>'object' OR octet_length(p_command::text)>500000 THEN RAISE EXCEPTION 'INVALID_COMMAND'; END IF;
  v_id:=(p_command->>'command_id')::uuid; v_type:=p_command->>'command_type'; v_payload:=p_command->'payload';
  IF v_id IS NULL OR (p_command->>'payload_version')::integer IS DISTINCT FROM 1 OR jsonb_typeof(v_payload)<>'object' THEN RAISE EXCEPTION 'INVALID_COMMAND'; END IF;
  IF v_payload ? 'user_id' OR p_command ? 'user_id' THEN RAISE EXCEPTION 'INVALID_COMMAND'; END IF;
  IF v_type NOT IN ('transfer_shopping','consume_recipe','consume_inventory','adjust_inventory','undo_stock','save_recipe','add_catalog_recipe','recipe_add_missing','plan_recipe',
    'shopping_add','shopping_check','shopping_update','shopping_remove','menu_add_missing','update_menu','reconcile_receipt','review_inventory') THEN RAISE EXCEPTION 'INVALID_COMMAND'; END IF;
  -- Serialize commands for one account; row locks also protect against old clients.
  PERFORM pg_advisory_xact_lock(hashtextextended('v10-stock:'||v_user::text,0));
  SELECT * INTO v_previous FROM public.stock_commands WHERE user_id=v_user AND command_id=v_id;
  IF FOUND THEN
    IF v_previous.command_type<>v_type OR v_previous.payload<>v_payload THEN RAISE EXCEPTION 'IDEMPOTENCY_CONFLICT'; END IF;
    RETURN v_previous.result;
  END IF;
  INSERT INTO public.stock_commands(user_id,command_id,command_type,payload_version,payload)
  VALUES(v_user,v_id,v_type,1,v_payload);

  IF v_type='transfer_shopping' THEN
    IF jsonb_typeof(v_payload->'items')<>'array' OR jsonb_array_length(v_payload->'items') NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'INVALID_COMMAND'; END IF;
    IF (SELECT count(DISTINCT value->>'id') FROM jsonb_array_elements(v_payload->'items'))<>jsonb_array_length(v_payload->'items') THEN RAISE EXCEPTION 'DUPLICATE_ITEM'; END IF;
    FOR v_item IN SELECT value FROM jsonb_array_elements(v_payload->'items') ORDER BY value->>'id' LOOP
      SELECT * INTO v_shopping FROM public.shopping_list WHERE id=(v_item->>'id')::uuid AND user_id=v_user FOR UPDATE;
      IF NOT FOUND THEN RAISE EXCEPTION 'ITEM_NOT_FOUND'; END IF;
      IF NOT v_shopping.is_purchased OR (v_item->>'expected_version')::bigint IS DISTINCT FROM v_shopping.stock_version THEN RAISE EXCEPTION 'CONFLICT'; END IF;
      IF v_shopping.quantity<=0 OR v_shopping.quantity::text IN ('NaN','Infinity','-Infinity') THEN RAISE EXCEPTION 'INVALID_QUANTITY'; END IF;
      SELECT * INTO STRICT v_product FROM public.products WHERE id=v_shopping.product_id;
      v_quantity:=CASE WHEN v_item ? 'quantity' THEN (v_item->>'quantity')::numeric ELSE v_shopping.quantity END;
      v_unit:=coalesce(v_item->>'unit',v_shopping.unit,v_product.unit_type);
      IF v_quantity IS NULL OR v_quantity<=0 OR v_quantity>1000000000 OR v_quantity::text IN ('NaN','Infinity','-Infinity') THEN RAISE EXCEPTION 'INVALID_QUANTITY'; END IF;
      IF nullif(btrim(v_unit),'') IS NULL THEN RAISE EXCEPTION 'UNIT_UNKNOWN'; END IF;
      INSERT INTO public.inventory(user_id,product_id,quantity,unit,location,expiry_date,date_kind,quantity_quality)
      VALUES(v_user,v_shopping.product_id,v_quantity,v_unit,v_item->>'location',nullif(v_item->>'expiry_date','')::date,COALESCE(v_item->>'date_kind','unknown'),COALESCE(v_item->>'quantity_quality','unknown'))
      RETURNING id,stock_version INTO v_new_id,v_version;
      INSERT INTO public.stock_movements(user_id,command_id,inventory_id,delta,unit,version_after,snapshot,source_shopping)
      VALUES(v_user,v_id,v_new_id,v_quantity,v_unit,v_version,'{}',to_jsonb(v_shopping));
      DELETE FROM public.shopping_list WHERE id=v_shopping.id AND user_id=v_user;
      v_inventory_ids:=v_inventory_ids||jsonb_build_array(v_new_id); v_shopping_ids:=v_shopping_ids||jsonb_build_array(v_shopping.id);
    END LOOP;
    v_tables:='["inventory","shopping_list"]';

  ELSIF v_type='consume_recipe' THEN
    v_recipe:=public.resolve_stock_recipe((v_payload#>>'{recipe,id}')::uuid,coalesce(v_payload#>>'{recipe,source}','auto'));
    IF v_recipe->>'version' IS DISTINCT FROM v_payload->>'recipe_version' THEN RAISE EXCEPTION 'RECIPE_CHANGED'; END IF;
    -- V11-01 E1: a planned meal is cooked once; the link is written in this transaction.
    IF v_payload ? 'meal_plan_entry_id' THEN
      SELECT e.* INTO v_entry FROM public.meal_plan_entries e JOIN public.weekly_meal_plans w ON w.id=e.meal_plan_id
      WHERE e.id=(v_payload->>'meal_plan_entry_id')::uuid AND w.user_id=v_user FOR UPDATE OF e;
      IF NOT FOUND THEN RAISE EXCEPTION 'ITEM_NOT_FOUND'; END IF;
      IF v_entry.cooked_command_id IS NOT NULL THEN RAISE EXCEPTION 'ALREADY_COOKED'; END IF;
      IF v_entry.version IS DISTINCT FROM (v_payload->>'entry_version')::bigint
        OR v_entry.recipe_reference->>'id' IS DISTINCT FROM v_payload#>>'{recipe,id}' THEN RAISE EXCEPTION 'MENU_CHANGED'; END IF;
      v_meal_entry:=v_entry.id;
    END IF;
    v_multiplier:=(v_payload->>'servings')::numeric/(v_recipe->>'servings')::numeric;
    IF v_multiplier IS NULL OR v_multiplier<=0 OR v_multiplier::text IN ('NaN','Infinity','-Infinity') OR (v_payload->>'servings')::numeric>100 THEN RAISE EXCEPTION 'INVALID_QUANTITY'; END IF;
    IF jsonb_typeof(p_allocations)<>'array' OR jsonb_array_length(p_allocations)>1000 THEN RAISE EXCEPTION 'INVALID_COMMAND'; END IF;
    IF jsonb_typeof(v_payload->'outside_inventory')<>'array' THEN RAISE EXCEPTION 'INVALID_COMMAND'; END IF;
    v_ingredients:=v_recipe->'ingredients';
    IF jsonb_array_length(v_ingredients) NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'INVALID_RECIPE'; END IF;
    IF EXISTS (SELECT 1 FROM jsonb_array_elements_text(v_payload->'outside_inventory') n WHERE n::integer<0 OR n::integer>=jsonb_array_length(v_ingredients)) THEN RAISE EXCEPTION 'INVALID_COMMAND'; END IF;
    -- V10-02: actual quantities refer to this meal once; substitutions are explicit.
    IF v_payload ? 'adjustments' THEN
      IF jsonb_typeof(v_payload->'adjustments')<>'array' OR jsonb_array_length(v_payload->'adjustments')>100 THEN RAISE EXCEPTION 'INVALID_COMMAND'; END IF;
      v_seen:='{}';
      FOR v_adjust IN SELECT value FROM jsonb_array_elements(v_payload->'adjustments') LOOP
        v_index:=(v_adjust->>'ingredient_index')::integer;
        v_quantity:=(v_adjust->>'quantity')::numeric;
        IF v_index IS NULL OR v_index<0 OR v_index>=jsonb_array_length(v_ingredients) OR v_index=ANY(v_seen) THEN RAISE EXCEPTION 'INVALID_ALLOCATION'; END IF;
        IF v_quantity IS NULL OR v_quantity<0 OR v_quantity>1000000000 OR v_quantity::text IN ('NaN','Infinity','-Infinity') THEN RAISE EXCEPTION 'INVALID_QUANTITY'; END IF;
        IF nullif(btrim(v_adjust->>'unit'),'') IS NULL THEN RAISE EXCEPTION 'UNIT_UNKNOWN'; END IF;
        IF v_adjust ? 'inventory_product_id' AND NOT EXISTS (SELECT 1 FROM public.products WHERE id=(v_adjust->>'inventory_product_id')::uuid) THEN RAISE EXCEPTION 'ITEM_NOT_FOUND'; END IF;
        IF v_adjust ? 'inventory_id' AND NOT EXISTS (SELECT 1 FROM public.inventory WHERE id=(v_adjust->>'inventory_id')::uuid AND user_id=v_user) THEN RAISE EXCEPTION 'ITEM_NOT_FOUND'; END IF;
        v_seen:=array_append(v_seen,v_index);
        v_ing:=(v_ingredients->v_index) || jsonb_build_object('quantity',v_quantity/v_multiplier,'unit',v_adjust->>'unit');
        IF v_adjust ? 'inventory_product_id' THEN v_ing:=v_ing || jsonb_build_object('inventory_product_id',v_adjust->>'inventory_product_id'); END IF;
        v_ingredients:=jsonb_set(v_ingredients,ARRAY[v_index::text],v_ing);
      END LOOP;
    END IF;
    -- V11-05 E9: the packagings the preview used, each on the settings version it read, locked until the end.
    IF v_payload ? 'equivalences' THEN
      IF jsonb_typeof(v_payload->'equivalences')<>'array' OR jsonb_array_length(v_payload->'equivalences')>100 THEN RAISE EXCEPTION 'INVALID_COMMAND'; END IF;
      FOR v_equivalence IN SELECT value FROM jsonb_array_elements(v_payload->'equivalences') ORDER BY lower(value->>'product_id') LOOP
        IF jsonb_typeof(v_equivalence)<>'object' OR jsonb_typeof(v_equivalence->'product_id') IS DISTINCT FROM 'string'
          OR (v_equivalence->>'product_id') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
          OR jsonb_typeof(v_equivalence->'settings_version') IS DISTINCT FROM 'number' OR (v_equivalence->>'settings_version') !~ '^[0-9]{1,18}$'
          OR v_equivalences ? ((v_equivalence->>'product_id')::uuid::text) THEN RAISE EXCEPTION 'INVALID_COMMAND'; END IF;
        SELECT * INTO v_setting FROM public.pantry_product_settings
        WHERE user_id=v_user AND product_id=(v_equivalence->>'product_id')::uuid FOR SHARE;
        IF NOT FOUND OR v_setting.equivalence_count_unit IS NULL
          OR v_setting.settings_version<>(v_equivalence->>'settings_version')::bigint THEN RAISE EXCEPTION 'EQUIVALENCE_CHANGED'; END IF;
        v_equivalences:=v_equivalences||jsonb_build_object((v_equivalence->>'product_id')::uuid::text,jsonb_build_object(
          'count_unit',v_setting.equivalence_count_unit,'quantity',v_setting.equivalence_quantity,'unit',v_setting.equivalence_unit));
      END LOOP;
    END IF;
    -- Deterministic row locking, then revalidate every allocation in the DB.
    PERFORM id FROM public.inventory WHERE user_id=v_user AND id IN
      (SELECT (value->>'inventory_id')::uuid FROM jsonb_array_elements(p_allocations)) ORDER BY id FOR UPDATE;
    FOR v_item IN SELECT value FROM jsonb_array_elements(p_allocations) LOOP
      v_index:=(v_item->>'ingredient_index')::integer;
      IF v_index IS NULL OR v_index<0 OR v_index>=jsonb_array_length(v_ingredients)
        OR v_payload->'outside_inventory' @> jsonb_build_array(v_index) THEN RAISE EXCEPTION 'INVALID_ALLOCATION'; END IF;
      v_ing:=v_ingredients->v_index;
      IF EXISTS (SELECT 1 FROM jsonb_array_elements(coalesce(v_payload->'adjustments','[]')) a WHERE (a->>'ingredient_index')::integer=v_index AND a ? 'inventory_id' AND a->>'inventory_id' IS DISTINCT FROM v_item->>'inventory_id') THEN RAISE EXCEPTION 'INVALID_ALLOCATION'; END IF;
      SELECT * INTO v_inventory FROM public.inventory WHERE id=(v_item->>'inventory_id')::uuid AND user_id=v_user;
      IF NOT FOUND THEN RAISE EXCEPTION 'ITEM_NOT_FOUND'; END IF;
      IF (v_item->>'expected_version')::bigint IS DISTINCT FROM v_inventory.stock_version THEN RAISE EXCEPTION 'CONFLICT'; END IF;
      SELECT * INTO STRICT v_product FROM public.products WHERE id=v_inventory.product_id;
      v_unit:=coalesce(v_inventory.unit,v_product.unit_type);
      IF v_item->>'unit' IS DISTINCT FROM v_unit THEN RAISE EXCEPTION 'CONFLICT'; END IF;
      -- Same rule as allocateRecipeStock: the linked product or a pantry product of the same name.
      IF nullif(v_ing->>'inventory_product_id','')::uuid IS DISTINCT FROM v_inventory.product_id
        AND public.stock_ingredient_match_rank(v_ing->>'ingredient_name',v_product.name)=0 THEN
        RAISE EXCEPTION 'INVALID_ALLOCATION';
      END IF;
      v_quantity:=(v_item->>'quantity')::numeric;
      IF v_quantity IS NULL OR v_quantity<=0 OR v_quantity::text IN ('NaN','Infinity','-Infinity') THEN RAISE EXCEPTION 'INVALID_QUANTITY'; END IF;
      -- V11-05 E9: a lot in a packaging meets a measured ingredient through the packaging of its own
      -- product, declared by the preview; one set since the preview is a change, never applied unseen.
      v_equivalence:=v_equivalences->(v_inventory.product_id::text);
      IF v_equivalence IS NULL AND private.stock_quantity_in_unit_or_null(v_quantity,v_unit,v_ing->>'unit') IS NULL
        AND EXISTS (SELECT 1 FROM public.pantry_product_settings s WHERE s.user_id=v_user AND s.product_id=v_inventory.product_id
          AND public.stock_unit_key(s.equivalence_count_unit) IN (public.stock_unit_key(v_unit),public.stock_unit_key(v_ing->>'unit')))
        THEN RAISE EXCEPTION 'EQUIVALENCE_CHANGED'; END IF;
      PERFORM private.stock_quantity_for(v_quantity,v_unit,v_ing->>'unit',v_equivalence);
      v_allocations:=v_allocations||jsonb_build_array(v_item||jsonb_build_object('equivalence',v_equivalence));
    END LOOP;
    FOR v_ing,v_index IN SELECT value,ordinality::integer-1 FROM jsonb_array_elements(v_ingredients) WITH ORDINALITY LOOP
      IF v_payload->'outside_inventory' @> jsonb_build_array(v_index) THEN CONTINUE; END IF;
      -- Tap water is never taken from stock.
      IF public.stock_is_tap_water(v_ing->>'ingredient_name') THEN
        IF EXISTS (SELECT 1 FROM jsonb_array_elements(p_allocations) a WHERE (a->>'ingredient_index')::integer=v_index) THEN RAISE EXCEPTION 'INVALID_ALLOCATION'; END IF;
        CONTINUE;
      END IF;
      v_required:=(v_ing->>'quantity')::numeric*v_multiplier;
      IF v_required=0 AND EXISTS (SELECT 1 FROM jsonb_array_elements(coalesce(v_payload->'adjustments','[]')) a WHERE (a->>'ingredient_index')::integer=v_index AND (a->>'quantity')::numeric=0) THEN
        IF EXISTS (SELECT 1 FROM jsonb_array_elements(p_allocations) a WHERE (a->>'ingredient_index')::integer=v_index) THEN RAISE EXCEPTION 'INVALID_ALLOCATION'; END IF;
        CONTINUE;
      END IF;
      IF v_required IS NULL OR v_required<=0 THEN RAISE EXCEPTION 'QUANTITY_UNKNOWN'; END IF;
      -- Allocations are rounded to 1e-9 in the lot unit, and 1e-9 kg is 1e-6 g:
      -- each allocation may differ by 1e-9 of the larger of the two units.
      SELECT coalesce(sum(private.stock_quantity_for((value->>'quantity')::numeric,value->>'unit',v_ing->>'unit',value->'equivalence')),0),
        coalesce(sum(greatest(1,private.stock_quantity_for(1,value->>'unit',v_ing->>'unit',value->'equivalence'))),1)*0.000000001
      INTO v_total,v_tolerance FROM jsonb_array_elements(v_allocations) WHERE (value->>'ingredient_index')::integer=v_index;
      IF abs(v_total-v_required)>v_tolerance THEN RAISE EXCEPTION 'INSUFFICIENT_QUANTITY'; END IF;
    END LOOP;
    FOR v_plan IN SELECT jsonb_build_object('inventory_id',value->>'inventory_id','quantity',sum((value->>'quantity')::numeric))
      FROM jsonb_array_elements(p_allocations) GROUP BY value->>'inventory_id' ORDER BY value->>'inventory_id' LOOP
      SELECT * INTO STRICT v_inventory FROM public.inventory WHERE id=(v_plan->>'inventory_id')::uuid AND user_id=v_user;
      v_quantity:=(v_plan->>'quantity')::numeric;
      IF v_inventory.quantity<v_quantity THEN RAISE EXCEPTION 'INSUFFICIENT_QUANTITY'; END IF;
      SELECT coalesce(v_inventory.unit,unit_type) INTO v_unit FROM public.products WHERE id=v_inventory.product_id;
      UPDATE public.inventory SET quantity=quantity-v_quantity,unit=v_unit WHERE id=v_inventory.id AND user_id=v_user RETURNING stock_version INTO v_version;
      INSERT INTO public.stock_movements(user_id,command_id,inventory_id,delta,unit,version_after,snapshot)
      VALUES(v_user,v_id,v_inventory.id,-v_quantity,v_unit,v_version,to_jsonb(v_inventory));
      v_inventory_ids:=v_inventory_ids||jsonb_build_array(v_inventory.id);
    END LOOP;
    INSERT INTO public.cooking_journal_entries(user_id,recipe_id,recipe_title,stock_command_id,adjustments)
    VALUES(v_user,(v_recipe->>'id')::uuid,v_recipe->>'name',v_id,
      jsonb_build_object('servings',v_payload->'servings','recipe_reference',v_payload->'recipe','outside_inventory',v_payload->'outside_inventory','actual_ingredients',v_payload->'adjustments')) RETURNING id INTO v_journal_id;
    IF v_recipe->>'source'='user_recipes' THEN UPDATE public.user_recipes SET times_cooked=coalesce(times_cooked,0)+1,last_cooked_date=now() WHERE id=(v_recipe->>'id')::uuid AND user_id=v_user; END IF;
    IF v_meal_entry IS NOT NULL THEN UPDATE public.meal_plan_entries SET cooked_command_id=v_id WHERE id=v_meal_entry; END IF;
    v_tables:='["inventory","cooking_journal","user_recipes"]';

  ELSIF v_type IN ('consume_inventory','adjust_inventory') THEN
    IF jsonb_typeof(v_payload->'items')<>'array' OR jsonb_array_length(v_payload->'items') NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'INVALID_COMMAND'; END IF;
    IF (SELECT count(DISTINCT value->>'id') FROM jsonb_array_elements(v_payload->'items'))<>jsonb_array_length(v_payload->'items') THEN RAISE EXCEPTION 'DUPLICATE_ITEM'; END IF;
    FOR v_item IN SELECT value FROM jsonb_array_elements(v_payload->'items') ORDER BY value->>'id' LOOP
      SELECT * INTO v_inventory FROM public.inventory WHERE id=(v_item->>'id')::uuid AND user_id=v_user FOR UPDATE;
      IF NOT FOUND THEN RAISE EXCEPTION 'ITEM_NOT_FOUND'; END IF;
      IF v_item ? 'expected_version' AND (v_item->>'expected_version')::bigint IS DISTINCT FROM v_inventory.stock_version THEN RAISE EXCEPTION 'CONFLICT'; END IF;
      IF v_type='adjust_inventory' AND NOT v_item ? 'expected_version' THEN RAISE EXCEPTION 'CONFLICT'; END IF;
      -- V11-05 E4: the day a lot was opened, a date or null; never in the future (the trigger refuses it).
      IF v_type='adjust_inventory' AND v_item ? 'opened_at' AND jsonb_typeof(v_item->'opened_at')<>'null'
        AND private.iso_date(v_item->>'opened_at') IS NULL THEN RAISE EXCEPTION 'INVALID_DATE'; END IF;
      SELECT coalesce(v_inventory.unit,unit_type) INTO v_unit FROM public.products WHERE id=v_inventory.product_id;
      v_quantity:=public.stock_quantity_in_unit((v_item->>'quantity')::numeric,v_item->>'unit',v_unit);
      IF v_type='consume_inventory' THEN
        IF v_quantity<=0 THEN RAISE EXCEPTION 'INVALID_QUANTITY'; END IF;
        IF v_quantity>v_inventory.quantity THEN RAISE EXCEPTION 'INSUFFICIENT_QUANTITY'; END IF;
        v_next:=v_inventory.quantity-v_quantity;
      ELSE v_next:=v_quantity; END IF;
      UPDATE public.inventory SET quantity=v_next,unit=v_unit,
        location=CASE WHEN v_item ? 'location' THEN v_item->>'location' ELSE location END,
        expiry_date=CASE WHEN v_item ? 'expiry_date' THEN nullif(v_item->>'expiry_date','')::date ELSE expiry_date END,
        date_kind=CASE WHEN v_item ? 'date_kind' THEN v_item->>'date_kind' ELSE date_kind END,
        quantity_quality=CASE WHEN v_item ? 'quantity_quality' THEN v_item->>'quantity_quality' ELSE quantity_quality END,
        opened_at=CASE WHEN v_type='adjust_inventory' AND v_item ? 'opened_at' THEN private.iso_date(v_item->>'opened_at') ELSE opened_at END
      WHERE id=v_inventory.id AND user_id=v_user RETURNING stock_version INTO v_version;
      INSERT INTO public.stock_movements(user_id,command_id,inventory_id,delta,unit,version_after,snapshot)
      VALUES(v_user,v_id,v_inventory.id,v_next-v_inventory.quantity,v_unit,v_version,to_jsonb(v_inventory));
      v_inventory_ids:=v_inventory_ids||jsonb_build_array(v_inventory.id);
    END LOOP;
    v_tables:='["inventory"]';

  ELSIF v_type='review_inventory' THEN
    -- V11-05 E8: a segment of the inventory (100 lots at most): each lot kept, set to a quantity,
    -- consumed or wasted, on the version read; its losses written in the same transaction.
    IF jsonb_typeof(v_payload->'items')<>'array' OR jsonb_array_length(v_payload->'items') NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'INVALID_COMMAND'; END IF;
    -- Every value is checked before any write: a refusal is a known code, never a server error. Each
    -- check that casts runs only once the value is known to cast.
    FOR v_item IN SELECT value FROM jsonb_array_elements(v_payload->'items') LOOP
      IF jsonb_typeof(v_item)<>'object' OR jsonb_typeof(v_item->'id') IS DISTINCT FROM 'string'
        OR (v_item->>'id') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        OR coalesce(v_item->>'action','') NOT IN ('keep','set_quantity','consumed','waste') THEN RAISE EXCEPTION 'INVALID_COMMAND'; END IF;
      -- A lot is written only on the version it was read at.
      IF NOT v_item ? 'expected_version' THEN RAISE EXCEPTION 'CONFLICT'; END IF;
      IF jsonb_typeof(v_item->'expected_version')<>'number' THEN RAISE EXCEPTION 'INVALID_COMMAND'; END IF;
      IF (v_item->>'expected_version') !~ '^[0-9]{1,18}$' THEN RAISE EXCEPTION 'INVALID_COMMAND'; END IF;
      IF v_item ? 'location' AND (v_item->>'action' NOT IN ('keep','set_quantity') OR jsonb_typeof(v_item->'location') IS DISTINCT FROM 'string'
        OR btrim(v_item->>'location')='' OR length(v_item->>'location')>100) THEN RAISE EXCEPTION 'INVALID_COMMAND'; END IF;
      IF v_item->>'action'='set_quantity' OR (v_item->>'action'='waste' AND (v_item->>'whole_lot') IS DISTINCT FROM 'true') THEN
        IF jsonb_typeof(v_item->'quantity') IS DISTINCT FROM 'number' THEN RAISE EXCEPTION 'INVALID_QUANTITY'; END IF;
        IF (v_item->>'quantity')::numeric NOT BETWEEN 0 AND 1000000000 THEN RAISE EXCEPTION 'INVALID_QUANTITY'; END IF;
        IF jsonb_typeof(v_item->'unit') IS DISTINCT FROM 'string' OR btrim(v_item->>'unit')='' OR length(v_item->>'unit')>40 THEN RAISE EXCEPTION 'UNIT_UNKNOWN'; END IF;
      END IF;
      IF v_item->>'action'='waste' THEN
        IF coalesce(v_item->>'reason','') NOT IN ('expired','spoiled','leftover','other') THEN RAISE EXCEPTION 'INVALID_COMMAND'; END IF;
        IF v_item ? 'whole_lot' AND jsonb_typeof(v_item->'whole_lot') IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION 'INVALID_COMMAND'; END IF;
        IF v_item ? 'cost' AND jsonb_typeof(v_item->'cost') NOT IN ('number','null') THEN RAISE EXCEPTION 'INVALID_COMMAND'; END IF;
        IF jsonb_typeof(v_item->'cost')='number' AND ((v_item->>'cost')::numeric<0 OR (v_item->>'cost')::numeric>100000) THEN RAISE EXCEPTION 'INVALID_COMMAND'; END IF;
        IF v_item ? 'notes' AND (jsonb_typeof(v_item->'notes') NOT IN ('string','null') OR length(v_item->>'notes')>500) THEN RAISE EXCEPTION 'INVALID_COMMAND'; END IF;
      END IF;
    END LOOP;
    -- Each lot once, whatever the case of its id.
    IF (SELECT count(DISTINCT lower(value->>'id')) FROM jsonb_array_elements(v_payload->'items'))<>jsonb_array_length(v_payload->'items') THEN RAISE EXCEPTION 'DUPLICATE_ITEM'; END IF;
    FOR v_item IN SELECT value FROM jsonb_array_elements(v_payload->'items') ORDER BY lower(value->>'id') LOOP
      SELECT * INTO v_inventory FROM public.inventory WHERE id=(v_item->>'id')::uuid AND user_id=v_user FOR UPDATE;
      IF NOT FOUND THEN RAISE EXCEPTION 'ITEM_NOT_FOUND'; END IF;
      IF (v_item->>'expected_version')::bigint IS DISTINCT FROM v_inventory.stock_version THEN RAISE EXCEPTION 'CONFLICT'; END IF;
      -- A location is given only to a lot that has none: one placed since the segment was read is a conflict.
      IF v_item ? 'location' AND nullif(btrim(coalesce(v_inventory.location,'')),'') IS NOT NULL THEN RAISE EXCEPTION 'CONFLICT'; END IF;
      SELECT * INTO v_product FROM public.products WHERE id=v_inventory.product_id;
      v_unit:=coalesce(nullif(btrim(v_inventory.unit),''),v_product.unit_type);
      IF v_unit IS NULL THEN RAISE EXCEPTION 'UNIT_UNKNOWN'; END IF;
      v_action:=v_item->>'action';
      -- Kept and consumed lots convert nothing; a whole lot wasted is exactly what is left.
      IF v_action='keep' THEN v_next:=v_inventory.quantity;
      ELSIF v_action='consumed' THEN v_next:=0;
      ELSIF v_action='set_quantity' THEN
        v_next:=public.stock_quantity_in_unit((v_item->>'quantity')::numeric,v_item->>'unit',v_unit);
        -- The bound holds in the lot's unit too: 1e9 kg into a lot in grams is refused.
        IF v_next>1000000000 THEN RAISE EXCEPTION 'INVALID_QUANTITY'; END IF;
      ELSE
        v_quantity:=CASE WHEN (v_item->>'whole_lot')='true' THEN v_inventory.quantity
          ELSE public.stock_quantity_in_unit((v_item->>'quantity')::numeric,v_item->>'unit',v_unit) END;
        IF v_quantity<=0 THEN RAISE EXCEPTION 'INVALID_QUANTITY'; END IF;
        IF v_quantity>v_inventory.quantity THEN RAISE EXCEPTION 'INSUFFICIENT_QUANTITY'; END IF;
        v_next:=v_inventory.quantity-v_quantity;
      END IF;
      -- A kept lot is touched all the same: its version and updated_at move (the produce reminder reads it).
      UPDATE public.inventory SET quantity=v_next,unit=v_unit,
        location=CASE WHEN v_item ? 'location' THEN btrim(v_item->>'location') ELSE location END
      WHERE id=v_inventory.id AND user_id=v_user RETURNING stock_version INTO v_version;
      INSERT INTO public.stock_movements(user_id,command_id,inventory_id,delta,unit,version_after,snapshot)
      VALUES(v_user,v_id,v_inventory.id,v_next-v_inventory.quantity,v_unit,v_version,to_jsonb(v_inventory));
      IF v_action='waste' THEN
        -- The loss in the lot's unit, linked to this command: undone with it.
        INSERT INTO public.food_waste_events(user_id,product_id,product_name,category,quantity,unit_type,reason,notes,estimated_cost_eur,stock_command_id)
        VALUES(v_user,v_product.id,v_product.name,v_product.category,v_quantity,v_unit,v_item->>'reason',
          nullif(btrim(coalesce(v_item->>'notes','')),''),CASE WHEN jsonb_typeof(v_item->'cost')='number' THEN (v_item->>'cost')::numeric END,v_id)
        RETURNING id INTO v_waste_id;
        v_waste_ids:=v_waste_ids||jsonb_build_array(v_waste_id);
      END IF;
      v_inventory_ids:=v_inventory_ids||jsonb_build_array(v_inventory.id);
    END LOOP;
    v_tables:=CASE WHEN jsonb_array_length(v_waste_ids)>0 THEN '["inventory","food_waste_events"]' ELSE '["inventory"]' END::jsonb;

  ELSIF v_type='undo_stock' THEN
    v_original_id:=(v_payload->>'original_command_id')::uuid;
    SELECT * INTO v_previous FROM public.stock_commands WHERE user_id=v_user AND command_id=v_original_id;
    IF NOT FOUND OR v_previous.command_type NOT IN ('consume_recipe','consume_inventory','adjust_inventory','transfer_shopping','plan_recipe',
      'recipe_add_missing','shopping_add','shopping_check','shopping_update','shopping_remove','menu_add_missing','update_menu','reconcile_receipt',
      'review_inventory') THEN RAISE EXCEPTION 'COMMAND_NOT_FOUND'; END IF;
    IF EXISTS (SELECT 1 FROM public.stock_commands WHERE user_id=v_user AND reverses_command_id=v_original_id) THEN RAISE EXCEPTION 'ALREADY_UNDONE'; END IF;
    UPDATE public.stock_commands SET reverses_command_id=v_original_id WHERE user_id=v_user AND command_id=v_id;
  IF v_previous.command_type='update_menu' THEN
    -- V11-01 E3: the menu as it was, if every meal the edit left is still as it left it.
    PERFORM private.undo_update_menu(v_user,v_previous.result->'menu_edit');
    v_tables:='["meal_plan_entries","weekly_meal_plans"]';
  ELSIF v_previous.command_type='plan_recipe' THEN
    -- The slot gets back the meal it replaced, or is emptied; not when it changed since.
    SELECT e.* INTO v_entry FROM public.meal_plan_entries e JOIN public.weekly_meal_plans w ON w.id=e.meal_plan_id
    WHERE e.id=(v_previous.result->>'meal_plan_entry_id')::uuid AND w.user_id=v_user FOR UPDATE OF e;
    IF NOT FOUND OR v_entry.recipe_reference IS DISTINCT FROM v_previous.result->'planned_reference'
      OR v_entry.servings IS DISTINCT FROM (v_previous.payload->>'servings')::integer THEN RAISE EXCEPTION 'MENU_CHANGED'; END IF;
    -- V11-01 E1: a cooked meal stays; its cooking is undone first.
    IF v_entry.cooked_command_id IS NOT NULL THEN RAISE EXCEPTION 'MEAL_COOKED'; END IF;
    -- V11-01 E3: so do the leftovers planned since from it.
    IF EXISTS (SELECT 1 FROM public.meal_plan_entries WHERE leftover_of=v_entry.id) THEN RAISE EXCEPTION 'MENU_CHANGED'; END IF;
    IF v_previous.result ? 'entry_version' THEN
      -- V11-01 E1: the meal must still be the one planned (moved or edited: refused); the meal it
      -- replaced comes back exactly as it was, identity and version included, so that its own
      -- planning can be undone in turn.
      IF v_entry.version IS DISTINCT FROM (v_previous.result->>'entry_version')::bigint THEN RAISE EXCEPTION 'MENU_CHANGED'; END IF;
      DELETE FROM public.meal_plan_entries WHERE id=v_entry.id;
      IF v_previous.result ? 'replaced_entry' THEN
        INSERT INTO public.meal_plan_entries SELECT (jsonb_populate_record(NULL::public.meal_plan_entries,v_previous.result->'replaced_entry' ||
          jsonb_build_object('version',coalesce((v_previous.result#>>'{replaced_entry,version}')::bigint,0)))).*;
      END IF;
      -- V11-01 E3: the leftovers it removed come back with it.
      PERFORM private.menu_restore(v_previous.result->'replaced_leftovers');
    -- A receipt from before V11-01 E1: the slot must still be the planned day and meal.
    ELSIF v_entry.day_of_week IS DISTINCT FROM extract(isodow FROM (v_previous.payload->>'date')::date)::integer-1
      OR v_entry.meal_type IS DISTINCT FROM coalesce(v_previous.payload->>'meal_type','dinner') THEN RAISE EXCEPTION 'MENU_CHANGED';
    ELSIF v_previous.result ? 'replaced_entry' THEN
      UPDATE public.meal_plan_entries SET recipe_id=nullif(v_previous.result#>>'{replaced_entry,recipe_id}','')::uuid,
        recipe_reference=v_previous.result#>'{replaced_entry,recipe_reference}',recipe_name=v_previous.result#>>'{replaced_entry,recipe_name}',
        servings=(v_previous.result#>>'{replaced_entry,servings}')::integer,prep_time=(v_previous.result#>>'{replaced_entry,prep_time}')::integer,
        cook_time=(v_previous.result#>>'{replaced_entry,cook_time}')::integer WHERE id=v_entry.id;
    ELSE
      DELETE FROM public.meal_plan_entries WHERE id=v_entry.id;
    END IF;
    v_plan_id:=v_entry.meal_plan_id; v_tables:='["meal_plan_entries"]';
  ELSIF v_previous.command_type='reconcile_receipt' THEN
    -- V11-01 E5a: the list as it was (all or nothing), the prices removed, the scan to apply again.
    v_shopping_changes:=private.undo_shopping_command(v_user,v_original_id,v_id);
    PERFORM private.undo_reconcile_receipt(v_user,v_original_id);
    SELECT coalesce(jsonb_agg(c->'id'),'[]') INTO v_shopping_ids FROM jsonb_array_elements(v_shopping_changes) c;
    v_tables:='["shopping_list","purchase_prices","receipt_scans"]';
  ELSIF v_previous.command_type IN ('recipe_add_missing','shopping_add','shopping_check','shopping_update','shopping_remove','menu_add_missing') THEN
    -- V11-05 E2: list commands are journaled in shopping_movements; a recipe_add_missing sent
    -- before this migration left no journal and cannot be undone.
    IF NOT EXISTS (SELECT 1 FROM public.shopping_movements WHERE user_id=v_user AND command_id=v_original_id)
      AND jsonb_array_length(coalesce(v_previous.result->'shopping_ids','[]'))>0 THEN RAISE EXCEPTION 'COMMAND_NOT_FOUND'; END IF;
    v_shopping_changes:=private.undo_shopping_command(v_user,v_original_id,v_id);
    DELETE FROM public.menu_shopping_contributions WHERE user_id=v_user AND command_id=v_original_id;
    SELECT coalesce(jsonb_agg(c->'id'),'[]') INTO v_shopping_ids FROM jsonb_array_elements(v_shopping_changes) c;
    v_tables:='["shopping_list"]';
  ELSE
    -- V11-05 E4: an undo puts back the day a lot was opened and the day it entered its location.
    PERFORM set_config('smart.restore_lot_dates','on',true);
    FOR v_movement IN SELECT * FROM public.stock_movements WHERE user_id=v_user AND command_id=v_original_id ORDER BY inventory_id LOOP
      SELECT * INTO v_inventory FROM public.inventory WHERE id=v_movement.inventory_id AND user_id=v_user FOR UPDATE;
      -- V11-05 E8: a lot kept by an inventory, its location unchanged, has nothing to restore, even changed since.
      IF v_previous.command_type='review_inventory' AND v_movement.delta=0 AND (NOT FOUND
        OR nullif(btrim(coalesce(v_movement.snapshot->>'location','')),'') IS NOT DISTINCT FROM nullif(btrim(coalesce(v_inventory.location,'')),'')) THEN
        CONTINUE;
      END IF;
      IF NOT FOUND OR v_inventory.stock_version<>v_movement.version_after OR v_inventory.unit IS DISTINCT FROM v_movement.unit THEN RAISE EXCEPTION 'UNDO_CONFLICT'; END IF;
      IF v_movement.source_shopping IS NOT NULL THEN
        IF EXISTS (SELECT 1 FROM public.shopping_list WHERE id=(v_movement.source_shopping->>'id')::uuid) THEN RAISE EXCEPTION 'UNDO_CONFLICT'; END IF;
        INSERT INTO public.shopping_list SELECT (jsonb_populate_record(NULL::public.shopping_list,v_movement.source_shopping ||
          jsonb_build_object('stock_version',(v_movement.source_shopping->>'stock_version')::bigint+1,'updated_at',now()))).*;
        DELETE FROM public.inventory WHERE id=v_inventory.id AND user_id=v_user;
        v_shopping_ids:=v_shopping_ids||jsonb_build_array(v_movement.source_shopping->>'id');
        v_version:=v_inventory.stock_version+1;
      ELSE
        v_next:=v_inventory.quantity-v_movement.delta;
        IF v_next<0 THEN RAISE EXCEPTION 'UNDO_CONFLICT'; END IF;
        UPDATE public.inventory SET quantity=v_next,
          location=v_movement.snapshot->>'location',expiry_date=nullif(v_movement.snapshot->>'expiry_date','')::date,
          date_kind=COALESCE(v_movement.snapshot->>'date_kind','unknown'),quantity_quality=COALESCE(v_movement.snapshot->>'quantity_quality','unknown'),
          -- A snapshot from before E4 has neither date: the lot keeps its own.
          opened_at=CASE WHEN v_movement.snapshot ? 'opened_at' THEN nullif(v_movement.snapshot->>'opened_at','')::date ELSE opened_at END,
          stored_since=CASE WHEN v_movement.snapshot ? 'stored_since' THEN nullif(v_movement.snapshot->>'stored_since','')::date ELSE stored_since END
        WHERE id=v_inventory.id AND user_id=v_user RETURNING stock_version INTO v_version;
      END IF;
      INSERT INTO public.stock_movements(user_id,command_id,inventory_id,delta,unit,version_after,snapshot)
      VALUES(v_user,v_id,v_inventory.id,-v_movement.delta,v_movement.unit,v_version,to_jsonb(v_inventory));
      v_inventory_ids:=v_inventory_ids||jsonb_build_array(v_inventory.id);
    END LOOP;
    PERFORM set_config('smart.restore_lot_dates','off',true);
    UPDATE public.cooking_journal_entries SET voided_at=now(),updated_at=now()
    WHERE user_id=v_user AND stock_command_id=v_original_id RETURNING id INTO v_journal_id;
    UPDATE public.meal_plan_entries SET cooked_command_id=NULL WHERE cooked_command_id=v_original_id
      AND meal_plan_id IN (SELECT id FROM public.weekly_meal_plans WHERE user_id=v_user);
    IF v_previous.command_type='consume_recipe' AND EXISTS (SELECT 1 FROM public.user_recipes WHERE id=(v_previous.payload#>>'{recipe,id}')::uuid AND user_id=v_user) THEN
      UPDATE public.user_recipes SET times_cooked=greatest(0,coalesce(times_cooked,0)-1),
        last_cooked_date=(SELECT max(cooked_at) FROM public.cooking_journal_entries WHERE user_id=v_user AND recipe_id=(v_previous.payload#>>'{recipe,id}')::uuid AND voided_at IS NULL)
      WHERE id=(v_previous.payload#>>'{recipe,id}')::uuid AND user_id=v_user;
    END IF;
    -- V11-05 E8: the losses of an inventory segment are undone with its stock (a loss deleted since is simply gone).
    DELETE FROM public.food_waste_events WHERE user_id=v_user AND stock_command_id=v_original_id;
    v_tables:=CASE WHEN v_previous.command_type='review_inventory' THEN '["inventory","food_waste_events"]'
      ELSE '["inventory","shopping_list","cooking_journal","user_recipes"]' END::jsonb;
  END IF;

  ELSIF v_type='save_recipe' THEN
    v_recipe:=v_payload->'recipe'; v_ingredients:=v_payload->'ingredients';
    IF nullif(btrim(v_recipe->>'name'),'') IS NULL OR jsonb_typeof(v_ingredients)<>'array' OR jsonb_array_length(v_ingredients) NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'INVALID_RECIPE'; END IF;
    IF (v_recipe->>'servings')::numeric IS NULL OR (v_recipe->>'servings')::numeric<=0 OR (v_recipe->>'servings')::numeric>100 OR (v_recipe->>'servings')::numeric<>trunc((v_recipe->>'servings')::numeric) THEN RAISE EXCEPTION 'INVALID_QUANTITY'; END IF;
    INSERT INTO public.recipes(user_id,name,instructions,description,image_url,cuisine_category,meal_type,prep_time,cook_time,rest_time,servings,difficulty,tags,is_public,source_type,source_url)
    VALUES(v_user,btrim(v_recipe->>'name'),coalesce(v_recipe->>'instructions',''),v_recipe->>'description',v_recipe->>'image_url',
      v_recipe->>'cuisine_category',v_recipe->>'meal_type',coalesce((v_recipe->>'prep_time')::integer,0),coalesce((v_recipe->>'cook_time')::integer,0),
      coalesce((v_recipe->>'rest_time')::integer,0),(v_recipe->>'servings')::integer,coalesce((v_recipe->>'difficulty')::integer,3),
      ARRAY(SELECT jsonb_array_elements_text(coalesce(v_recipe->'tags','[]'))),coalesce((v_recipe->>'is_public')::boolean,false),
      coalesce(v_recipe->>'source_type','manual'),v_recipe->>'source_url') RETURNING id INTO v_recipe_id;
    FOR v_ing,v_index IN SELECT value,ordinality::integer-1 FROM jsonb_array_elements(v_ingredients) WITH ORDINALITY LOOP
      IF nullif(btrim(v_ing->>'ingredient_name'),'') IS NULL THEN RAISE EXCEPTION 'INVALID_INGREDIENT'; END IF;
      v_quantity:=nullif(v_ing->>'quantity','')::numeric;
      IF v_quantity IS NOT NULL AND (v_quantity<=0 OR v_quantity::text IN ('NaN','Infinity','-Infinity')) THEN RAISE EXCEPTION 'INVALID_QUANTITY'; END IF;
      v_new_id:=nullif(v_ing->>'inventory_product_id','')::uuid;
      IF v_new_id IS NULL THEN SELECT id INTO v_new_id FROM public.products WHERE public.stock_normalize_name(name)=public.stock_normalize_name(v_ing->>'ingredient_name') ORDER BY id LIMIT 1; END IF;
      INSERT INTO public.recipe_ingredients(recipe_id,ingredient_name,quantity,unit,is_essential,notes,order_index,inventory_product_id)
      VALUES(v_recipe_id,btrim(v_ing->>'ingredient_name'),v_quantity,v_ing->>'unit',coalesce((v_ing->>'is_essential')::boolean,true),v_ing->>'notes',v_index,v_new_id);
    END LOOP;
    v_tables:='["recipes","recipe_ingredients"]';

  ELSIF v_type='add_catalog_recipe' THEN
    v_recipe_id:=(v_payload->>'catalog_recipe_id')::uuid;
    IF NOT EXISTS (SELECT 1 FROM public.recipes_catalog WHERE id=v_recipe_id) THEN RAISE EXCEPTION 'RECIPE_NOT_FOUND'; END IF;
    INSERT INTO public.user_recipes(user_id,recipe_id,is_from_catalog,collections,personal_notes,custom_modifications)
    VALUES(v_user,v_recipe_id,true,ARRAY(SELECT jsonb_array_elements_text(coalesce(v_payload->'collections','[]'))),v_payload->>'personal_notes','{}')
    ON CONFLICT(user_id,recipe_id) WHERE is_from_catalog AND recipe_id IS NOT NULL DO NOTHING;
    SELECT id INTO STRICT v_wrapper_id FROM public.user_recipes WHERE user_id=v_user AND recipe_id=v_recipe_id AND is_from_catalog;
    v_tables:='["user_recipes"]';

  ELSIF v_type='recipe_add_missing' THEN
    v_recipe:=public.resolve_stock_recipe((v_payload#>>'{recipe,id}')::uuid,coalesce(v_payload#>>'{recipe,source}','auto'));
    v_multiplier:=(v_payload->>'servings')::numeric/(v_recipe->>'servings')::numeric;
    IF v_multiplier IS NULL OR v_multiplier<=0 OR v_multiplier::text IN ('NaN','Infinity','-Infinity') THEN RAISE EXCEPTION 'INVALID_QUANTITY'; END IF;
    IF jsonb_typeof(p_allocations)<>'array' OR jsonb_array_length(p_allocations)>100 THEN RAISE EXCEPTION 'INVALID_COMMAND'; END IF;
    v_shopping_changes:='[]';
    FOR v_item IN SELECT value FROM jsonb_array_elements(p_allocations) LOOP
      v_index:=(v_item->>'ingredient_index')::integer; v_ing:=v_recipe->'ingredients'->v_index;
      IF v_ing IS NULL THEN RAISE EXCEPTION 'INVALID_INGREDIENT'; END IF;
      v_quantity:=(v_item->>'quantity')::numeric;
      IF v_quantity IS NULL OR v_quantity<=0 OR v_quantity::text IN ('NaN','Infinity','-Infinity') THEN RAISE EXCEPTION 'QUANTITY_UNKNOWN'; END IF;
      IF (v_ing->>'quantity')::numeric IS NULL OR (v_ing->>'quantity')::numeric<=0 THEN RAISE EXCEPTION 'QUANTITY_UNKNOWN'; END IF;
      -- The shopping list only holds measurable amounts (canAddToShoppingList).
      IF public.stock_unit(public.stock_unit_name(v_ing->>'unit')) IS NULL THEN RAISE EXCEPTION 'UNIT_UNKNOWN'; END IF;
      IF v_item->>'unit' IS DISTINCT FROM v_ing->>'unit' OR v_quantity>(v_ing->>'quantity')::numeric*v_multiplier THEN RAISE EXCEPTION 'INVALID_QUANTITY'; END IF;
      v_new_id:=coalesce(nullif(v_ing->>'inventory_product_id','')::uuid,private.shopping_resolve_product(v_ing->>'ingredient_name',NULL,v_ing->>'unit'));
      -- V11-05 E2: what the list already holds counts, the oldest convertible row is completed (D16),
      -- and every row change is journaled so that undo_stock can take it back.
      v_change:=private.shopping_aggregate(v_user,v_id,v_new_id,v_quantity,v_ing->>'unit','complete_to');
      IF v_change IS NULL THEN CONTINUE; END IF;
      v_shopping_changes:=v_shopping_changes||jsonb_build_array(v_change);
      v_shopping_ids:=v_shopping_ids||jsonb_build_array(v_change->'id');
    END LOOP;
    v_tables:='["shopping_list","products"]';

  ELSIF v_type IN ('shopping_add','shopping_check','shopping_update','shopping_remove') THEN
    v_shopping_changes:=private.shopping_command(v_user,v_id,v_type,v_payload);
    SELECT coalesce(jsonb_agg(s.id ORDER BY s.first),'[]') INTO v_shopping_ids
    FROM (SELECT c->'id' AS id,min(o) AS first FROM jsonb_array_elements(v_shopping_changes) WITH ORDINALITY e(c,o) GROUP BY c->'id') s;
    v_tables:=CASE WHEN v_type IN ('shopping_add','shopping_update') THEN '["shopping_list","products"]'::jsonb ELSE '["shopping_list"]'::jsonb END;

  ELSIF v_type='menu_add_missing' THEN
    v_shopping_changes:=private.menu_add_missing(v_user,v_id,v_payload);
    SELECT coalesce(jsonb_agg(s.id ORDER BY s.first),'[]') INTO v_shopping_ids
    FROM (SELECT c->'id' AS id,min(o) AS first FROM jsonb_array_elements(v_shopping_changes) WITH ORDINALITY e(c,o) GROUP BY c->'id') s;
    v_tables:='["shopping_list","products"]';

  ELSIF v_type='reconcile_receipt' THEN
    -- V11-01 E5a: a reviewed receipt applied to the list once, its prices recorded.
    v_shopping_changes:=private.reconcile_receipt(v_user,v_id,v_payload);
    SELECT coalesce(jsonb_agg(s.id ORDER BY s.first),'[]') INTO v_shopping_ids
    FROM (SELECT c->'id' AS id,min(o) AS first FROM jsonb_array_elements(v_shopping_changes) WITH ORDINALITY e(c,o) GROUP BY c->'id') s;
    v_tables:='["shopping_list","products","purchase_prices","receipt_scans"]';

  ELSIF v_type='update_menu' THEN
    v_menu_edit:=private.update_menu(v_user,v_payload);
    v_tables:='["meal_plan_entries","weekly_meal_plans"]';

  ELSIF v_type='plan_recipe' THEN
    v_recipe:=public.resolve_stock_recipe((v_payload#>>'{recipe,id}')::uuid,coalesce(v_payload#>>'{recipe,source}','auto'));
    v_date:=(v_payload->>'date')::date; v_week:=v_date-(extract(isodow FROM v_date)::integer-1);
    IF v_date IS NULL OR (v_payload->>'servings')::numeric IS NULL OR (v_payload->>'servings')::numeric<=0 OR (v_payload->>'servings')::numeric>100 OR (v_payload->>'servings')::numeric<>trunc((v_payload->>'servings')::numeric) THEN RAISE EXCEPTION 'INVALID_COMMAND'; END IF;
    -- V11-01 E1: the oldest plan of the week; a replaced meal is deleted, never rewritten in place,
    -- so no cooking link passes to the next meal; a cooked meal is not replaced.
    v_plan_id:=private.menu_plan_id(v_user,v_week,true);
    SELECT e.* INTO v_entry FROM public.meal_plan_entries e
    WHERE e.meal_plan_id=v_plan_id AND e.day_of_week=extract(isodow FROM v_date)::integer-1 AND e.meal_type=coalesce(v_payload->>'meal_type','dinner') FOR UPDATE;
    IF FOUND THEN
      IF v_entry.cooked_command_id IS NOT NULL THEN RAISE EXCEPTION 'MEAL_COOKED'; END IF;
      v_replaced:=to_jsonb(v_entry);
      -- V11-01 E3: the leftovers of a replaced meal go with it, named in the receipt.
      SELECT coalesce(jsonb_agg(to_jsonb(l) ORDER BY l.id),'[]') INTO v_leftovers FROM public.meal_plan_entries l WHERE l.leftover_of=v_entry.id;
      DELETE FROM public.meal_plan_entries WHERE leftover_of=v_entry.id;
      DELETE FROM public.meal_plan_entries WHERE id=v_entry.id;
    END IF;
    INSERT INTO public.meal_plan_entries(meal_plan_id,day_of_week,meal_type,recipe_id,recipe_reference,recipe_name,servings,prep_time,cook_time)
    VALUES(v_plan_id,extract(isodow FROM v_date)::integer-1,coalesce(v_payload->>'meal_type','dinner'),NULL,
      jsonb_build_object('id',v_recipe->>'id','source',v_recipe->>'source'),v_recipe->>'name',(v_payload->>'servings')::integer,
      (v_recipe->>'prep_time')::integer,(v_recipe->>'cook_time')::integer)
    RETURNING id,version INTO v_new_id,v_entry_version;
    v_tables:='["meal_plan_entries","weekly_meal_plans"]';
  END IF;

  v_result:=jsonb_strip_nulls(jsonb_build_object('command_id',v_id,'command_type',v_type,'status','confirmed',
    'affected_tables',v_tables,'inventory_ids',v_inventory_ids,'shopping_ids',v_shopping_ids,
    'recipe_id',v_recipe_id,'journal_id',v_journal_id,'user_recipe_id',v_wrapper_id,'meal_plan_id',v_plan_id,'meal_plan_entry_id',CASE WHEN v_type='plan_recipe' THEN v_new_id WHEN v_type='consume_recipe' THEN v_meal_entry ELSE NULL END,
    'entry_version',CASE WHEN v_type='plan_recipe' THEN v_entry_version END,
    'planned_reference',CASE WHEN v_type='plan_recipe' THEN jsonb_build_object('id',v_recipe->>'id','source',v_recipe->>'source') END,
    'replaced_entry',CASE WHEN v_type='plan_recipe' THEN v_replaced END,
    'shopping_changes',v_shopping_changes,
    'receipt_scan_id',CASE WHEN v_type='reconcile_receipt' THEN v_payload->>'receipt_scan_id' END,
    'waste_ids',CASE WHEN v_type='review_inventory' THEN v_waste_ids END,
    'changes',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',m.inventory_id,'before_quantity',coalesce((m.snapshot->>'quantity')::numeric,0),
      'after_quantity',coalesce(i.quantity,0),'unit',m.unit,'stock_version',coalesce(i.stock_version,m.version_after)) ORDER BY m.inventory_id),'[]')
      FROM public.stock_movements m LEFT JOIN public.inventory i ON i.id=m.inventory_id AND i.user_id=v_user
      WHERE m.user_id=v_user AND m.command_id=v_id)));
  -- V11-01 E3: the menu's images are kept whole, nulls included (jsonb_strip_nulls is recursive).
  IF v_type='plan_recipe' AND jsonb_array_length(coalesce(v_leftovers,'[]'))>0 THEN v_result:=v_result||jsonb_build_object('replaced_leftovers',v_leftovers); END IF;
  IF v_type='update_menu' THEN v_result:=v_result||jsonb_build_object('menu_edit',v_menu_edit); END IF;
  UPDATE public.stock_commands SET result=v_result WHERE user_id=v_user AND command_id=v_id;
  RETURN v_result;
END $$;
REVOKE ALL ON FUNCTION private.execute_stock_command(jsonb,jsonb) FROM PUBLIC,anon;

-- V11-05 E9: the API sends equivalences only to a database that reads them.
CREATE OR REPLACE FUNCTION public.stock_routine_capabilities() RETURNS integer LANGUAGE sql IMMUTABLE SECURITY INVOKER SET search_path='' AS $$ SELECT 11 $$;
NOTIFY pgrst, 'reload schema';

COMMIT;
